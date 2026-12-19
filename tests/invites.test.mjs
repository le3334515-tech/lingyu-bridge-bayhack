import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import jsQR from 'jsqr'
import {runServer} from './http-client.mjs'
import {entrance,publicQR} from '../scripts/entrance.mjs'
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export async function decodeQR(buf){
 const {data,info}=await sharp(buf).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 return jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data
}
test('通用二维码固定指向公网首页或双人灵语，切换网络和临时网址时也不变',async t=>{
 const site='https://le3334515-tech.github.io/lingyu-bridge/'
 assert.equal(await decodeQR(await publicQR()),site)
 const dir=mkdtempSync(join(tmpdir(),'lyq-qr-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 for(const args of [[],['http://192.168.1.33:5196',false],['http://127.0.0.1:5196',false],['https://example.trycloudflare.com',true]]){
  await entrance(dir,...args)
  assert.deepEqual(readdirSync(dir).sort(),['公网共读入口.html','公网共读入口.png'])
  const entry=readFileSync(join(dir,'公网共读入口.png'))
  const html=readFileSync(join(dir,'公网共读入口.html'),'utf8')
  assert.equal(await decodeQR(entry),site+'#duo')
  assert.ok(html.includes('href="'+site+'#duo"'))
  assert.ok(html.includes('data:image/png;base64,'+entry.toString('base64')))
  assert.match(html,/10 位同行码/)
  assert.doesNotMatch(html,/127\.0\.0\.1|192\.168\.|trycloudflare\.com|同网入口|临时网址/)
 }
})
test('自建账号使用文字同行码结伴与核对昵称，不把内网地址做成二维码',async t=>{
 const {a,b}=await runServer(t)
 await a.auth('晴窗');await b.auth('暮雨')
 const inv=await a.call('invite',{})
 assert.equal(inv.qr,undefined)
 assert.equal(inv.link,undefined)
 const code=inv.code
 const check=await b.call('verify',{code})
 assert.equal(check.name,'晴窗')
 const joined=await b.call('join',{code})
 assert.equal(joined.member.peer,'晴窗')
 assert.equal((await a.sync()).member.peer,'暮雨')
})

// Only the local HTTP handler runs. No tunnel or public server is created.
test('在回环地址模拟临时入口，持同行码注册，确认昵称后结伴',async t=>{
 const {a,site}=await runServer(t)
 const gateway=await site.listen({external:true,base:()=>origin})
 t.after(()=>{gateway.close();gateway.closeAllConnections()})
 const address='127.0.0.1:'+gateway.address().port
 const origin='https://'+address
 const base='http://'+address
 let cookie=''
 const submit=async(path,body)=>{
  const response=await fetch(base+'/api/'+path,{method:'POST',headers:{
   origin,cookie,'Content-Type':'application/json','x-lingyu':'garden'
  },body:JSON.stringify(body)})
  assert.equal(response.status,200,path)
  const header=response.headers.get('set-cookie')
  if(header)cookie=header.split(';')[0]
  return await response.json()
 }
 await a.auth('望舒')
 const invite=await a.call('invite',{})
 const signup=await submit('signup',{account:'春日拾光',name:'晴岚',password:'test-quiet-garden',code:invite.code})
 assert.equal(signup.service.address,origin)
 assert.equal(signup.service.external,true)
 assert.ok(!signup.member.room)
 const who=await submit('verify',{code:invite.code})
 assert.equal(who.name,'望舒')
 const result=await submit('join',{code:invite.code})
 assert.equal(result.member.peer,'望舒')
 assert.equal((await a.sync()).member.peer,'晴岚')
})

