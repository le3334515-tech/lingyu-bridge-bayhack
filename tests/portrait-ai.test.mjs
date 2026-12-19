import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {blank,seedBook} from '../src/self-book.ts'
import {screen,wait} from './screen.mjs'

const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/portrait'
const solo='我在等一场春雨。',feeling='等到傍晚时，我有点着急。'
const event='河边的灯会改期了。',root='我担心错过约好的晚饭。',light='以后先问清时间。'
const omitted='这行只留给自己。'
const reply={lens:'feeling',focus:'感受与需要',source:'remote',anchor:event,thought:'两段经历都涉及等待的心情。',question:'你希望等到怎样的消息？'}
const privateWords=/另一角色的记录|未保存的草稿|模型代拟|对面写的信|对方的回忆|早已撤回|周五的晚饭|同事要改会议时间|周末去看展/
const records=s=>s.all('.hp-ai-record input')
const consent=s=>s.q('.hp-ai-consent input')
const submit=s=>s.q('.hp-ai-submit')
const result=s=>s.q('.hp-ai-result')
const lens=(s,title)=>s.tap(s.all('.history-portrait .lens-tab').find(el=>el.textContent.trim()===title))
const toggle=s=>s.tap(s.q('.hp-ai-toggle'))

async function profile(t,{empty=false,extra=0,answer=lens=>Response.json({...reply,lens,focus:{feeling:'感受与需要',role:'分工与责任',mbti:'E / I · 交流与独处',jung:'Si · 对照经验'}[lens]})}={}){
 const calls=[]
 const s=await screen(t,{base:'https://le3334515-tech.github.io/lingyu-bridge',async send(url,init={}){
  calls.push({url,init})
  if(url!==endpoint)throw Error('测试期间未允许其他访问')
  return answer(JSON.parse(init.body).lens)
 }},'profile',{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.sessionStorage.setItem('lingyu.role','a')
  const put=(key,value)=>w.localStorage.setItem(key,JSON.stringify(value))
  const book=seedBook('a'),time=Date.now(),id=randomUUID()
  book.drafts.push({...blank(),fact:'未保存的草稿'})
  put('lingyu.duo-history.v1.local.b.'+id,{id,time,event:'另一角色的记录',root,light})
  if(!empty){
   book.pages.push({...blank(),time,fact:solo+'\n  '+omitted,view:feeling,
    answers:['模型代拟的答复','','',''],origins:['模型代拟'],opener:'不提交开场白'})
   put('lingyu.duo-history.v1.local.a.'+id,{id,time:time-100,event,root,light,peer:'对面写的信'})
   const piece=(text,shared=true)=>({id:randomUUID(),time,label:'我的理解',text,shared})
   put('lingyu.stories.v1',[{id:randomUUID(),kind:'read',time:time-200,author:'b',revealed:true,title:'旧页',turns:{
    a:{confirmed:true,done:true,pieces:[piece('我在路口停了一会儿。'),piece('早已撤回',false)]},
    b:{confirmed:true,done:true,pieces:[piece('对方的回忆')]}
   }}])
   for(let i=0;i<extra;i++)book.pages.push({...blank(),time:time-300-i,fact:'第'+i+'次散步。'})
  }
  put('lingyu.self.v1.a',book)
 }})
 await s.until(()=>s.q('.history-portrait'),'自卷历史画像')
 return {...s,calls}
}

function checkRequest({url,init},expectedLens,passages){
 assert.equal(url,endpoint)
 assert.equal(init.method,'POST')
 assert.equal(init.credentials,'omit')
 assert.equal(init.redirect,'error')
 assert.match(new Headers(init.headers).get('Content-Type'),/^text\/plain(?:;\s*charset=utf-8)?$/i)
 assert.doesNotMatch(init.body,privateWords)
 assert.deepEqual(JSON.parse(init.body),{consent:true,lens:expectedLens,passages})
}

test('自卷没有本人记录时不显示 AI 入口，查看示例与草稿不会联网',async t=>{
 const s=await profile(t,{empty:true})
 assert.equal(s.q('.hp-ai-toggle'),null)
 assert.deepEqual(s.calls,[])
})

test('AI 深读只在明确同意并提交后发送选中的本人原话，单人和双人记录可逐行删选',async t=>{
 const s=await profile(t)
 await toggle(s)
 assert.equal(records(s).length,3)
 assert.ok(records(s).every(el=>!el.checked))
 assert.ok(!consent(s)?.checked)
 assert.ok(!submit(s)||submit(s).disabled)
 await s.tap(records(s)[0])
 await s.tap(records(s)[1])
 assert.equal(s.all('.hp-ai-line input:checked').length,6)
 assert.doesNotMatch(s.q('.hp-ai').textContent,privateWords)
 const skip=s.all('.hp-ai-line').find(el=>el.textContent.includes(omitted))
 assert.ok(skip)
 await s.tap(skip.querySelector('input'))
 assert.ok(!consent(s).checked&&submit(s).disabled)
 await s.tap(consent(s))
 assert.ok(!submit(s).disabled)
 assert.deepEqual(s.calls,[])
 await s.tap(submit(s))
 await s.until(()=>result(s),'返回深读结果')
 assert.equal(s.calls.length,1)
 checkRequest(s.calls[0],'feeling',[solo+'\n'+feeling,[event,root,light].join('\n')])
 for(const key of ['anchor','thought','question'])assert.ok(result(s).textContent.includes(reply[key]))
 assert.ok(!consent(s).checked)
 for(const storage of [s.w.localStorage,s.w.sessionStorage])assert.ok(!JSON.stringify(storage).includes(reply.thought))
 await s.tap(s.q('.hp-ai-clear'))
 assert.equal(result(s),null)
 assert.equal(s.calls.length,1)
})

test('最多选四条，撤销同意时不可提交，切换视角后必须重新授权',async t=>{
 const s=await profile(t,{extra:2})
 await toggle(s)
 assert.equal(records(s).length,5)
 for(let i=0;i<4;i++)await s.tap(records(s)[i])
 assert.equal(records(s).filter(el=>el.checked).length,4)
 assert.ok(records(s)[4].disabled)
 for(const i of [3,2,0])await s.tap(records(s)[i])
 await s.tap(consent(s))
 await s.tap(consent(s))
 assert.ok(submit(s).disabled)
 assert.deepEqual(s.calls,[])
 for(const [title,value] of [['社会学','role'],['MBTI','mbti'],['荣格八维','jung']]){
  const n=s.calls.length
  await lens(s,title)
  assert.equal(result(s),null)
  assert.ok(!consent(s).checked&&submit(s).disabled)
  assert.equal(s.calls.length,n)
  await s.tap(consent(s))
  await s.tap(submit(s))
  await s.until(()=>result(s),'切换后的深读结果')
  assert.equal(s.calls.length,n+1)
  assert.ok(result(s).querySelector('.hp-ai-focus').textContent.includes({role:'分工',mbti:'E / I',jung:'Si'}[value]))
  checkRequest(s.calls[n],value,[[event,root,light].join('\n')])
 }
 await s.tap(s.all('.hp-filter button').find(el=>el.textContent.trim()==='单人灵语'))
 assert.equal(result(s),null)
 assert.ok(!consent(s)?.checked)
 assert.ok(records(s).every(el=>!el.checked))
 assert.equal(s.calls.length,3)
})

for(const cancel of [true,false]){
 test((cancel?'取消深读':'分析中切换视角')+'后，迟到的答复不会覆盖当前页面',async t=>{
  const delayed=Promise.withResolvers()
  const s=await profile(t,{answer:()=>delayed.promise})
  await toggle(s)
  await s.tap(records(s)[1])
  await s.tap(consent(s))
  await s.tap(submit(s))
  assert.equal(s.calls.length,1)
  if(cancel)await s.tap(s.q('.hp-ai-cancel'))
  else await lens(s,'社会学')
  assert.ok(s.calls[0].init.signal.aborted)
  delayed.resolve(Response.json(reply))
  await wait(80)
  assert.equal(result(s),null)
  assert.ok(!s.q('.hp-ai').textContent.includes(reply.thought))
  assert.ok(!consent(s)?.checked)
  assert.equal(s.calls.length,1)
 })
}

test('变更拟发送原话后撤销原有授权，不能发送空白记录',async t=>{
 const s=await profile(t)
 await toggle(s)
 await s.tap(records(s)[2])
 assert.equal(s.all('.hp-ai-line input').length,1)
 await s.tap(consent(s))
 await s.tap(s.q('.hp-ai-line input'))
 assert.ok(!consent(s).checked&&consent(s).disabled&&submit(s).disabled)
 assert.ok(s.q('.hp-ai [role=alert]'))
 await s.tap(s.q('.hp-ai-line input'))
 assert.ok(!consent(s).checked&&submit(s).disabled)
 assert.deepEqual(s.calls,[])
})

test('模型返回的引文不在选中原话中时，拒绝展示结果且不自动重试',async t=>{
 const s=await profile(t,{answer:()=>Response.json({...reply,anchor:'我从未说过这句话。'})})
 await toggle(s)
 await s.tap(records(s)[1])
 await s.tap(consent(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.hp-ai [role=alert]'),'无原文依据时的错误提示')
 assert.ok(!s.q('.hp-ai').textContent.includes(reply.thought))
 assert.equal(result(s),null)
 assert.equal(s.calls.length,1)
 assert.ok(!consent(s).checked&&submit(s).disabled)
})

test('分析长时间无响应时释放界面，明确重试成功后忽略旧回复',async t=>{
 const pending=Promise.withResolvers()
 let attempt=0
 const s=await profile(t,{answer:()=>++attempt===1?pending.promise:Response.json(reply)})
 await toggle(s)
 await s.tap(records(s)[1])
 await s.tap(consent(s))
 const original=s.w.setTimeout.bind(s.w)
 s.w.setTimeout=(fn,ms,...args)=>original(fn,ms===10000?20:ms,...args)
 await s.tap(submit(s))
 await s.until(()=>s.q('.hp-ai-retry'),'恢复操作')
 assert.match(s.q('.hp-ai [role=alert]').textContent,/超时/)
 assert.equal(s.calls.length,1)
 assert.ok(s.calls[0].init.signal.aborted)
 assert.ok(!consent(s).checked&&records(s)[1].checked)
 s.w.setTimeout=original
 await s.tap(s.q('.hp-ai-retry'))
 await s.until(()=>result(s),'重试返回')
 assert.equal(s.calls.length,2)
 assert.equal(s.calls[0].init.body,s.calls[1].init.body)
 assert.equal(s.calls[1].init.headers['Content-Type'],'application/json')
 pending.resolve(Response.json({...reply,thought:'迟到的回复'}))
 await wait(50)
 assert.ok(result(s).textContent.includes(reply.thought))
 assert.doesNotMatch(result(s).textContent,/迟到的回复/)
})

test('模型校验失败后保留原话，改选立即撤销旧重试入口',async t=>{
 const s=await profile(t,{answer:()=>Response.json({issue:'validation'},{status:502})})
 await toggle(s)
 await s.tap(records(s)[0])
 await s.tap(consent(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.hp-ai-retry'),'允许重试')
 assert.ok(records(s)[0].checked)
 await s.tap(s.q('.hp-ai-line input'))
 assert.equal(s.q('.hp-ai-retry'),null)
 assert.ok(submit(s).disabled&&!consent(s).checked)
 assert.equal(s.calls.length,1)
})

test('拒绝与当前视角不符的模型结果，即使引文出自同一条记录',async t=>{
 const s=await profile(t,{answer:()=>Response.json(reply)})
 await lens(s,'荣格八维')
 await toggle(s)
 await s.tap(records(s)[1])
 await s.tap(consent(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.hp-ai-retry'),'提示重新核对')
 assert.equal(result(s),null)
 assert.ok(!s.q('.hp-ai').textContent.includes(reply.thought))
})
