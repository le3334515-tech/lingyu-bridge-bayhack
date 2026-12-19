import assert from 'node:assert/strict'
import {test} from 'node:test'
import {room,cannotRead} from './http-client.mjs'
import {screen} from './screen.mjs'
import {blank,seedBook,revise,patterns,historyFor,eraseObservation,passage} from '../src/self-book.ts'
import {perspectiveService} from '../api/perspective.mjs'
import {Request} from '../api/mind.mjs'

test('自卷隔开示例和草稿，同一件事不会凑数。确认、关闭历史、删除依据与删除观察分别生效',()=>{
 const book=seedBook('a')
 const pages=book.pages.map(page=>({...page,id:'own'+page.id,demo:false}))
 const [contrast,first,second]=pages
 const next={...blank(),fact:'晚饭改到了周日'}
 book.pages.push(first,{...first,id:'duplicate'})
 book.drafts.push(second)
 assert.equal(patterns(book).length,1)
 book.pages.pop()
 book.pages.push(second,contrast)
 const p=patterns(book).find(p=>!p.support[0].demo)
 assert.equal(p.status,'pending')
 assert.deepEqual(p.exceptions,[contrast])
 assert.equal(historyFor(book,next),undefined)
 book.reviews[p.key]={status:'accepted',text:'我有时怕显得着急。',sources:p.sources,confirmed:1234}
 assert.equal(historyFor(book,next).confirmed,1234)
 assert.equal(historyFor(book,contrast),undefined)
 assert.equal(historyFor({...book,history:false},next),undefined)
 const erased=eraseObservation(book,p)
 assert.equal(patterns(erased).length,1)
 assert.equal(erased.pages.length,6)
 const modified=revise({...book,pages:book.pages.filter(e=>e.id!==contrast.id)})
 assert.equal(patterns(modified).at(-1).status,'review')
 assert.equal(historyFor(modified,next),undefined)
 assert.deepEqual(revise({...modified,pages:modified.pages.filter(e=>e.id!==first.id)}).reviews,{})
})

const answer={anchor:'改期',thought:'我可能更想早点定下时间。',question:'你当时最希望听到什么？'}
test('四个联网视角仅发送确认的文字，拒绝未授权、服务变化、无依据和替人下结论的回应',async()=>{
 const captured=[]
 let output=answer
 const service=perspectiveService({LINGYU_LLM_URL:'https://model.invalid/v1/chat/completions',LINGYU_LLM_MODEL:'fixture',LINGYU_LLM_KEY:'test-only'},async(url,init)=>{
  captured.push(JSON.parse(init.body))
  return Response.json({choices:[{message:{content:JSON.stringify(output)}}]})
 })
 const entry={...blank(),fact:'晚饭改期',answers:['我先问时间','不公开','',''],after:'不公开',opener:'不公开'}
 const req={kind:'perspective',step:1,provider:service.provider,passages:[passage(entry,1)],consent:true,lens:'role'}
 assert.equal(Request.safeParse({...req,consent:undefined}).success,false)
 assert.equal(Request.safeParse({...req,book:entry}).success,false)
 await assert.rejects(service.read({...req,provider:'new.invalid'}))
 await assert.rejects(perspectiveService({}).read(req))
 assert.equal(captured.length,0)
 for(const lens of ['role','feeling','jung','mbti']){
  const result=await service.read({...req,lens})
  assert.deepEqual(result,{source:'remote',...answer})
  assert.deepEqual(JSON.parse(captured.at(-1).messages[1].content),['晚饭改期\n我先问时间'])
 }
 assert.equal(new Set(captured.map(c=>c.messages[0].content)).size,4)
 cannotRead(captured,/不公开|test-only/)
 for(const patch of [{anchor:'下雨'},{thought:'我觉得对方不想见我。'},{thought:'我可能有童年创伤。'},{question:'你上次和同事吵架是什么时候？'}]){
  output={...answer,...patch}
  await assert.rejects(service.read(req),/原文依据/)
 }
})

test('观心收牌保留草稿，联网分析更改片段或视角后要重新同意，生成的措辞尚未作答',async t=>{
 const requests=[]
 const client={base:'https://self.invalid',async send(path,init){
  if(path==='/api/guide'){
   requests.push(JSON.parse(init.body))
   return Response.json(answer)
  }
  return Response.json({member:null,service:{model:{available:false,remote:'model.invalid'}}})
 }}
 const s=await screen(t,client,'solo')
 await s.set('晚饭改期')
 await s.tap('再想一想')
 await s.set('现在只写给自己')
 await s.tap('继续想想')
 await s.set('还在斟酌')
 await s.tap(s.q('.sy-options button'))
 await s.tap(s.q('.choice-sheet p'))
 assert.equal(s.q('textarea').value,'还在斟酌')
 assert.equal(s.q('.sy-options [aria-pressed=true]').getAttribute('aria-label'),'自己写')
 await s.tap('换个视角看这一次')
 const select=async label=>{await s.tap(s.q('.sy-lens [aria-label="'+label+'"]'));await s.tap('选这张')}
 await select('心理学')
 const permit=()=>s.tap(s.q('.sy-lens .sy-check input'))
 await permit()
 await select('社会学')
 assert.ok(s.btn('确认发送上方文字').disabled)
 await permit()
 await s.tap(s.all('.sy-page-lines input')[1])
 assert.ok(s.btn('确认发送上方文字').disabled)
 await permit()
 assert.deepEqual(requests,[])
 await s.tap('确认发送上方文字')
 assert.equal(s.btn('确认发送上方文字'),undefined)
 assert.ok(s.btn('重新分析'))
 assert.deepEqual(requests[0].passages,['晚饭改期'])
 assert.equal(requests.length,1)
 await s.tap('用这句改写')
 assert.equal(s.q('textarea').value,answer.thought)
 await s.tap('跳过')
 await s.tap('先到这里')
 await s.tap('保存给自己')
 assert.doesNotMatch(s.body(),/可能更想早点/)
})

test('两人服务仅交付本人预览确认的一段，保留私藏页，单独撤回后对方视图同步消失',async t=>{
 const {a,b}=await room(t)
 const mine=await screen(t,a,'solo')
 await mine.set('晚饭改期。我还没说的心事。')
 await mine.tap('保存给自己')
 await mine.tap('分享这一段')
 await mine.tap(mine.q('.sy-segment'))
 await mine.tap('预览这一段')
 assert.match(mine.body(),/分享给舟/)
 assert.doesNotMatch(mine.body(),/还没说的心事/)
 cannotRead(await b.sync(),/晚饭改期|还没说的心事/)
 await mine.tap('确认分享这一段')
 await mine.until(()=>mine.q('.sy-shared'))
 const theirs=await screen(t,b,'profile')
 assert.match(theirs.body(),/晚饭改期/)
 cannotRead(await b.sync(),/还没说的心事/)
 assert.deepEqual(Object.keys(b.state.excerpts[0]).sort(),['from','id','sent','text'])
 assert.equal(b.state.book.pages.length,0)
 await mine.tap('撤回这段')
 await mine.tap('确认撤回这段')
 theirs.signal()
 await theirs.until(()=>!theirs.q('.sy-shared'))
 cannotRead(await b.sync(),/晚饭改期|还没说的心事/)
 assert.equal((await a.sync()).book.pages.length,1)
})

test('自卷的联网建议需二次核对才能写入画像，保存视角与依据，删除观察不会删除手记',async t=>{
 const {a,b}=await room(t)
 const pages=['晚饭改期','看展改期'].map(fact=>({...blank(),fact,answers:['我先等一会儿','','','']}))
 await a.update({op:'book',version:0,book:{...a.state.book,pages}})
 const requests=[]
 const client={base:a.base,async send(path,init){
  if(path==='/api/guide'){
   requests.push(JSON.parse(init.body))
   return Response.json(answer)
  }
  const result=await a.send(path,init)
  if(result.status!==200)return result
  const data=await result.json()
  data.service.model.remote='model.invalid'
  return Response.json(data)
 }}
 const s=await screen(t,client,'profile')
 await s.tap('从几页手记看自己')
 await s.tap(s.q('.sy-lens [aria-label="荣格八维"]'))
 await s.tap('选这张')
 for(const input of s.all('.sy-lens .sy-check input'))await s.tap(input)
 assert.deepEqual(requests,[])
 await s.tap(s.all('.sy-lens .sy-check input').at(-1))
 await s.tap('确认发送上方文字')
 assert.equal(requests[0].lens,'jung')
 assert.equal(requests[0].passages.length,2)
 assert.equal(s.q('.sy-portrait'),null)
 await s.tap('放入待确认画像')
 assert.match(s.q('.sy-state').textContent,/荣格八维 · 待确认/)
 assert.equal(s.btn('分享这一段'),undefined)
 await s.tap('修改或确认')
 await s.tap('确认记入自卷')
 await s.until(()=>s.btn('分享这一段'))
 const [review]=Object.values((await a.sync()).book.reviews)
 assert.equal(review.lens,'荣格八维')
 assert.equal(review.status,'accepted')
 assert.ok(review.confirmed)
 cannotRead(await b.sync(),/晚饭改期|荣格八维|定下时间/)
 await s.tap('重新审视')
 await s.tap('删除观察')
 await s.tap('确认删除观察，保留原手记')
 assert.equal(s.q('.sy-portrait'),null)
 assert.equal((await a.sync()).book.pages.length,2)
})
