import test from 'node:test'
import assert from 'node:assert/strict'
import {createPeerRoom} from '../src/peerRoom.mjs'

function reader(send,{room,token,role}){
 const session=crypto.randomUUID()
 const call=(action,data={})=>send({room,token,session,action,...data})
 const write=data=>call('play',{command:{op:'room',data},ticket:crypto.randomUUID()})
 return {role,call,write}
}
async function pair(){
 const send=createPeerRoom()
 const a=await send({action:'create'})
 const b=await send({action:'join',code:a.code,claim:crypto.randomUUID()})
 return [reader(send,a),reader(send,b)]
}

test('直连房间只建一次，并发加入只分配一个席位，原凭据可恢复且房间彼此隔离',async()=>{
 const send=createPeerRoom()
 const one=async(requests,status)=>{
  const results=await Promise.allSettled(requests)
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  assert.equal(results.find(r=>r.status==='rejected').reason.status,status)
  return results.find(r=>r.status==='fulfilled').value
 }
 const a=await one([send({action:'create'}),send({action:'create'})],409)
 assert.equal(a.role,'a')
 assert.match(a.code,/^[A-Z2-9]{10}$/)
 const join=claim=>send({action:'join',code:a.code,claim})
 const b=await one([join(crypto.randomUUID()),join(crypto.randomUUID())],410)
 assert.equal(b.role,'b')
 assert.equal(a.room,b.room)
 assert.deepEqual(await join(b.token),b)
 await assert.rejects(join(),{status:410})
 await assert.rejects(send({action:'create'}),{status:409})
 const another=createPeerRoom()
 await assert.rejects(reader(another,a).call('sync'),{status:410})
 await assert.rejects(another({action:'join',code:a.code,claim:b.token}),{status:410})
 const left=reader(send,a),right=reader(send,b)
 await Promise.all([left.call('sync'),right.call('sync')])
 assert.equal((await left.call('sync')).phase,'event')
})

test('直连共读逐步揭牌，双人结灯后掷骰游园，收件人拆笺前不显示正文',async()=>{
 const [a,b]=await pair()
 const {round}=await a.call('sync')
 assert.equal((await b.call('sync')).phase,'event')
 for(const [phase,next] of [['event','tide'],['tide','root'],['root','light'],['light','done']]){
  const text=phase==='tide'?undefined:'甲的回答'+phase
  const reply=phase==='tide'?undefined:'乙的回答'+phase
  await a.call('submit',{round,phase,text})
  const waiting=await b.call('sync',{role:'a'})
  assert.equal(waiting.phase,phase)
  assert.equal(waiting.peer[phase],undefined)
  assert.equal(waiting.mine[phase],undefined)
  assert.doesNotMatch(JSON.stringify([waiting,await b.call('inbox'),await b.call('garden')]),new RegExp('甲的回答'+phase))
  await assert.rejects(b.call('sync',{token:crypto.randomUUID()}),{status:403})
  const opened=await b.call('submit',{round,phase,text:reply})
  assert.equal(opened.phase,next)
  assert.equal(opened.peer[phase],text)
  assert.equal((await a.call('sync')).peer[phase],reply)
 }
 await a.call('gate',{round})
 const {outing}=await b.call('gate',{round})
 assert.ok(outing.die>=1&&outing.die<=6)
 const [chooser,other]=outing.chooser==='a'?[a,b]:[b,a]
 const select={round,stamp:outing.stamp,choice:'letters'}
 await assert.rejects(other.call('gate',select),{status:403})
 await chooser.call('gate',select)
 assert.equal((await other.call('gate',{round})).outing.choice,'letters')
 await a.write({op:'letter',id:'letter01',note:'明晚一起散步吧。'})
 const mail=await b.call('garden')
 assert.equal(mail.mail[0].note,'')
 assert.doesNotMatch(JSON.stringify([mail,await b.call('inbox')]),/一起散步/)
 const opened=await b.write({op:'open',id:'letter01'})
 assert.equal(opened.mail[0].note,'明晚一起散步吧。')
 assert.doesNotMatch(JSON.stringify(await b.call('inbox')),/一起散步/)
})

test('直连两侧同时提交不丢内容，离开后不得代替已离开的一方继续',async()=>{
 const [a,b]=await pair()
 const {round}=await a.call('sync')
 await b.call('sync')
 const submit=(side,text)=>side.call('submit',{round,phase:'event',text})
 await Promise.all([submit(a,'甲'),submit(b,'乙')])
 for(const [side,text] of [[a,'乙'],[b,'甲']]){
  const state=await side.call('sync')
  assert.equal(state.phase,'tide')
  assert.equal(state.peer.event,text)
 }
 await b.call('leave')
 assert.equal((await a.call('sync')).online.b,false)
 await assert.rejects(a.call('submit',{round,phase:'tide'}),{status:409})
})

test('直连邀请十分钟过期，已经加入的房间闲置半小时后不能恢复或读取',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const send=createPeerRoom()
 const stale=await send({action:'create'})
 now+=10*60*1000
 await assert.rejects(send({action:'join',code:stale.code}),{status:410})
 const a=await send({action:'create'})
 await assert.rejects(reader(send,stale).call('sync'),{status:410})
 const b=await send({action:'join',code:a.code})
 now+=30*60*1000
 await assert.rejects(send({action:'join',code:a.code,claim:b.token}),{status:410})
 await assert.rejects(reader(send,b).call('inbox'),{status:410})
 await assert.rejects(reader(send,a).call('garden'),{status:410})
 await assert.rejects(reader(send,b).call('sync'),{status:410})
 assert.equal((await send({action:'create'})).role,'a')
})
