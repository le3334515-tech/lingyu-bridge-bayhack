import {Perspective,perspectiveService} from '../api/perspective.mjs'

const origin='https://le3334515-tech.github.io'
const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':origin,'Vary':'Origin',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}
const reply=(data,status=200)=>Response.json(data,{status,headers})
const reject=(status,error)=>reply({error},status)
const inputSchema=Perspective.pick({lens:true,consent:true,passages:true}).strict()
const maxBytes=24000
export async function portraitRequest(request,env,send=(url,init)=>fetch(url,init)){
 if(request.headers.get('Origin')!==origin)return reject(403,'请从灵语桥打开。')
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
 const type=request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
 if(request.method!=='POST'||!['text/plain','application/json'].includes(type))return reject(400,'请求无效。')
 let input
 try{
  if(Number(request.headers.get('Content-Length'))>maxBytes)throw Error()
  const bytes=await request.arrayBuffer()
  if(bytes.byteLength>maxBytes)throw Error()
  input=inputSchema.parse(JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes)))
 }catch{return reject(400,'请勾选并确认要分析的原话。')}
 if(!input.passages.some(text=>text.length>=2))return reject(400,'请多写一点当时的事，再开始分析。')
 const url=env.LINGYU_LLM_URL
 if(!env.LINGYU_LLM_KEY||!/^https:\/\/ws-[a-z0-9-]+\.cn-beijing\.maas\.aliyuncs\.com\/compatible-mode\/v1\/chat\/completions$/.test(url))
  return reject(503,'深读暂不可用。')
 // Worker fetch supports manual redirects. Never follow a redirect with the model key.
 let stage='prepare'
 let deadline
 async function dispatch(target,init){
  if(stage==='prepare')stage='network'
  const res=await send(target,{...init,redirect:'manual'})
  if(res.ok||stage!=='validation')stage=res.ok?'validation':'upstream'
  return res
 }
 const service=perspectiveService({LINGYU_LLM_KEY:env.LINGYU_LLM_KEY,LINGYU_LLM_URL:url,LINGYU_LLM_MODEL:'deepseek-v4.1-flash'},dispatch)
 try{
  // Both readings use this single, confirmed selection. Only a validated
  // response can win. Closing the service cancels the outstanding fetch.
  const data={...input,kind:'perspective',provider:service.provider}
  const limit=new Promise((_,rejectTimeout)=>{
   deadline=setTimeout(()=>{stage='timeout';rejectTimeout(Error('timeout'))},7800)
  })
  const readings=Promise.any([service.read(data,request.signal),service.read(data,request.signal,true)])
  const result=await Promise.race([readings,limit])
  return reply(result)
 }catch(failure){
  if(stage==='timeout')return reject(504,'深读响应超时。')
  const error=stage==='validation'?'未得到有原文依据的回应。':'暂时连不上深读服务。'
  // Only return the failed check, never model text or the selected passages.
  const checks=['format','focus','anchor','thought','question','content']
  const check=failure?.errors?.map(e=>e?.reason).find(reason=>checks.includes(reason))
  return reply({error,issue:stage,check},502)
 }
 finally{clearTimeout(deadline);service.close()}
}
