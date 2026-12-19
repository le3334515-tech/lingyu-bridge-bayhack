import {dieFaces,pips} from '../src/die.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../cloud/worker.mjs'
import {room} from './http-client.mjs'

const none={a:false,b:false},both={a:true,b:true},onlyA={a:true,b:false},onlyB={a:false,b:true}
async function clients(t,cloud){
 const guest=call=>(action,fields={},status=200)=>call({session:'reader',action,...fields},status)
 if(!cloud){
  const {a,b}=await room(t)
  return [a,b].map(c=>guest((input,status)=>c.call('duo',{room:c.state.member.room,...input},status)))
 }
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync(new URL('../cloud/drizzle/0000_rooms.sql',import.meta.url),'utf8'))
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql)
   return {bind:(...args)=>({first:()=>stmt.get(...args)??null,run:()=>({meta:stmt.run(...args)})})}
  },
  batch:commands=>commands.map(c=>c.run())
 }
 async function post(body,status=200){
  const request=new Request('https://example.invalid/api/duo',{method:'POST',body:JSON.stringify(body),
   headers:{'Content-Type':'application/json'}})
  const response=await worker.fetch(request,{DB})
  const data=await response.json()
  assert.equal(response.status,status,body.action+' '+(data.error||''))
  return data
 }
 const a=await post({action:'create'})
 await post({room:a.room,token:a.token,session:'solo',action:'gate'},409)
 const b=await post({action:'join',code:a.code})
 return [a,b].map(({token,room})=>guest((input,status)=>post({token,room,...input},status)))
}
async function finish(a,b){
 const {round}=await a('sync')
 await b('sync')
 for(const phase of ['event','tide','root','light']){
  const input={round,phase,text:phase==='tide'?undefined:'只给共读'}
  await a('submit',input)
  await b('submit',input)
 }
 return round
}
for(const cloud of [false,true]){
 const label=cloud?'公网':'自建'
 test(label+'大厅只在两人到齐时掷一次，按点数选人，双方都收妥才可开下一局',async t=>{
  const [a,b]=await clients(t,cloud)
  assert.equal((await a('gate')).phase,'waiting')
  assert.equal((await a('sync')).phase,'waiting')
  assert.equal((await b('gate')).phase,'waiting')
  assert.equal((await a('sync')).phase,'waiting')
  const round=await finish(a,b)
  const seat={round,session:'lobby'}
  const first=await a('gate',{session:seat.session})
  assert.deepEqual(first,{phase:'done',round,submitted:none,outing:{at:onlyA}})
  assert.deepEqual((await b('sync')).outing,first.outing)
  if(cloud){
   await b('inbox')
   await b('play',{ticket:'beforeRoll',command:{op:'gather',page:'daily',id:'new',question:2}})
   assert.equal((await a('garden')).focus.question,2)
   assert.deepEqual((await a('sync')).outing,first.outing)
  }
  const {outing:roll}=await b('gate',seat)
  assert.deepEqual(roll.at,both)
  assert.ok(Number.isInteger(roll.die)&&roll.die>=1&&roll.die<=6)
  assert.equal(roll.chooser,roll.die%2?'a':'b')
  assert.ok(roll.stamp)
  const [owner,peer]=roll.chooser==='a'?[a,b]:[b,a]
  const pick={...seat,stamp:roll.stamp,choice:'daily'}
  await peer('gate',pick,403)
  await owner('gate',{...pick,choice:'game'},400)
  await owner('gate',{...pick,stamp:'expired'},409)
  await owner('gate',{...pick,stamp:undefined},409)
  const chosen=await owner('gate',pick)
  assert.deepEqual(chosen,{round,phase:'done',submitted:none,outing:{...roll,choice:'daily'}})
  if(cloud){
   assert.equal((await peer('garden')).focus,undefined)
   await owner('play',{ticket:'afterRoll',command:{op:'gather',page:'daily',id:'new',question:3}})
  }
  assert.deepEqual(await owner('gate',pick),chosen)
  if(cloud)assert.equal((await peer('garden')).focus.question,3)
  await owner('gate',{...pick,choice:'jade'},409)
  const ack={...seat,stamp:roll.stamp}
  await owner('depart',ack)
  await owner('depart',ack)
  await owner('gate',seat,409)
  const back={round,session:'next'}
  const returned=await owner('gate',back)
  assert.deepEqual(returned.outing,{at:roll.chooser==='a'?onlyA:onlyB})
  assert.deepEqual((await peer('gate',seat)).outing,{...roll,choice:'daily'})
  await peer('depart',seat)
  await peer('depart',ack)
  const next=await peer('gate',back)
  assert.deepEqual(next.outing.at,both)
  assert.ok(next.outing.stamp&&next.outing.stamp!==roll.stamp)
  assert.equal(next.outing.choice,undefined)
  await peer('depart',ack)
  assert.deepEqual(await owner('gate',back),next)
 })

 test(label+'大厅刷新和断线后保留点数，退出标签和旧心跳不影响另一标签',async t=>{
  const [a,b]=await clients(t,cloud)
  const round=await finish(a,b)
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const seat={round,session:'first'},copy={round,session:'copy'}
  await a('depart',copy)
  await a('gate',copy,409)
  const other={round,session:'other'}
  await Promise.all([a('gate',seat),b('gate',seat)])
  const {outing:roll}=await a('gate',other)
  assert.equal(roll.die,(await b('gate',seat)).outing.die)
  await a('depart',seat)
  assert.deepEqual((await b('gate',seat)).outing,roll)
  await a('gate',seat,409)
  now+=12001
  assert.deepEqual((await a('sync')).outing,{...roll,at:none})
  const [owner,peer]=roll.chooser==='a'?[a,b]:[b,a]
  const back={round,session:'resume'}
  assert.equal((await owner('gate',back)).outing.stamp,roll.stamp)
  const pick={...back,stamp:roll.stamp,choice:'meet'}
  await owner('gate',pick,409)
  assert.deepEqual((await peer('gate',back)).outing,roll)
  assert.equal((await owner('gate',pick)).outing.choice,'meet')
  await peer('depart',back)
  assert.equal((await peer('gate',{round,session:'refresh'})).outing.choice,'meet')
 })

 test(label+'一人可先留再读意向，进大厅取消本人意向，双方都点才在同房间重开',async t=>{
  const [a,b]=await clients(t,cloud)
  const round=await finish(a,b)
  const end={round,phase:'done'}
  await b('leave')
  const seat={round,session:'garden'}
  await b('gate',seat)
  const intent=await a('again',end)
  assert.deepEqual(intent.submitted,onlyA)
  assert.deepEqual(intent.outing,{at:onlyB})
  assert.deepEqual((await b('gate',seat)).submitted,onlyA)
  assert.deepEqual((await a('gate',seat)).submitted,none)
  const again=await a('again',end)
  assert.deepEqual(again.submitted,onlyA)
  assert.deepEqual(again.outing.at,onlyB)
  await a('gate',seat,409)
  await b('sync')
  const fresh=await b('again',end)
  assert.notEqual(fresh.round,round)
  assert.equal(fresh.phase,'event')
  assert.equal(fresh.outing,undefined)
  assert.deepEqual(fresh.submitted,none)
  await a('gate',seat,409)
  await b('depart',seat,409)
  assert.equal((await a('sync')).round,fresh.round)
 })

 test(label+'离开的读者不再等待，再读意向超时后重连需要重新确认',async t=>{
  const [a,b]=await clients(t,cloud)
  const round=await finish(a,b)
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  await a('again',{round})
  await a('leave')
  const waiting=await b('again',{round})
  assert.equal(waiting.phase,'done')
  assert.deepEqual(waiting.submitted,onlyB)
  now+=12001
  assert.deepEqual((await b('sync')).submitted,none)
  await a('sync')
  assert.deepEqual((await a('again',{round})).submitted,onlyA)
  assert.equal((await b('again',{round})).phase,'event')
 })
}

test('骰子翻滚时各面朝向可见，停稳后正面点数与六种服务端结果逐一对应',()=>{
 for(let value=1;value<=6;value++){
  for(let i=0;i<=60;i++){
   const faces=dieFaces(value,i/60)
   assert.ok(faces.length>=1&&faces.length<=3)
   for(const {matrix:[a,b,c,d,x,y]} of faces){
    assert.ok(a*d-b*c>0)
    assert.ok(Math.abs(x)<=20.001&&Math.abs(y)<=20.001)
   }
  }
  const faces=dieFaces(value,1)
  assert.equal(faces.length,3)
  assert.equal(pips[faces.at(-1).index].length,value)
 }
})
