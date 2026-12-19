import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screen} from './screen.mjs'
import {canvasForTests} from './canvas.mjs'

const base='https://le3334515-tech.github.io/lingyu-bridge'
const code='QRSTU23456'
const claimPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const health={ok:true,service:'lingyu-duo',version:2}
const lost=()=>{throw new TypeError('test connection interrupted')}
const field='.duo-public .join-code'
const alert='.duo-public [role=alert]'
function success({action,body}){
 if(action==='health')return Response.json(health)
 if(action==='create'||action==='join')return Response.json({
  room:'test-room',token:body.claim??'test-host',role:action==='join'?'b':'a',
  code:body.code??'ABCDE78923',expires:Date.now()+600000
 })
 return Response.json({phase:'waiting',online:{a:true,b:false},submitted:{a:false,b:false}})
}

// Use the public edition in an isolated DOM. Capture requests before emulating
// a lost reply, including the requests that never produce an HTTP response.
async function visit(t,route,respond){
 const calls=[]
 const s=await screen(t,{base,async send(path,init={}){
  const url=new URL(path,base)
  const method=init.method??'GET'
  const body=init.body?JSON.parse(init.body):undefined
  const call={url,method,body,action:body?.action??'health',type:new Headers(init.headers).get('Content-Type')}
  calls.push(call)
  return respond(call,calls.length)
 }},route,{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.TextEncoder=TextEncoder
  canvasForTests(w)
 }})
 return {...s,calls,actions:()=>calls.map(c=>c.action),joins:()=>calls.filter(c=>c.action==='join')}
}

for(const [action,failure] of [
 ['create',lost],
 ['join',()=>new Response('<html>unavailable</html>',{headers:{'Content-Type':'text/html'}})]
]){
 test('简化请求'+(action==='create'?'断网后重新建房':'返回网页后重新加入')+'，先只读确认服务可达性并沿用 JSON 请求同步',async t=>{
  const s=await visit(t,action==='create'?'duo':'duo/'+code,(call,n)=>n===1?failure():success(call))
  await s.until(()=>s.actions().includes('sync'),'切换后同步')
  assert.deepEqual(s.actions().slice(0,4),[action,'health',action,'sync'])
  const [primary,probe,retry,sync]=s.calls
  assert.equal(probe.method,'GET')
  assert.equal(probe.body,undefined)
  assert.equal(probe.url.pathname,'/api/duo')
  assert.equal(probe.url.search,'?health=1')
  assert.equal(probe.url.origin,primary.url.origin)
  assert.equal(retry.url.origin,probe.url.origin)
  assert.equal(sync.url.href,retry.url.href)
  assert.deepEqual(retry.body,primary.body)
  for(const request of [primary,retry,sync]){
   assert.equal(request.url.protocol,'https:')
   assert.equal(request.method,'POST')
   if(request!==primary)assert.equal(request.type,'application/json')
   else assert.match(request.type,/^text\/plain;\s*charset=utf-8$/i)
  }
  if(action==='join'){
   assert.equal(primary.body.code,code)
   assert.match(primary.body.claim,claimPattern)
   assert.equal(sync.body.token,primary.body.claim)
  }else assert.ok(!('claim' in primary.body))
  assert.ok(!('claim' in sync.body))
 })
}

test('健康响应不属于目标服务时不向它发送同行码或席位凭据',async t=>{
 const s=await visit(t,'duo/'+code,call=>call.action==='health'
  ?Response.json({...health,service:'another-app'}):lost())
 await s.until(()=>s.q(alert),'提示连接失败')
 assert.deepEqual(s.actions(),['join','health'])
 assert.equal(s.calls[1].method,'GET')
 assert.equal(s.calls[1].url.search,'?health=1')
 assert.equal(s.calls[1].body,undefined)
 assert.equal(s.q(field).value,code)
})

test('加入回复丢失且健康检查失败，手动重试复用原凭据，改用另一邀请码时重新生成',async t=>{
 const another='ABCDE78923'
 const s=await visit(t,'duo/'+code,call=>call.body?.code===code||call.action==='health'?lost():success(call))
 await s.until(()=>s.q(alert),'首次断线')
 assert.equal(s.q(field).value,code)
 assert.deepEqual(s.actions(),['join','health'])
 await s.tap('加入')
 await s.until(()=>s.joins().length===2&&s.q(alert),'重试原同行码')
 await s.set(another,field)
 await s.tap('加入')
 await s.until(()=>s.actions().includes('sync'),'另一同行码加入成功')
 const joins=s.joins()
 assert.deepEqual(joins.map(c=>c.body.code),[code,code,another])
 for(const {body} of joins)assert.match(body.claim,claimPattern)
 assert.equal(joins[0].body.claim,joins[1].body.claim)
 assert.notEqual(joins[1].body.claim,joins[2].body.claim)
})

test('服务返回 410 时显示原错误，不切换线路，也不再次提交',async t=>{
 const error='同行码已使用或已过期，请对方重新邀请。'
 const s=await visit(t,'duo/'+code,()=>Response.json({error},{status:410}))
 await s.until(()=>s.q(alert),'显示过期原因')
 assert.equal(s.q(alert).textContent,error)
 assert.deepEqual(s.actions(),['join'])
 assert.equal(s.q(field).value,code)
})
