import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import jsQR from 'jsqr'
import {client,room,runServer,eventId,cannotRead} from './http-client.mjs'

const none={a:false,b:false},both={a:true,b:true},onlyA={a:true,b:false}
function tab(client,session=eventId()){
 const send=(action,fields={},status=200)=>client.call('duo',{action,room:client.state.member.room,session,...fields},status)
 return {
  send,sync:()=>send('sync'),leave:()=>send('leave'),
  submit:(round,phase,text,status)=>send('submit',{round,phase,text},status),
  again:(round,status)=>send('again',{round},status)
 }
}

test('共读邀请保留原同行码流程，只允许已结伴的两个账号参加',async t=>{
 const {a,c,site}=await runServer(t)
 // A host may use the local listener while the other player opens the Wi-Fi link.
 const second=await site.listen()
 t.after(()=>{second.close();second.closeAllConnections()})
 const b=client(second)
 await a.auth('满')
 const inv=await a.call('invite',{duo:true})
 assert.equal(inv.link,a.base+'/#duo/'+inv.code)
 const image=Buffer.from(inv.qr.split(',')[1],'base64')
 const {data,info}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 assert.equal(jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data,inv.link)
 const input={action:'sync',room:eventId(),session:eventId()}
 await c.call('duo',input,401)
 await a.call('duo',input,409)
 await b.auth('舟')
 await b.call('join',{code:inv.code})
 await a.sync()
 await a.call('duo',input,409)
 input.room=a.state.member.room
 await c.auth('月')
 await c.call('duo',input,409)
 await a.call('duo',{...input,role:'b'},400)
 await a.call('duo',{...input,session:''},400)
 const A=tab(a),B=tab(b)
 const {round}=await A.sync()
 assert.equal((await B.sync()).phase,'event')
 await A.submit(round,'event','留在原来的园子')
 await b.call('leave',{room:input.room,password:'test-quiet-garden'})
 await a.call('duo',input,409)
 await b.call('duo',input,409)
 const invite=await a.call('invite',{})
 assert.equal(invite.link,a.base+'/#connect/'+invite.code)
 await c.call('join',{code:invite.code})
 await a.sync()
 const fresh=await A.sync()
 assert.notEqual(fresh.round,round)
 assert.equal(fresh.phase,'waiting')
 cannotRead(fresh,/原来的园子/)
})

test('双人自动进入，每一幕双方提交后才揭晓，重试与多个标签不能越过另一人',async t=>{
 const {a,b}=await room(t)
 const A=tab(a),B=tab(b),copy=tab(a)
 const first=await A.sync()
 const {round}=first
 assert.ok(round)
 assert.deepEqual(first,{round,phase:'waiting',online:onlyA,submitted:none,mine:{},peer:{}})
 assert.deepEqual(await copy.sync(),first)
 await A.submit(round,'event','单人不能开始',409)
 assert.deepEqual(await B.sync(),{...first,phase:'event',online:both})
 await B.again(round,409)
 await B.submit(round,'root','提前跳过',409)
 await A.submit(eventId(),'event','轮次不符',409)
 await A.submit(round,'event',' '.repeat(8),400)
 await A.submit(round,'event','字'.repeat(501),400)
 await A.send('submit',{round,text:'缺阶段'},409)
 await A.send('submit',{phase:'event',text:'缺轮次'},409)
 const mine={},peer={}
 for(const [phase,next] of [['event','tide'],['tide','root'],['root','light'],['light','done']]){
  const one=phase==='tide'?undefined:'近岸的'+phase
  const two=phase==='tide'?undefined:'对岸的'+phase
  if(phase==='tide')await A.submit(round,phase,'只确认阅读',400)
  const [sealed,repeat]=await Promise.all([A.submit(round,phase,one),copy.submit(round,phase,one)])
  assert.deepEqual(sealed,repeat)
  const revealed={...mine}
  if(one)mine[phase]=one
  assert.deepEqual(sealed,{round,phase,online:both,submitted:onlyA,mine,peer})
  if(one)await copy.submit(round,phase,'另一段话',409)
  const pending=await B.sync()
  assert.deepEqual(pending,{round,phase,online:both,submitted:onlyA,mine:peer,peer:revealed})
  cannotRead(await b.sync(),/近岸的/)
  const other=await B.submit(round,phase,two)
  if(two)peer[phase]=two
  assert.deepEqual(other,{round,phase:next,online:both,submitted:none,mine:peer,peer:mine})
  await B.submit(round,phase,two,409)
  assert.deepEqual(await A.sync(),{round,phase:next,online:both,submitted:none,mine,peer})
 }
 await A.submit(round,'done','不能再写',409)
 await A.again(eventId(),409)
 const consent=await A.again(round)
 assert.deepEqual(consent,{round,phase:'done',online:both,submitted:onlyA,mine,peer})
 assert.deepEqual(await copy.again(round),consent)
 await B.leave()
 assert.deepEqual(await A.sync(),{...consent,online:onlyA})
 assert.deepEqual((await B.sync()).peer,mine)
 const restarted=await B.send('again',{round,phase:'done'})
 assert.notEqual(restarted.round,round)
 assert.deepEqual(restarted,{round:restarted.round,phase:'event',online:both,submitted:none,mine:{},peer:{}})
 await B.again(round,409)
 await A.submit(round,'event','迟到的上一轮',409)
 assert.deepEqual(await A.sync(),restarted)
})

test('单个标签离开不影响其他标签，失联时暂停，重新进入后恢复已提交内容',async t=>{
 const {a,b}=await room(t)
 const A=tab(a),A2=tab(a),B=tab(b)
 const {round}=await A.sync()
 await A2.sync()
 await B.sync()
 assert.deepEqual((await A.leave()).online,both)
 await A.submit(round,'event','已离开',409)
 const text='纸'.repeat(500)
 await A2.submit(round,'event',text)
 assert.deepEqual((await A2.leave()).online,{a:false,b:true})
 await B.submit(round,'event','另一边还没回来',409)
 assert.deepEqual((await B.sync()).peer,{})
 const resumed=await A.sync()
 assert.deepEqual(resumed.mine,{event:text})
 assert.deepEqual(resumed.submitted,onlyA)
 t.mock.timers.enable({apis:['Date'],now:Date.now()})
 t.mock.timers.tick(7000)
 assert.deepEqual((await B.sync()).online,both)
 t.mock.timers.tick(3001)
 assert.deepEqual((await B.sync()).online,{a:false,b:true})
 await B.submit(round,'event','又断线了',409)
 assert.deepEqual(await A2.sync(),resumed)
 assert.deepEqual((await B.submit(round,'event','重逢')).peer,{event:text})
 await A2.leave()
 await B.leave()
 t.mock.timers.tick(20000)
 const paused=await A.sync()
 assert.deepEqual(paused,{round,phase:'tide',online:onlyA,submitted:none,mine:{event:text},peer:{event:'重逢'}})
 await A.submit(round,'tide',undefined,409)
 await B.sync()
 assert.deepEqual((await A.submit(round,'tide')).submitted,onlyA)
})

test('同一账号多设备在线时，退出只移除当前登录，改口令移除该账号的所有连接',async t=>{
 const {a,b,c}=await room(t)
 await c.auth('满','login')
 const A=tab(a,'same-tab'),C=tab(c,'same-tab'),B=tab(b)
 await A.sync()
 await C.sync()
 await B.sync()
 await a.call('logout',{})
 assert.deepEqual((await B.sync()).online,both)
 await c.call('password',{password:'test-quiet-garden',next:'a-new-password'})
 assert.deepEqual((await B.sync()).online,{a:false,b:true})
 await C.sync()
 assert.deepEqual((await B.sync()).online,both)
 await c.call('logout',{})
 assert.deepEqual((await B.sync()).online,{a:false,b:true})
})
