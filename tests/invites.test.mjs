import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import jsQR from 'jsqr'
import {runServer} from './http-client.mjs'
import {entrance} from '../scripts/entrance.mjs'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export async function decodeQR(buf){
 const {data,info}=await sharp(buf).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 return jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data
}
test('用图片解码验证同网入园、结伴与核对昵称，两侧各自识别同行人',async t=>{
 const {a,b}=await runServer(t)
 const dir=mkdtempSync(join(tmpdir(),'lyq-qr-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 await entrance(dir,a.base,false)
 const entry=readFileSync(join(dir,'同网入口.png'))
 assert.equal(await decodeQR(entry),a.base+'/#connect')
 assert.ok(readFileSync(join(dir,'同网入口.html'),'utf8').includes(entry.toString('base64')))
 await a.auth('晴窗');await b.auth('暮雨')
 const inv=await a.call('invite',{})
 const link=await decodeQR(Buffer.from(inv.qr.split(',')[1],'base64'))
 assert.equal(link,inv.link)
 assert.equal(new URL(link).hash,'#connect/'+inv.code)
 const code=link.split('/').at(-1)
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

