import http from 'node:http'
import {createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {gzip} from 'node:zlib'
import {readFile} from 'node:fs/promises'
import {mkdirSync} from 'node:fs'
import {extname,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {z} from 'zod'
import QR from 'qrcode'
import {createGuide,Request} from './mind.mjs'
import {openLibrary} from './database.mjs'
import {createDuos} from './duo.mjs'
import {insist} from './room.mjs'
import {available,transcribe} from './speech.mjs'

const folder=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const types={'.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.css':'text/css','.mp3':'audio/mpeg','.wav':'audio/wav','.webmanifest':'application/manifest+json'}
const compress=promisify(gzip)
const textFiles=new Set(['.js','.css','.html','.svg','.webmanifest'])
function acceptsGzip(header=''){
 let wildcard=0
 for(const item of header.toLowerCase().split(',')){
  const [name,weight]=item.trim().split(/\s*;\s*q\s*=\s*/)
  const q=weight===undefined?1:Number(weight)
  if(name==='gzip')return q>0
  if(name==='*')wildcard=q
 }
 return wildcard>0
}
function staticFiles(root){
 // Cache only compressed public assets. Hash the bytes so a running host
 // can serve a rebuilt file immediately, even on a same-size rewrite.
 const packed=new Map()
 let used=0
 const budget=2*1024*1024
 return async (req,res,file)=>{
  const ext=extname(file)
  const raw=await readFile(resolve(root,file))
  const hash=createHash('sha256').update(raw).digest('base64url')
  const text=textFiles.has(ext)
  const zipped=text&&acceptsGzip(req.headers['accept-encoding'])
  const tag='"'+hash+(zipped?'-gz':'')+'"'
  const meta={
   'Content-Type':types[ext],
   'Cache-Control':file.startsWith('assets/')?'public, max-age=31536000, immutable':'no-cache',
   'ETag':'W/'+tag
  }
  if(text)meta.Vary='Accept-Encoding'
  if(req.headers['if-none-match']?.split(',').some(value=>{
   const token=value.trim()
   return token==='*'||token.replace(/^W\//,'')===tag
  })){
   res.writeHead(304,meta)
   res.end()
   return
  }
  let blob=raw
  if(zipped){
   meta['Content-Encoding']='gzip'
   blob=packed.get(hash)??await compress(raw)
   if(!packed.has(hash)&&blob.length<=budget){
    while(used+blob.length>budget||packed.size>=32){
     const oldest=packed.keys().next().value
     used-=packed.get(oldest).length
     packed.delete(oldest)
    }
    packed.set(hash,blob)
    used+=blob.length
   }
  }
  res.writeHead(200,{...meta,'Content-Length':blob.length})
  res.end(req.method==='HEAD'?undefined:blob)
 }
}
const headers={
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Cross-Origin-Resource-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(self), geolocation=()',
 'Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:; connect-src 'self'"
}
const json=(res,status,data)=>{
 if(res.destroyed||res.writableEnded)return
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'})
 res.end(data===undefined?'':JSON.stringify(data))
}
const expire=30*86400
const cookie=(res,value,tls)=>{
 res.setHeader('Set-Cookie','lyq='+value+'; Max-Age='+(value?expire:0)+'; Path=/; HttpOnly; SameSite=Lax'+(tls?'; Secure':''))
}
async function body(req){
 insist(req.headers['content-type']?.split(';')[0]==='application/json','请求格式不受支持。',415)
 const chunks=[];let len=0
 for await(const chunk of req){
  len+=chunk.byteLength
  insist(len<=3000000,'一次提交的内容太多了。',413)
  chunks.push(chunk)
 }
 try{
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if(data&&typeof data==='object'&&!Array.isArray(data))return data
 }catch{}
 insist(false,'数据格式有误。',400)
}
export async function qrData(url){
 return QR.toDataURL(url,{type:'image/png',width:414,errorCorrectionLevel:'M',margin:3,color:{dark:'#352024',light:'#fff9ec'}})
}
export function libraryServer({path=resolve(folder,'.private/library.sqlite'),model,root=resolve(folder,'dist')}={}){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700})
 const lib=openLibrary(path),guide=createGuide({enabled:model}),duos=createDuos()
 const sendFile=staticFiles(root)
 const limits=new Map()
 let authenticating=0
 function limit(key,number,window=60000){
  const now=Date.now()
  if(limits.size>1000)for(const [k,v] of limits)if(v.end<=now)limits.delete(k)
  let counter=limits.get(key)
  if(!counter||counter.end<=now){counter={count:0,end:now+window};limits.set(key,counter)}
  insist(++counter.count<=number,'操作太频繁了，稍等片刻再试。',429)
 }
 async function authTask(fn){
  insist(authenticating<4,'有人正在进入园子，稍等一下。',429)
  try{authenticating++;return await fn()}finally{authenticating--}
 }
 function listen({host='127.0.0.1',port=0,base='',external=false,permit,hostnames=[]}={}){
  const server=http.createServer(async(req,res)=>{
   for(const [k,v] of Object.entries(headers))res.setHeader(k,v)
   try{
    const remote=req.socket.remoteAddress
    insist(!permit||permit(remote),'当前网络无法访问。',403)
    const authority=req.headers.host||''
    const local=[host,...hostnames,...(host==='127.0.0.1'?['localhost']:[])].map(h=>h+':'+req.socket.localPort)
    const published=typeof base==='function'?base():base
    const origin=(external?'https':'http')+'://'+authority
    insist(external?published&&origin===published:local.includes(authority),'请通过启动时给出的网址打开。',403)
    const url=new URL(req.url,origin)
    const p=url.pathname
    if(!p.startsWith('/api/')){
     insist(['GET','HEAD'].includes(req.method),'无法访问。',405)
     const file=p==='/'?'index.html':p.slice(1)
     if(!/^(index\.html|mark\.svg|app\.webmanifest|(?:art|assets|sound)\/[A-Za-z0-9._-]+)$/.test(file)||!types[extname(file)])return json(res,404,{error:'没有这个页面。'})
     try{
      await sendFile(req,res,file)
     }catch{json(res,404,{error:'没有这份文件。'})}
     return
    }
    insist(!req.headers.origin||req.headers.origin===origin,'请从当前页面重试。',403)
    insist(!req.headers['sec-fetch-site']||['same-origin','none'].includes(req.headers['sec-fetch-site']),'请从当前页面重试。',403)
    const token=/\blyq=([\w-]{43})(?:;|$)/.exec(req.headers.cookie||'')?.[1]
    const start=published||origin
    const reply=(m,since)=>{
     const data=lib.state(m,since)
     if(!data)return json(res,204)
     json(res,200,{...data,service:{external,address:start,model:guide.status(),voice:available}})
    }
    if(req.method==='GET'&&p==='/api/state')return reply(lib.resolve(token),url.searchParams.get('since'))
    insist(req.method==='POST'&&req.headers['x-lingyu']==='garden','请重新打开灵语桥。',403)
    const input=await body(req)
    const member=p==='/api/duo'||p==='/api/logout'?lib.duoSeat(token):lib.resolve(token)
    if(p==='/api/signup'||p==='/api/login'){
     limit('auth:'+remote,30)
     insist(!member,'本机已经登录，请先退出当前账号。')
     const result=await authTask(()=>lib.enter(input,p==='/api/signup',external?()=>lib.lookup(input.code):null))
     cookie(res,result.token,external)
     return reply(result.member)
    }
    if(p==='/api/logout'){
     duos.disconnect(member)
     lib.logout(token);cookie(res,'',external);return reply(null)
    }
    if(p==='/api/voice'){
     insist(!external||member,'请先登录。',401)
     limit('asr:'+(member?.uid||remote),16)
     return json(res,200,await transcribe(input.pcm))
    }
    if(p==='/api/guide'){
     insist(!external||member,'请登录后再使用观心。',401)
     limit('ai:'+(member?.uid||remote),16)
     const data=Request.parse(input)
     const ctrl=new AbortController()
     res.once('close',()=>{if(!res.writableEnded)ctrl.abort()})
     try{
      const answer=await guide.ask(data,ctrl.signal)
      return json(res,200,answer)
     }catch(e){return json(res,503,{error:e.message||'可继续手写，或稍后重试。'})}
    }
    insist(member,'请重新登录。',401)
    if(p==='/api/duo')return json(res,200,duos.handle(member,input))
    if(p==='/api/change')return reply(lib.mutate(member.uid,input))
    if(p==='/api/invite'){
     limit('issue:'+member.uid,12)
     const inv=lib.issueInvite(member)
     const link=start+(input.duo===true?'/#duo/':'/#connect/')+inv.code
     return json(res,200,{...inv,link,qr:await qrData(link)})
    }
    if(p==='/api/cancel'){lib.cancelInvite(member);return json(res,200,{ok:true})}
    if(p==='/api/verify'||p==='/api/join'){
     limit('pair:'+member.uid,15)
     if(p.endsWith('verify'))return json(res,200,{name:lib.lookup(input.code).name})
     return reply(lib.join(member.uid,input.code))
    }
    if(p==='/api/rename')return reply(lib.rename(member,input.name))
    const action=p.slice(5)
    if(['leave','password','delete'].includes(action)){
     limit('edit:'+member.uid,10)
     const result=await authTask(()=>lib.accountAction(member,token,action,input))
     if(action==='password')duos.disconnect(member)
     else duos.forget(member.room)
     if(result.token||!result.member)cookie(res,result.token||'',external)
     return reply(result.member)
    }
    return json(res,404,{error:'没有这项操作。'})
   }catch(e){
    const invalid=e instanceof z.ZodError
    const message=invalid?'请检查文字长度、日期或输入格式。':e.status?e.message:'暂时未能保存，请稍后重试。'
    if(!invalid&&!e.status)console.warn('请求失败',e.code||e.name)
    return json(res,invalid?400:e.status||500,{error:message})
   }
  })
  server.requestTimeout=20000;server.headersTimeout=10000
  return new Promise((ok,fail)=>{
   server.once('error',fail)
   server.listen(port,host,()=>{server.off('error',fail);ok(server)})
  })
 }
 return {listen,guide,close(){duos.close();lib.close();guide.close()}}
}
