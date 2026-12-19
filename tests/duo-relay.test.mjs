import test from 'node:test'
import assert from 'node:assert/strict'
import {openRelay} from '../src/duoRelay.mjs'

const code='Q7R8A2B9C4'

// A pipe transfers one POST to one GET. Neither side completes until its
// counterpart arrives, and aborting a pending request removes it from the pipe.
function pipes(t){
 t.mock.method(globalThis,'fetch',()=>assert.fail('中继测试不得访问网络'))
 const pending=new Set(),history=[]
 const posted=Promise.withResolvers()
 async function transport(url,init={}){
  const {method='GET',signal,body,headers}=init
  signal?.throwIfAborted()
  const path=String(url)
  assert.equal(new URL(path).origin,'https://ppng.io')
  assert.ok(method==='GET'||method==='POST')
  if(method==='POST')assert.ok(body instanceof Uint8Array)
  const item={method,path,body,headers:[...new Headers(headers)],...Promise.withResolvers()}
  history.push(item)
  if(method==='POST')posted.resolve()
  const other=[...pending].find(r=>r.path===path&&r.method!==method)
  if(other){
   pending.delete(other)
   const [get,post]=method==='GET'?[item,other]:[other,item]
   get.resolve(new Response(post.body))
   post.resolve(new Response('ok'))
  }else pending.add(item)
  const abort=()=>{if(pending.delete(item))item.reject(signal.reason)}
  signal?.addEventListener('abort',abort,{once:true})
  try{return await item.promise}
  finally{signal?.removeEventListener('abort',abort)}
 }
 return {transport,pending,history,posted:posted.promise}
}

async function pair(t,handler){
 const pipe=pipes(t)
 const host=await openRelay(code,pipe.transport)
 const guest=await openRelay(code,pipe.transport)
 const ctrl=new AbortController()
 t.after(()=>ctrl.abort())
 host.serve(handler,ctrl.signal)
 return {...pipe,call:body=>guest.call(body,ctrl.signal),close:()=>ctrl.abort()}
}

test('中继双向传递原文和回音，传输地址、请求头和数据包都不出现同行码、席位或正文',async t=>{
 const request={action:'submit',code,token:'test-seat-private',text:'我想约你周日散步。'}
 const response={phase:'tide',peer:{event:'我也想一起去。'}}
 const received=[]
 const {call,history}=await pair(t,async body=>{received.push(body);return response})
 assert.deepEqual(await call(request),response)
 assert.deepEqual(received,[request])
 const posts=history.filter(r=>r.method==='POST')
 assert.ok(posts.length>=2)
 const wire=history.map(r=>r.path+JSON.stringify(r.headers)+new TextDecoder().decode(r.body)).join('\n')
 for(const value of [code,request.token,request.text,response.peer.event]){
  assert.ok(!wire.includes(value))
  assert.ok(!wire.includes(encodeURIComponent(value)))
 }
})

test('加入端同时同步、看信和游园，各自收到对应的结果',async t=>{
 const actions=['sync','inbox','garden','sync']
 const received=[]
 const last=Promise.withResolvers()
 const {call}=await pair(t,async({action,index})=>{
  received.push(index)
  if(index===0)await last.promise
  if(index===actions.length-1)last.resolve()
  return {result:action,number:index}
 })
 const results=await Promise.all(actions.map((action,index)=>call({action,index})))
 assert.deepEqual(results,actions.map((result,number)=>({result,number})))
 assert.deepEqual(received.sort(),[0,1,2,3])
})

test('房间业务错误保留状态和提示，下一次操作仍可成功',async t=>{
 const {call}=await pair(t,async body=>{
  if(body.action==='join')throw Object.assign(Error('同行码已过期。'),{status:410})
  return {ready:true}
 })
 await assert.rejects(call({action:'join',code}),{status:410,message:'同行码已过期。'})
 assert.deepEqual(await call({action:'sync'}),{ready:true})
})

test('房主未上线时取消加入，正在等待的发送和接收都会结束',async t=>{
 const {transport,pending,posted}=pipes(t)
 const guest=await openRelay(code,transport)
 const ctrl=new AbortController()
 const attempt=guest.call({action:'join',code},ctrl.signal)
 await posted
 assert.ok(pending.size>0)
 ctrl.abort()
 await assert.rejects(attempt,{name:'AbortError'})
 assert.equal(pending.size,0)
})

test('切网后旧 POST 即使没有结束，取消该操作也能释放队列，让下一条消息发出',async t=>{
 const {transport,pending}=pipes(t)
 const started=Promise.withResolvers()
 let stuck=true
 const guest=await openRelay(code,async(url,init)=>{
  if(stuck&&init.method==='POST'){
   stuck=false
   started.resolve()
   return new Promise(()=>{})
  }
  return transport(url,init)
 })
 const host=await openRelay(code,transport)
 const room=new AbortController()
 t.after(()=>room.abort())
 host.serve(async body=>({received:body.action}),room.signal)
 const old=new AbortController()
 const first=guest.call({action:'sync'},old.signal)
 await started.promise
 old.abort()
 await assert.rejects(first,{name:'AbortError'})
 assert.deepEqual(await guest.call({action:'inbox'},AbortSignal.any([room.signal,AbortSignal.timeout(3000)])),{received:'inbox'})
 room.abort()
 assert.equal(pending.size,0)
})

test('无效数据包不触发房间操作，后续请求仍可抵达，关闭房间会停止监听',async t=>{
 const received=[]
 const {transport,history,pending,call,close}=await pair(t,async body=>{
  received.push(body)
  return {ok:true}
 })
 const inbox=history.find(r=>r.method==='GET')
 await transport(inbox.path,{method:'POST',body:new Uint8Array([1,2,3])})
 assert.deepEqual(await call({action:'sync'}),{ok:true})
 assert.deepEqual(received,[{action:'sync'}])
 close()
 assert.equal(pending.size,0)
})

test('手机重新联网时重开接收，即便旧的等待请求无视取消也能继续收牌',async t=>{
 const {transport}=pipes(t)
 const events=new EventTarget()
 const previous=Object.getOwnPropertyDescriptor(globalThis,'addEventListener')
 Object.defineProperty(globalThis,'addEventListener',{value:events.addEventListener.bind(events),configurable:true})
 t.after(()=>{
  if(previous)Object.defineProperty(globalThis,'addEventListener',previous)
  else delete globalThis.addEventListener
 })
 let stalled=true
 const host=await openRelay(code,(url,init)=>{
  if(stalled&&init.method==='GET'){
   stalled=false
   return new Promise(()=>{})
  }
  return transport(url,init)
 })
 const room=new AbortController()
 t.after(()=>room.abort())
 host.serve(async body=>({phase:body.phase}),room.signal)
 assert.equal(stalled,false)
 events.dispatchEvent(new Event('online'))
 const guest=await openRelay(code,transport)
 const result=await guest.call({action:'sync',phase:'tide'},AbortSignal.timeout(3000))
 assert.deepEqual(result,{phase:'tide'})
})
