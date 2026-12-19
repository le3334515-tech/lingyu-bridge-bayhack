import test from 'node:test'
import assert from 'node:assert/strict'
import {room} from './http-client.mjs'
import {screen} from './screen.mjs'
import {service,scanInvitation,phase,enterText} from './public-service.mjs'

const prefix='lingyu.duo-history.v1.'
const entries=s=>Object.entries(s.w.localStorage).filter(([key])=>key.startsWith(prefix))

test('结灯后各自决定是否存入自卷，公网席位与本机角色相反时仍只留下自己的三段话',async t=>{
 const visit=service(t)
 const a=await visit('duo',{'lingyu.role':'b'})
 await a.until(()=>a.q('.duo-invite img'),'邀请')
 const b=await visit(await scanInvitation(a))
 const mine={event:'我在桥东。',root:'我忘了改时间。',light:'下次先确认时间。'}
 const theirs={event:'我在桥西。',root:'我没看到消息。',light:'下次约在亭子。'}
 for(const step of ['event','tide','root','light']){
  await Promise.all([phase(a,step),phase(b,step)])
  assert.equal(a.q('.duo-keep'),null)
  if(step==='tide'){
   await a.tap('下一步')
   await b.tap('下一步')
  }else{
   const label=step==='light'?'点亮桥灯':'写好了'
   await enterText(a,mine[step],label)
   await enterText(b,theirs[step],label)
  }
  a.signal()
 }
 await Promise.all([phase(a,'done'),phase(b,'done')])
 assert.deepEqual(entries(a),[])
 assert.deepEqual(entries(b),[])
 assert.match(a.q('.duo-keep').textContent,/云舟/)
 assert.match(b.q('.duo-keep').textContent,/小满/)
 const store=a.w.Storage.prototype,write=store.setItem
 store.setItem=function(key,value){
  if(key.startsWith(prefix))throw new a.w.DOMException('full','QuotaExceededError')
  return write.call(this,key,value)
 }
 await a.tap('存入我的自卷')
 assert.match(a.q('.duo-keep [role=alert]').textContent,/保存失败/)
 assert.deepEqual(entries(a),[])
 store.setItem=write
 await a.tap('存入我的自卷')
 assert.ok(a.btn('查看自卷')&&a.btn('去游园'))
 assert.equal(a.q('.duo-keep [role=alert]'),null)
 assert.deepEqual(entries(b),[])
 await b.tap('存入我的自卷')
 for(const [s,role,text] of [[a,'b',mine],[b,'a',theirs]]){
  const saved=entries(s)
  assert.equal(saved.length,1)
  const [key,value]=saved[0],record=JSON.parse(value)
  assert.ok(record.id&&record.time>0)
  assert.equal(key,prefix+'local.'+role+'.'+record.id)
  assert.deepEqual(record,{id:record.id,time:record.time,...text})
  const {room,token,code}=JSON.parse(s.w.sessionStorage.getItem('lingyu.publicDuo.v1'))
  for(const secret of [room,token,code])assert.ok(!(key+value).includes(secret))
 }
 const [[key,value]]=entries(a)
 a.w.localStorage.removeItem(key)
 a.w.dispatchEvent(new a.w.StorageEvent('storage',{key,oldValue:value}))
 await a.until(()=>a.btn('存入我的自卷'),'在另一标签页移除后同步')
 a.signal()
 await a.tap('去游园')
 await a.until(()=>a.q('.garden-tiles'),'未保存仍可游园')
 await a.go('duo')
 await phase(a,'done')
 assert.deepEqual(entries(a),[])
 assert.ok(a.btn('存入我的自卷'))
 const before=entries(b)
 await b.tap('查看自卷')
 await b.until(()=>b.w.location.hash==='#profile','本机自卷')
 await b.go('duo')
 await phase(b,'done')
 assert.ok(b.btn('查看自卷'))
 assert.deepEqual(entries(b),before)
})

test('自建账号按成员隔离已存的共读片段，不同步到账号资料',async t=>{
 const {a,b}=await room(t)
 const send=(who,action,fields={})=>who.call('duo',{action,room:who.state.member.room,session:'read',...fields})
 const {round}=await send(a,'sync')
 await send(b,'sync')
 for(const phase of ['event','tide','root','light']){
  await send(a,'submit',{round,phase,text:phase==='tide'?undefined:'近岸'+phase})
  await send(b,'submit',{round,phase,text:phase==='tide'?undefined:'对岸'+phase})
 }
 const A=await screen(t,a,'duo')
 await phase(A,'done')
 await A.tap('存入我的自卷')
 const [[key,value]]=entries(A)
 assert.equal(key,prefix+'user.'+a.state.member.uid+'.'+round)
 assert.doesNotMatch(value,/对岸/)
 assert.equal(A.changes,0)
 const B=await screen(t,b,'duo',{configure:w=>w.localStorage.setItem(key,value)})
 await phase(B,'done')
 assert.ok(B.btn('存入我的自卷'))
 await B.tap('存入我的自卷')
 assert.equal(entries(B).length,2)
 assert.equal(B.w.localStorage.getItem(key),value)
 assert.doesNotMatch(B.w.localStorage.getItem(prefix+'user.'+b.state.member.uid+'.'+round),/近岸/)
 assert.equal(B.changes,0)
})
