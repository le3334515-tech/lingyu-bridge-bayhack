import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../cloud/worker.mjs'

const endpoint='https://example.invalid/api/duo'
const origin='https://le3334515-tech.github.io'
const plain={'Content-Type':'text/plain;charset=UTF-8',Origin:origin}
const json={'Content-Type':'application/json'}
const post=(body,headers=plain)=>new Request(endpoint,{method:'POST',headers,body})

function service(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('../cloud/drizzle/0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql)
   return {bind:(...args)=>({first:()=>stmt.get(...args)??null,run:()=>({meta:stmt.run(...args)})})}
  },
  batch(statements){
   db.exec('BEGIN')
   try{const results=statements.map(s=>s.run());db.exec('COMMIT');return results}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 }
 const send=async(input,status=200,headers=plain)=>{
  const res=await worker.fetch(post(JSON.stringify(input),headers),{DB})
  assert.equal(res.status,status)
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin)
  return res.json()
 }
 const snapshot=()=>db.prepare('SELECT * FROM reading_rooms').all()
 return {send,snapshot}
}

test('加入已写入但响应丢失，原标签重试领取同一席位，不覆盖进度或延长有效期',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const {send,snapshot}=service(t)
 const a=await send({action:'create'})
 const request={action:'join',code:a.code,claim:crypto.randomUUID()}
 await send(request) // Drop the response after the database commit.
 const saved=snapshot()
 assert.ok(!JSON.stringify(saved).includes(request.claim))
 now+=5000
 const b=await send(request,200,json)
 assert.equal(b.room,a.room)
 assert.equal(b.role,'b')
 assert.equal(b.token,request.claim)
 assert.equal(b.expires,saved[0].expires)
 await send({...request,claim:crypto.randomUUID()},410)
 await send({action:'join',code:a.code},410)
 assert.deepEqual(snapshot(),saved)
 const sync=seat=>send({action:'sync',session:seat.role,room:seat.room,token:seat.token})
 assert.equal((await sync(a)).phase,'waiting')
 assert.equal((await sync(b)).phase,'event')
 const started=snapshot()
 assert.equal((await send(request)).room,b.room)
 assert.deepEqual(snapshot(),started)
 now=started[0].expires
 await send(request,410)
})

test('相同请求并行加入只占一次席，旧版 JSON 客户端仍能使用一次性同行码',async t=>{
 const {send,snapshot}=service(t)
 const a=await send({action:'create'},200,json)
 const join={action:'join',code:a.code,claim:crypto.randomUUID()}
 const [first,retried]=await Promise.all([send(join),send(join)])
 assert.deepEqual(first,retried)
 assert.equal(snapshot()[0].revision,1)
 const c=await send({action:'create'},200,json)
 const legacy={action:'join',code:c.code}
 const d=await send(legacy,200,json)
 assert.equal(d.room,c.room)
 assert.equal(d.role,'b')
 assert.notEqual(c.token,d.token)
 await send(legacy,410,json)
 await send({...legacy,claim:join.claim},410)
})

test('无效 claim、发起方席位和其他操作不能代替加入凭据',async t=>{
 const {send,snapshot}=service(t)
 const a=await send({action:'create'})
 const unchanged=snapshot()
 for(const claim of [null,'',123,{},[crypto.randomUUID()],'00000000-0000-1000-8000-000000000000','00000000-0000-4000-0000-000000000000']){
  await send({action:'join',code:a.code,claim},400)
 }
 await send({action:'create',claim:crypto.randomUUID()},400)
 await send({action:'join',code:a.code,claim:a.token},410)
 assert.deepEqual(snapshot(),unchanged)
 assert.equal((await send({action:'join',code:a.code,claim:crypto.randomUUID()})).role,'b')
})

test('健康检查和预检均不访问房间，拒绝跨站及向健康地址提交写入',async()=>{
 const env={get DB(){assert.fail('不应触碰数据库')}}
 const health=endpoint+'?health=1'
 for(const headers of [{},{Origin:origin}]){
  const res=await worker.fetch(new Request(health,{headers}),env)
  assert.equal(res.status,200)
  assert.equal(res.headers.get('Cache-Control'),'no-store')
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin)
  assert.deepEqual(await res.json(),{ok:true,service:'lingyu-duo',version:2})
 }
 const options=await worker.fetch(new Request(endpoint,{method:'OPTIONS',headers:{Origin:origin}}),env)
 assert.equal(options.status,204)
 assert.match(options.headers.get('Access-Control-Allow-Methods'),/POST/)
 assert.equal(options.headers.get('Access-Control-Allow-Headers'),'Content-Type')
 assert.equal((await worker.fetch(new Request(health,{headers:{Origin:'https://unrelated.invalid'}}),env)).status,403)
 assert.equal((await worker.fetch(new Request(health,{method:'POST',headers:plain,body:'{"action":"create"}'}),env)).status,400)
 assert.equal((await worker.fetch(new Request(endpoint),env)).status,400)
})

test('纯文本传输限定指定网页，沿用请求大小限制和 JSON 校验',async()=>{
 const env={get DB(){assert.fail('请求未通过校验')}}
 const reject=async(body,headers,status)=>{
  const res=await worker.fetch(post(body,headers),env)
  assert.equal(res.status,status)
  assert.ok((await res.json()).error)
 }
 const create='{"action":"create"}'
 for(const headers of [{'Content-Type':'text/plain'},{...plain,Origin:'null'},{...plain,Origin:'https://unrelated.invalid'}]){
  await reject(create,headers,403)
 }
 await reject(create,{...plain,'Content-Type':'text/plainx'},400)
 await reject(create,{...plain,'Content-Type':'application/jsonp'},400)
 await reject('not json',plain,400)
 await reject(new Uint8Array([34,255,34]),plain,400)
 await reject(create,{...plain,'Content-Length':'225001'},413)
 await reject(' '.repeat(225001),plain,413)
 await reject(JSON.stringify({action:'join',code:'a'.repeat(4096)}),plain,413)
 await reject(JSON.stringify({action:'join',code:'字'.repeat(2800)}),plain,413)
})
