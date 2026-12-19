import test from 'node:test'
import assert from 'node:assert/strict'
import {portraitRequest} from '../cloud/portrait.mjs'

const origin='https://le3334515-tech.github.io'
const endpoint='https://example.invalid/api/portrait'
const upstream='https://ws-test.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
const input={consent:true,lens:'feeling',passages:['我在想哪天改期更合适。']}
const answer={anchor:'改期',thought:'我可能更想早点定下时间。',question:'你当时最希望听到什么？'}
const reply=value=>Response.json({choices:[{message:{content:JSON.stringify({focus:'emotion',...value})}}]})

function service(){
 const env={
  get DB(){assert.fail('分析不应访问数据库')},
  LINGYU_LLM_URL:upstream,LINGYU_LLM_KEY:'test-only'
 }
 const calls=[]
 async function request(body=input,{site=origin,type='text/plain;charset=UTF-8',respond=()=>reply(answer)}={}){
  const headers={'Content-Type':type,'CF-Connecting-IP':'192.0.2.1'}
  if(site!==null)headers.Origin=site
  const raw=typeof body==='string'||body instanceof Uint8Array?body:JSON.stringify(body)
  const req=new Request(endpoint,{method:'POST',headers,body:raw})
  const send=async(url,init)=>{
   calls.push(new Request(url,init))
   return respond(init,calls.length)
  }
  return portraitRequest(req,env,send)
 }
 return {request,calls,env}
}

test('仅向指定模型发送确认片段，返回对应视角、原话和建议，不访问数据库',async()=>{
 const {request,calls}=service()
 const res=await request()
 assert.equal(res.status,200)
 assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin)
 assert.equal(res.headers.get('Cache-Control'),'no-store')
 assert.deepEqual(await res.json(),{source:'remote',lens:'feeling',focus:'感受与需要',...answer})
 assert.equal(calls.length,2)
 const [out]=calls
 assert.equal(out.url,upstream)
 assert.equal(out.method,'POST')
 assert.equal(out.redirect,'manual')
 assert.equal(out.headers.get('Authorization'),'Bearer test-only')
 assert.equal(out.headers.has('CF-Connecting-IP'),false)
 const payload=await out.json()
 assert.equal(payload.model,'deepseek-v4.1-flash')
 assert.equal(payload.enable_thinking,false)
 assert.deepEqual(payload.messages.map(m=>m.role),['system','user'])
 assert.deepEqual(JSON.parse(payload.messages[1].content),input.passages)
 assert.doesNotMatch(JSON.stringify(payload),/test-only|192\.0\.2\.1/)
})

test('来源错误、未明确同意或输入无效时不请求模型',async()=>{
 const {request,calls}=service()
 for(const site of [null,'null',origin+'.invalid']){
  assert.equal((await request(input,{site})).status,403)
 }
 for(const consent of [undefined,false,'true',1]){
  assert.equal((await request({...input,consent})).status,400)
 }
 for(const body of ['{',null,[],{...input,lens:'other'}]){
  assert.equal((await request(body)).status,400)
 }
 for(const passages of [[],['我'],[' '],[42],input.passages[0],[...input.passages,...input.passages],['字'.repeat(1201)]]){
  assert.equal((await request({...input,passages})).status,400)
 }
 for(const extra of [{book:{draft:'未确认'}},{model:'other'},{provider:'example.invalid'},{messages:[]}]){
  assert.equal((await request({...input,...extra})).status,400)
 }
 assert.equal(calls.length,0)
})

test('未配置密钥或服务地址不受支持时不发送用户内容',async()=>{
 const {request,calls,env}=service()
 delete env.LINGYU_LLM_KEY
 assert.equal((await request()).status,503)
 env.LINGYU_LLM_KEY='test-only'
 env.LINGYU_LLM_URL='https://example.invalid/v1/chat/completions'
 assert.equal((await request()).status,503)
 assert.equal(calls.length,0)
})

test('拒绝伪装的内容类型、损坏的 UTF-8 与超长请求体，正常 JSON 仍可发送',async()=>{
 const {request,calls}=service()
 const malformed=new TextEncoder().encode(JSON.stringify(input))
 malformed[malformed.findIndex(n=>n>127)]=255
 assert.equal((await request(input,{type:'text/plainx'})).status,400)
 assert.equal((await request(malformed)).status,400)
 assert.equal((await request(' '.repeat(24000)+JSON.stringify(input))).status,400)
 assert.equal(calls.length,0)
 assert.equal((await request(input,{type:'application/json'})).status,200)
 assert.equal(calls.length,2)
})

test('模型编造依据、添加未选经历、返回额外字段或请求失败时不交付结果',async()=>{
 const {request,calls}=service()
 for(const respond of [
  ()=>reply({...answer,anchor:'下雨'}),
  ()=>reply({...answer,thought:'我习惯提前把时间定下来。'}),
  ()=>reply({...answer,question:'你说“今天没空”的时候最关心什么？'}),
  ()=>reply({...answer,question:'你上次和同事吵架是什么时候？'}),
  ()=>reply({...answer,extra:'越界字段'}),
  ()=>Response.json({choices:[]}),
  ()=>new Response('test-only',{status:503}),
  ()=>{throw Error('test-only')}
 ]){
  const res=await request(input,{respond})
  assert.equal(res.status,502)
  assert.doesNotMatch(await res.text(),/下雨|同事|越界字段|test-only|改期|习惯|没空/)
 }
 assert.equal(calls.length,16)
})

test('同一地址的并发分析独立发出，回复顺序不同也只返回各自的依据',async()=>{
 const {request,calls}=service()
 const entries=Array.from({length:8},(_,i)=>({
  anchor:'安排'+i,passages:['我在想安排'+i+'何时改期更合适。'],pending:Promise.withResolvers()
 }))
 const jobs=entries.map(({passages,pending})=>request({...input,passages},{respond:()=>pending.promise}))
 await new Promise(resolve=>setImmediate(resolve))
 const sent=calls.length
 for(const {anchor,pending} of [...entries].reverse())pending.resolve(reply({...answer,anchor}))
 const responses=await Promise.all(jobs)
 assert.equal(sent,entries.length*2)
 for(const [i,res] of responses.entries()){
  assert.equal(res.status,200)
  assert.deepEqual(await res.json(),{source:'remote',lens:'feeling',focus:'感受与需要',...answer,anchor:entries[i].anchor})
 }
 const sentTexts=await Promise.all(calls.map(async req=>JSON.parse((await req.json()).messages[1].content)))
 assert.deepEqual(sentTexts.sort(),entries.flatMap(e=>[e.passages,e.passages]).sort())
})

test('先到的无效引文不能胜出，另一份合格分析可以立即返回',async()=>{
 const {request,calls}=service()
 const res=await request(input,{respond:(_,n)=>reply(n===1?{...answer,anchor:'无关内容'}:answer)})
 assert.deepEqual(await res.json(),{source:'remote',lens:'feeling',focus:'感受与需要',...answer})
 assert.equal(calls.length,2)
})

test('无需等慢请求，第一份有效回应返回后终止剩余请求',{timeout:2000},async()=>{
 const {request,calls}=service()
 let cancelled=false
 const res=await request(input,{respond:({signal},n)=>n===2?reply(answer):new Promise((_,reject)=>{
  signal.addEventListener('abort',()=>{cancelled=true;reject(Error('cancelled'))},{once:true})
 })})
 assert.equal(calls.length,2)
 assert.equal(cancelled,true)
 assert.deepEqual(await res.json(),{source:'remote',lens:'feeling',focus:'感受与需要',...answer})
})

test('可引用出现过的代词，但不能猜测另一人的想法或引入其他人物',async()=>{
 const {request}=service()
 const data={...input,passages:['我约他见面，他没有答应。']}
 const respond=thought=>request(data,{respond:()=>reply({...answer,anchor:'我约他见面',thought})})
 assert.equal((await respond('我约他见面时，可能在盼着早点定下安排。')).status,200)
 assert.equal((await respond('我觉得他不愿意和我见面。')).status,502)
 assert.equal((await respond('我想和她一起商量。')).status,502)
})

test('两条模型请求都聚焦当前视角。错误维度或泛泛追问不能抢先返回',async()=>{
 for(const [lens,focus,title,topic] of [
  ['feeling','interpretation','事实与猜测','情绪和可能需要'],
  ['role','turns','谁在提问，谁能回应','话语权'],
  ['mbti','JP','J / P · 确定与开放','对照两种具体做法'],
  ['jung','Ti','Ti · 理清逻辑','心理过程']
 ]){
  const {request,calls}=service()
  const res=await request({...input,lens},{respond:(_,n)=>reply({...answer,focus:n===1?'unrelated':focus})})
  assert.equal(res.status,200)
  assert.deepEqual(await res.json(),{source:'remote',lens,focus:title,...answer})
  for(const call of calls){
   const prompt=(await call.json()).messages[0].content
   assert.ok(prompt.includes(topic)&&prompt.includes(title))
   for(const part of ['95到125字','另一种可能','小动作','不填补没有写的细节'])assert.ok(prompt.includes(part))
   assert.doesNotMatch(prompt,/用约(40|65)字/)
   assert.ok(!prompt.includes('只谈我自己的感受或仍想弄清的问题'))
  }
  assert.equal((await request({...input,lens},{respond:()=>reply({...answer,focus,question:'你当时在想什么？'})})).status,502)
 }
})

test('八维接受同一名称的大小写和对应中文，拒绝其他视角以及把短问句作者认作听者',async()=>{
 const {request}=service()
 const input={consent:true,lens:'jung',passages:['你准备做什么呀？']}
 for(const focus of ['Ti','TI','ti','理清逻辑','Ti · 理清逻辑']){
  const res=await request(input,{respond:()=>reply({...answer,anchor:'准备做什么',focus})})
  assert.equal((await res.json()).focus,'Ti · 理清逻辑')
 }
 for(const bad of [{focus:'JP'},{question:'你听到这句问话时想到了什么？'},{thought:'我回答这个问题时有些不确定。'}]){
  const res=await request(input,{respond:()=>reply({...answer,anchor:'准备做什么',focus:'Ti',...bad})})
  assert.equal(res.status,502)
  assert.doesNotMatch(await res.text(),/准备做什么|我回答|你听到/)
 }
})

test('多页深读分别核对两处引文，拒绝同一页凑两句或虚构另一篇',async()=>{
 const {request}=service()
 const passages=['晚饭改期后我说都行。','看展推迟时我提了新时间。']
 const read=secondAnchor=>request({...input,passages},{respond:()=>reply({...answer,secondAnchor})})
 for(const other of ['改期','我说都行','未选原话',undefined])assert.equal((await read(other)).status,502)
 for(const set of [passages,[...passages].reverse()]){
  const res=await request({...input,passages:set},{respond:()=>reply({...answer,secondAnchor:'看展推迟'})})
  assert.equal(res.status,200)
  assert.equal((await res.json()).secondAnchor,'看展推迟')
 }
})
