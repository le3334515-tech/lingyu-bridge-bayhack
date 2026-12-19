import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {blank,seedBook} from '../src/self-book.ts'
import {screen} from './screen.mjs'

const key=(role,id)=>'lingyu.duo-history.v1.local.'+role+'.'+id
const saved=()=>({
 id:randomUUID(),time:Date.now(),
 event:'松桥灯会临时改期，我很失落。',
 root:'我担心错过最后一班船。',
 light:'下次我会提前确认船期。'
})
function readStory(){
 const piece=text=>({id:randomUUID(),time:Date.now(),label:'我的理解',text,shared:true})
 return {id:randomUUID(),kind:'read',author:'b',time:Date.now(),title:'那天下午',revealed:true,turns:{
  a:{confirmed:true,done:true,pieces:[piece('南岸花市人多，我想先找个安静的地方。')],reasonDraft:'未发出的寻根草稿'},
  b:{confirmed:true,done:true,pieces:[piece('对方说想去北山。')],root:piece('对方写在寻根牌里的话。')}
 }}
}
async function profile(t,{solo=false,records=[],stories}={}){
 const book=seedBook('a')
 book.drafts.push({...blank(),fact:'还没保存的青柠手记。',answers:['我想先等等。','','','']})
 if(solo)book.pages.push({...blank(),fact:'青石巷的约会取消了。',view:'我有些失落。',
  answers:['我先问了新的时间。','我希望提前确认。','','']})
 const calls=[]
 const s=await screen(t,{base:'https://history.invalid',async send(url){
  calls.push(url)
  throw Error('离线查看自卷')
 }},'profile',{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.sessionStorage.setItem('lingyu.role','a')
  const put=(name,value)=>w.localStorage.setItem(name,JSON.stringify(value))
  put('lingyu.self.v1.a',book)
  if(stories)put('lingyu.stories.v1',stories)
  for(const row of records)put(key('a',row.id),row)
  const other={...saved(),id:records[0]?.id||randomUUID(),event:'另一角色的私存原话。'}
  put(key('b',other.id),other)
 }})
 t.after(()=>assert.deepEqual(calls,[],'切换视角和管理依据无需联网'))
 await s.until(()=>s.q('.history-portrait'),'自卷历史画像')
 return s
}
const panel=s=>s.q('.history-portrait')
const results=s=>s.q('.portrait-results')?.textContent.trim()||''
const privateOrDemo=/青柠手记|另一角色的私存原话|同事要改会议时间|周末去看展|周五晚饭|我回了『都行』|对方说想去北山|对方写在寻根牌|未发出的寻根草稿/
async function expand(s,selector){
 const details=panel(s).querySelector(selector)
 assert.ok(details,selector)
 if(!details.open)await s.tap(details.querySelector('summary'))
 assert.ok(details.open)
 return details.textContent
}
async function press(s,title,scope='.history-portrait'){
 const button=s.all(scope+' button').find(el=>el.textContent.trim()===title)
 assert.ok(button,title)
 await s.tap(button)
}

test('四个自卷视角保留原话和多页回看，移除说明折叠区及其外链',async t=>{
 const s=await profile(t,{solo:true})
 for(const lens of ['心理学','社会学','MBTI','荣格八维']){
  await press(s,lens,'.hp-tabs')
  assert.ok(!s.q('.portrait-method,.history-portrait a[href^="https:"]'))
  assert.doesNotMatch(panel(s).textContent,/怎么看这些线索|本机分析按中文短语/)
  assert.match(await expand(s,'.portrait-sources'),/青石巷/)
  assert.ok(s.btn('从几页手记看自己'))
 }
})

test('自卷空历史不分析示例、手记草稿或另一角色的双人记录',async t=>{
 const s=await profile(t)
 assert.doesNotMatch(panel(s).textContent,privateOrDemo)
 assert.equal(panel(s).querySelector('.duo-record,.portrait-sources li'),null)
 assert.doesNotMatch(results(s),/\b[EI][NS][TF][JP]\b/i)
})

test('自卷按单人或双人历史筛选本人原话，四种视角可切换，八维逐项列出且不武断定型',async t=>{
 const s=await profile(t,{solo:true,records:[saved()],stories:[readStory()]})
 for(const [scope,include,exclude] of [
  ['单人灵语',[/青石巷/],/松桥灯会|南岸花市/],
  ['双人灵语',[/松桥灯会/,/南岸花市/],/青石巷/],
  ['全部',[/青石巷/,/松桥灯会/,/南岸花市/],privateOrDemo]
 ]){
  await press(s,scope)
  const sources=await expand(s,'.portrait-sources')
  for(const needle of include)assert.match(sources,needle)
  assert.doesNotMatch(sources,exclude)
  assert.doesNotMatch(panel(s).textContent,privateOrDemo)
 }
 const lenses=['心理学','社会学','MBTI','荣格八维']
 const tabs=()=>s.all('.history-portrait button.lens-tab')
 assert.deepEqual(tabs().map(el=>el.textContent.trim()).sort(),[...lenses].sort())
 const views=new Set(),steps=new Set()
 for(const title of lenses){
  await s.tap(tabs().find(el=>el.textContent.trim()===title))
  assert.deepEqual(tabs().filter(el=>el.getAttribute('aria-pressed')==='true').map(el=>el.textContent.trim()),[title])
  const text=results(s)
  assert.ok(text,title)
  const step=s.q('.hp-observation .hp-next')?.textContent
  assert.match(step,/^可以试试.{15,}/)
  steps.add(step)
  assert.doesNotMatch(text,/\b[EI][NS][TF][JP]\b/i)
  assert.doesNotMatch(panel(s).textContent,privateOrDemo)
  views.add(text)
 }
 assert.equal(views.size,4)
 assert.equal(steps.size,4)
 for(const fn of [/Ni|内[倾向]直觉/,/Ne|外[倾向]直觉/,/Si|内[倾向](?:感觉|实感)/,/Se|外[倾向](?:感觉|实感)/,
                  /Ti|内[倾向]思[维考]/,/Te|外[倾向]思[维考]/,/Fi|内[倾向]情感/,/Fe|外[倾向]情感/]){
  assert.match(results(s),fn)
 }
})

test('确认移除本人一轮双人历史后重新计算画像，另一角色的同轮记录不受影响',async t=>{
 const record=saved()
 const s=await profile(t,{records:[record]})
 const before=results(s)
 assert.ok(before)
 assert.match(await expand(s,'.portrait-sources'),/松桥灯会/)
 await expand(s,'.portrait-records')
 assert.equal(s.all('.duo-record').length,1)
 await press(s,'移除','.duo-record')
 assert.ok(s.w.localStorage.getItem(key('a',record.id)))
 await press(s,'确认移除','.duo-record')
 await s.until(()=>!s.q('.duo-record')&&results(s)!==before,'移除后重算画像')
 assert.equal(s.w.localStorage.getItem(key('a',record.id)),null)
 assert.ok(s.w.localStorage.getItem(key('b',record.id)))
 assert.doesNotMatch(panel(s).textContent,/松桥灯会|最后一班船|提前确认船期/)
 await s.go('home')
 await s.go('profile')
 assert.equal(s.q('.duo-record'),null)
 assert.doesNotMatch(panel(s).textContent,/松桥灯会|另一角色的私存原话/)
})

test('没有历史也能逐项对照 MBTI 和荣格八维，选择可撤销，不会被当成历史',async t=>{
 const s=await profile(t)
 for(const lens of ['MBTI','荣格八维']){
  await press(s,lens)
  assert.equal(s.all('.hp-lines details.hp-signal').length,8)
  assert.doesNotMatch(results(s),/暂无/)
  const options=new Set()
  for(const item of s.all('.hp-lines details.hp-signal')){
   await s.tap(item.querySelector('summary'))
   const prompt=item.querySelector('.hp-inquiry')
   assert.ok(prompt&&item.open)
   options.add(prompt.querySelector('p').textContent)
   const button=prompt.querySelector('.hp-pick')
   await s.tap(button)
   assert.equal(button.getAttribute('aria-pressed'),'true')
   assert.ok(s.q('.hp-expressions p').textContent.includes(item.querySelector('summary span').textContent))
   assert.match(item.querySelector('.hp-try').textContent,/试着说「.{6,}」/)
   assert.equal(s.q('.portrait-sources'),null)
   await s.tap(button)
   assert.equal(s.q('.hp-expressions'),null)
  }
  assert.equal(options.size,8)
  await s.tap(s.q('.hp-pick'))
  await press(s,'清空选择')
  assert.equal(s.q('.hp-expressions'),null)
  await s.tap(s.q('.hp-pick'))
 }
 await press(s,'心理学')
 assert.equal(s.q('.hp-expressions'),null)
 assert.equal(s.q('.hp-ai-toggle'),null)
})
