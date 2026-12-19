import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,historyFor,seedBook,versions} from '../src/self-book.ts'
import {screen,wait} from './screen.mjs'

const url='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/portrait'
const first='约好的灯会临时改期了。',second='原定的画展挪到了周末。'
const withheld='这句不想发出去。'
const answer={source:'remote',anchor:'灯会临时改期',thought:'两次安排变化时，我都想早点知道新时间。',question:'你当时最想确认的是什么？'}
const saved=()=>[
 {...blank(),fact:first,context:'和朋友出门',view:'我有点失落。',answers:['我先问了新的日期。','模型代拟的建议','',''],
  origins:['本人填写','模型代拟'],opener:'不发送的开场白',ask:'不发送的提问',after:'我更希望提早知道。'},
 {...blank(),fact:second,view:withheld,answers:['我查了下周的日历。','','','']}
]
const privateText=/模型代拟|开场白|不发送的提问|另一角色的原话|草稿里的内容|示例手记|周五晚饭|周末去看展|同事要改会议时间/
const picker=s=>s.q('.sy-lens')
const submit=s=>s.btn('确认发送上方文字')
const permit=s=>s.all('.sy-lens .sy-check input').at(-1)
const pick=(s,fact)=>s.all('.sy-lens .sy-check').find(el=>el.textContent.includes(fact))?.querySelector('input')
const line=(s,text)=>s.all('.sy-page-lines label').find(el=>el.textContent.includes(text))?.querySelector('input')
async function chooseLens(s,name){
 await s.tap(s.q('.sy-lens [aria-label="'+name+'"]'))
 await s.tap('选这张')
}
async function loadJournal(t,book,respond){
 const calls=[]
 const other={...seedBook('b'),pages:[{...saved()[0],fact:'另一角色的原话'}]}
 const s=await screen(t,{base:'https://le3334515-tech.github.io/lingyu-bridge',async send(path,init){
  calls.push({path,init})
  if(path!==url)throw Error('测试只允许画像接口')
  const {lens,passages}=JSON.parse(init.body)
  return respond(lens,passages)
 }},'profile',{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.sessionStorage.setItem('lingyu.role','a')
  w.localStorage.setItem('lingyu.self.v1.a',JSON.stringify(book))
  w.localStorage.setItem('lingyu.self.v1.b',JSON.stringify(other))
 }})
 await s.until(()=>s.btn('从几页手记看自己'),'手记视角入口')
 return {...s,calls,readBook:()=>JSON.parse(s.w.localStorage.getItem('lingyu.self.v1.a'))}
}
async function openJournal(t,{pages=saved(),respond=(lens,passages)=>Response.json({...answer,lens,secondAnchor:passages[1].slice(2,9),focus:'感受与需要'})}={}){
 const book=seedBook('a')
 book.pages.unshift(...pages)
 book.pages.push({...saved()[0],demo:true,fact:'示例手记'})
 book.drafts.push({...saved()[0],fact:'草稿里的内容'})
 const s=await loadJournal(t,book,respond)
 await s.tap('从几页手记看自己')
 await chooseLens(s,'心理学')
 assert.doesNotMatch(picker(s).textContent,/尚未接入|当前未接入/)
 assert.deepEqual(s.calls,[])
 return s
}
async function chooseBoth(s){
 await s.tap(pick(s,first))
 assert.equal(s.q('.sy-lens .sy-preview'),null)
 await s.tap(pick(s,second))
 assert.ok(s.q('.sy-lens .sy-preview'))
 assert.ok(submit(s).disabled&&!permit(s).checked)
}
function checkCall({path,init},lens,passages){
 assert.equal(path,url)
 assert.equal(init.method,'POST')
 assert.equal(init.credentials,'omit')
 assert.equal(init.redirect,'error')
 assert.match(new Headers(init.headers).get('Content-Type'),/^text\/plain(?:;\s*charset=utf-8)?$/i)
 assert.doesNotMatch(init.body,privateText)
 assert.deepEqual(JSON.parse(init.body),{consent:true,lens,passages})
}

test('公开版从几页手记看自己可选两篇已存原话，删除预览行后需重新同意才提交',async t=>{
 const s=await openJournal(t)
 assert.equal(s.all('.sy-lens .sy-check input').length,2)
 assert.doesNotMatch(picker(s).textContent,privateText)
 await chooseBoth(s)
 assert.doesNotMatch(s.q('.sy-lens .sy-preview').textContent,privateText)
 await s.tap(permit(s))
 assert.ok(!submit(s).disabled)
 await s.tap(line(s,withheld))
 assert.ok(submit(s).disabled&&!permit(s).checked)
 await s.tap(permit(s))
 assert.deepEqual(s.calls,[])
 await s.tap(submit(s))
 await s.until(()=>s.q('.sy-lens .sy-notes'),'多页画像的真实接口返回格式')
 assert.equal(s.calls.length,1)
 checkCall(s.calls[0],'feeling',[
  [first,'和朋友出门','我有点失落。','我先问了新的日期。','我更希望提早知道。'].join('\n'),
  [second,'我查了下周的日历。'].join('\n')
 ])
 assert.ok(picker(s).textContent.includes(second.slice(2,9)))
 for(const key of ['anchor','thought','question'])assert.ok(picker(s).textContent.includes(answer[key]))
 assert.equal(submit(s),undefined)
 for(const name of ['重新分析','放入待确认画像','这不像我'])assert.ok(s.btn(name),name)
 assert.deepEqual(s.readBook().reviews,{})
 assert.equal(s.readBook().pages.find(p=>p.fact===second).view,withheld)
 await s.tap('放入待确认画像')
 await s.until(()=>Object.values(s.readBook().reviews).some(r=>r.text===answer.thought),'主动存为待确认')
 const review=Object.values(s.readBook().reviews).find(r=>r.text===answer.thought)
 assert.equal(review.status,'pending')
 assert.equal(review.lens,'心理学')
 assert.equal(s.calls.length,1)
})

test('公开版切换视角和手记需重新授权，只写经过也可暂存、重开、修改确认，删除依据时撤销画像',async t=>{
 const third='隔壁的茶馆提前打烊。'
 const pages=[first,second,third].map(fact=>({...blank(),fact}))
 const s=await openJournal(t,{pages})
 await chooseBoth(s)
 await s.tap(permit(s))
 await chooseLens(s,'荣格八维')
 assert.ok(submit(s).disabled&&!permit(s).checked)
 await s.tap(permit(s))
 await s.tap(pick(s,third))
 assert.ok(submit(s).disabled&&!permit(s).checked)
 await s.tap(pick(s,second))
 await s.tap(permit(s))
 assert.deepEqual(s.calls,[])
 await s.tap(submit(s))
 await s.until(()=>s.q('.sy-lens .sy-notes'),'无观心回答时仍可阅读分析')
 assert.equal(s.calls.length,1)
 checkCall(s.calls[0],'jung',[first,third])
 assert.ok(picker(s).textContent.includes(answer.thought))
 assert.equal(submit(s),undefined)
 assert.deepEqual(s.readBook().reviews,{})
 await s.tap('放入待确认画像')
 const pending=s.readBook(),next={...blank(),fact:'周日的聚会又改期了。'}
 assert.equal(Object.keys(pending.reviews).length,1)
 const [key,review]=Object.entries(pending.reviews)[0]
 assert.equal(review.status,'pending')
 assert.equal(review.lens,'荣格八维')
 assert.equal(review.text,answer.thought)
 assert.deepEqual(review.chosen,[[pages[0].id,pages[2].id],[]])
 assert.equal(review.sources,versions([pages[0],pages[2]]))
 assert.equal(historyFor(pending,next),undefined)
 assert.equal(s.calls.length,1)

 const fresh=await loadJournal(t,pending,()=>{throw Error('重开自卷时不应重新分析')})
 const portrait=text=>fresh.all('.sy-portrait').find(el=>el.textContent.includes(text))
 const card=portrait(answer.thought)
 assert.ok(card,'刷新后显示待确认的建议')
 assert.match(card.querySelector('.sy-state').textContent,/荣格八维.*待确认/)
 const sources=card.querySelectorAll('.sy-index')
 assert.equal(sources.length,2)
 assert.ok(sources[0].textContent.includes(first)&&sources[1].textContent.includes(third))
 await fresh.tap([...card.querySelectorAll('button')].find(el=>el.textContent.trim()==='修改或确认'))
 const edited='安排变动时，我想先核实时间，再决定去哪儿。'
 await fresh.set(edited,'.sy-line textarea')
 await fresh.tap('确认记入自卷')
 const accepted=fresh.readBook()
 assert.equal(accepted.reviews[key].status,'accepted')
 assert.equal(historyFor(accepted,next)?.text,edited)
 assert.match(portrait(edited).querySelector('.sy-state').textContent,/已确认/)
 await fresh.tap([...portrait(edited).querySelectorAll('.sy-index')].find(el=>el.textContent.includes(third)))
 await fresh.tap('删除这页')
 await fresh.tap('确认删除')
 const removed=fresh.readBook()
 assert.equal(removed.reviews[key],undefined)
 assert.equal(historyFor(removed,next),undefined)
 assert.equal(portrait(edited),undefined)
 assert.deepEqual(removed.pages.filter(p=>!p.demo).map(p=>p.fact),[first,second])
 assert.deepEqual(fresh.calls,[])
})

test('「这不像我」撤下建议并反馈，不保存、不重发，重新分析必须再次授权',async t=>{
 const s=await openJournal(t)
 await chooseBoth(s)
 await s.tap(line(s,withheld))
 const before=s.readBook()
 await s.tap(permit(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.sy-lens .sy-notes'),'建议可核对')
 await s.tap('这不像我')
 assert.ok(s.q('.sy-lens .sy-rejected')?.textContent.trim())
 for(const text of [answer.thought,answer.question])assert.ok(!picker(s).textContent.includes(text))
 assert.equal(s.btn('放入待确认画像'),undefined)
 assert.deepEqual(s.readBook(),before)
 assert.equal(s.calls.length,1)
 await s.tap('重新分析')
 assert.equal(s.q('.sy-lens .sy-rejected'),null)
 assert.ok(pick(s,first).checked&&pick(s,second).checked)
 assert.ok(!line(s,withheld).checked)
 assert.ok(submit(s).disabled&&!permit(s).checked)
 assert.deepEqual(s.readBook(),before)
 assert.equal(s.calls.length,1)
})

test('公开版只有一篇实存手记时给出单页入口提示，不发送草稿或示例凑数',async t=>{
 const s=await openJournal(t,{pages:[saved()[0]]})
 assert.equal(s.all('.sy-lens .sy-check input').length,1)
 await s.tap(pick(s,first))
 assert.match(picker(s).textContent,/AI 深读/)
 assert.ok(s.q('.hp-ai-toggle'))
 assert.equal(submit(s),undefined)
 assert.deepEqual(s.calls,[])
})

test('公开版自卷最多选四页，不能用重复手记凑足两页或向模型提交空白页',async t=>{
 const pages=[first,first,second,'午后的读书会。','河边的小聚。'].map(fact=>({...blank(),fact}))
 const s=await openJournal(t,{pages})
 const choices=s.all('.sy-lens .sy-check input')
 assert.equal(choices.length,5)
 await s.tap(choices[0])
 await s.tap(choices[1])
 assert.ok(!submit(s)||submit(s).disabled)
 await s.tap(choices[1])
 await s.tap(choices[2])
 await s.tap(line(s,second))
 assert.ok(permit(s).disabled&&submit(s).disabled)
 await s.tap(choices[3])
 await s.tap(choices[4])
 assert.ok(choices[1].disabled)
 assert.deepEqual(s.calls,[])
})

test('取消多页分析后丢弃迟到的回应，未勾选新授权时不重发',async t=>{
 const delayed=Promise.withResolvers()
 const s=await openJournal(t,{respond:()=>delayed.promise})
 await chooseBoth(s)
 await s.tap(permit(s))
 await s.tap(submit(s))
 await s.tap(s.all('.sy-lens button').find(el=>el.textContent.trim()==='取消'))
 assert.ok(s.calls[0].init.signal.aborted)
 delayed.resolve(Response.json(answer))
 await wait(70)
 assert.equal(s.q('.sy-lens .sy-notes'),null)
 assert.ok(submit(s).disabled&&!permit(s).checked)
 assert.equal(s.calls.length,1)
 assert.deepEqual(s.readBook().reviews,{})
})

test('多页原话核对失败后可重新授权重试，仅发送已勾选的内容',async t=>{
 let count=0
 const s=await openJournal(t,{respond:lens=>Response.json({...answer,lens,focus:'感受与需要',secondAnchor:++count===1?'同一页里的其他话':'画展挪到了周末'})})
 await chooseBoth(s)
 await s.tap(line(s,withheld))
 await s.tap(permit(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.sy-feedback [role=alert]'),'告知第二处引文核对失败')
 assert.ok(submit(s).disabled&&!permit(s).checked)
 assert.equal(s.q('.sy-lens .sy-notes'),null)
 assert.equal(count,1)
 await s.tap(permit(s))
 await s.tap(submit(s))
 await s.until(()=>s.q('.sy-lens .sy-notes'),'再次同意后重试')
 assert.match(s.calls[1].init.headers['Content-Type'],/application\/json/)
 assert.equal(s.calls[0].init.body,s.calls[1].init.body)
 assert.ok(!s.calls[1].init.body.includes(withheld))
 await s.tap('重新分析')
 assert.equal(count,2)
 assert.ok(submit(s).disabled&&!permit(s).checked)
})
