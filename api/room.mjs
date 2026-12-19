import {z} from 'zod'
import {changeVisits,visibleVisits} from '../src/visits.ts'
import {visibleDuet,writeDuet} from './duets.ts'

export const id=z.string().regex(/^[a-zA-Z0-9_-]{6,64}$/)
const time=z.number().int().nonnegative()
const line=z.string().trim().min(1).max(1200)
const role=z.enum(['a','b'])
const option=z.number().int().min(0).max(3)
const card=z.enum(['赠玉','围炉','归舟','重逢'])
const piece=z.object({id,text:line,label:z.string().trim().min(1).max(25),time,shared:z.boolean()}).strict()
const agreement=z.object({text:line,author:role,accepted:z.boolean()}).strict()
const diff=z.object({
 pieces:z.array(piece).min(1).max(8),supplement:piece,root:piece,reason:piece,
 confirmed:z.literal(true),joined:z.literal(true),done:z.literal(true),save:z.boolean(),
 item:z.enum(['桥灯','茶盏']),answerDraft:z.string().max(600),extraDraft:z.string().max(600),
 rootDraft:z.string().max(1200),promiseDraft:z.string().max(600),reasonDraft:z.string().max(600)
}).partial().strict()
const date=z.iso.date()
const photo=z.string().max(210000).regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/)
const msg=z.string().max(600)
const e=z.object({
 id,time,fact:msg,view:msg,ask:msg,opener:z.string().max(1200),answers:z.array(msg).length(4),
 context:msg,after:msg,demo:z.boolean().optional(),invite:id.optional(),origins:z.array(z.string().max(24)).max(4).optional(),editedByAI:z.boolean().optional()
}).strict()
const review=z.object({text:line,status:z.enum(['pending','accepted','rejected','review','removed']),confirmed:time.optional(),sources:z.string().max(16000),byAI:z.boolean().optional(),lens:z.enum(['心理学','社会学','荣格八维','MBTI']).optional(),chosen:z.array(z.array(id).max(4)).length(2).optional()})
export const book=z.object({pages:z.array(e).max(500),drafts:z.array(e).max(100),
 reviews:z.record(z.string().max(160),review),history:z.boolean()}).strict()
export const blankBook=()=>({pages:[],drafts:[],reviews:{},history:true})
export const garden=()=>({stories:[],mail:[],album:[],visits:[],duets:[]})
const duetEvent=z.discriminatedUnion('type',[
 z.object({type:z.literal('create'),kind:z.enum(['daily','read']),title:z.string().trim().min(1).max(600)}).strict(),
 z.object({type:z.enum(['draft','private','share']),index:option,text:z.string().max(1200).optional(),label:z.string().max(120).optional()}).strict(),
 z.object({type:z.enum(['withdraw','seen']),index:option}).strict(),
 z.object({type:z.literal('place')}).strict(),
 z.object({type:z.enum(['propose','accept','removeLight']),text:line}).strict()
])
const actions=z.discriminatedUnion('op',[
 z.object({op:z.literal('duet'),id,event:duetEvent}).strict(),
 z.object({op:z.literal('excerpt'),id,text:line}).strict(),
 z.object({op:z.literal('withdrawExcerpt'),id}).strict(),
 z.object({op:z.literal('new'),id,title:z.string().trim().min(1).max(600),kind:z.enum(['daily','read']),demo:z.boolean().optional(),options:z.array(z.string().trim().min(1).max(72)).length(3).optional(),pieces:z.array(piece).min(1).max(8)}).strict(),
 z.object({op:z.literal('change'),id,fields:diff,closed:z.literal(true).optional(),hide:z.literal(true).optional(),reveal:z.literal(true).optional(),promise:agreement.nullable().optional(),previous:agreement.optional()}).strict(),
 z.object({op:z.literal('letter'),id,note:msg,card:card.optional(),reply:id.optional()}).strict(),
 z.object({op:z.enum(['open','recall','remove']),id}).strict(),
 z.object({op:z.literal('page'),id,title:z.string().trim().min(1).max(24),date,create:z.boolean(),caption:z.string().max(400),image:photo.optional()}).strict(),
 z.object({op:z.literal('visit'),event:z.object({
  id,action:z.enum(['start','open','respond','return','cancel','unreply']),kind:z.enum(['hearth','boat','jade','meet','game']).optional(),option:option.optional(),guess:option.optional(),round:option.optional(),tea:option.optional(),note:z.string().trim().max(240).optional(),when:z.string().trim().max(55).optional(),story:id.optional()
 }).strict()}).strict()
])

export function insist(ok,message='内容已更新，请在本页重新确认。',status=409){
 if(!ok)throw Object.assign(new Error(message),{status})
}
const other=r=>r==='a'?'b':'a'
const matches=(a,b)=>a?.text===b?.text&&a?.author===b?.author&&a?.accepted===b?.accepted
function revise(s,c,me){
 insist(s&&!s.closed,'这次邀请已经结束。')
 const mine=s.turns[me],wasReady=!!s.revealed,read=s.kind==='read'
 if(c.closed){insist(!wasReady);s.closed=true;return}
 if(c.hide){insist(read&&s.author===me);s.titleHidden=true}
 if(c.reveal){
  insist(s.turns.a.confirmed&&s.turns.b.confirmed,'两人都确认后才能揭晓。')
  s.revealed=true
 }
 const patch=c.fields
 if(patch.pieces){
  if(!mine.confirmed){
   insist(patch.confirmed&&patch.pieces.every(p=>p.shared))
   insist(!read||me===s.author||mine.joined,'请先确认参与这次共读。')
   insist(read||patch.pieces.length===1&&s.options.includes(patch.pieces[0].text))
   insist(new Set(patch.pieces.map(p=>p.id)).size===patch.pieces.length)
   mine.pieces=patch.pieces.map(p=>({...p,time:Date.now()}))
  }else{
   // Once sealed, a statement can only be withdrawn, never rewritten.
   insist(mine.pieces.length===patch.pieces.length)
   for(const [i,p] of patch.pieces.entries()){
    const before=mine.pieces[i]
    insist(p.id===before.id&&p.text===before.text&&(!p.shared||before.shared))
    before.shared=p.shared
   }
  }
 }
 if(patch.confirmed){insist(mine.pieces.length);mine.confirmed=true}
 if(patch.joined){insist(read);mine.joined=true}
 for(const k of ['supplement','reason','root']){
  const p=patch[k]
  if(!p)continue
  insist(k==='supplement'?read&&s.author!==me:wasReady&&(k==='root')===read)
  if(!p.shared){
   insist(mine[k]?.id===p.id)
   mine[k].shared=false
  }else mine[k]={...p,time:Date.now()}
 }
 for(const k of ['answerDraft','extraDraft','rootDraft','reasonDraft','promiseDraft'])if(k in patch)mine[k]=patch[k]
 if(patch.done){insist(wasReady);mine.done=true}
 if(patch.save!==undefined){insist(wasReady&&mine.done);mine.save=patch.save}
 if(patch.item){
  insist(wasReady&&s.turns.a.done&&s.turns.b.done)
  insist(patch.item===(me===s.author?'桥灯':'茶盏'))
  mine.item=patch.item
 }
 if(c.promise!==undefined){
  const proposal=c.promise,old=s.promise
  insist(read&&wasReady&&matches(c.previous,old),'这份约定有变化，请重新读一遍。')
  if(!proposal){insist(old&&(old.author===me||old.accepted));delete s.promise}
  else if(!old){insist(proposal.author===me&&!proposal.accepted);s.promise=proposal}
  else{
   insist(old.author!==me&&!old.accepted&&proposal.accepted&&proposal.author===old.author&&proposal.text===old.text)
   old.accepted=true
  }
 }
}
// Caller persists only after all validation passes. No room/author is ever chosen by a client.
export function apply(room,raw,me,signedBy){
 const c=actions.parse(raw),them=other(me)
 const find=items=>items.find(item=>item.id===c.id)
 if(c.op==='duet'){
  room.duets=writeDuet(room.duets||[],me,c.id,c.event)
 }else if(c.op==='new'){
  insist(!find(room.stories)&&room.stories.length<1000)
  const daily=c.kind==='daily'
  insist(!daily||c.options&&new Set(c.options).size===3)
  const story={id:c.id,kind:c.kind,title:c.title,time:Date.now(),author:me,
   ...(daily?{options:c.options}:{}),...(c.demo?{demo:true}:{}),turns:{a:{pieces:[]},b:{pieces:[]}}}
  revise(story,{fields:{pieces:c.pieces,confirmed:true}},me)
  room.stories.unshift(story)
 }else if(c.op==='change')revise(find(room.stories),c,me)
 else if(c.op==='excerpt'){
  room.excerpts??=[]
  insist(!find(room.excerpts)&&room.excerpts.length<500,'请先整理已分享的片段。')
  // Copy just the approved sentence. Neither a page identifier nor the book travels with it.
  room.excerpts.unshift({id:c.id,from:me,sent:Date.now(),text:c.text})
 }else if(c.op==='withdrawExcerpt'){
  insist(find(room.excerpts||[])?.from===me,'只能撤回自己分享的片段。')
  room.excerpts=room.excerpts.filter(item=>item.id!==c.id)
 }
 else if(c.op==='letter'){
  insist(!find(room.mail)&&room.mail.length<1500)
  insist(c.card||c.note.trim())
  if(c.reply)insist(room.mail.some(m=>m.id===c.reply&&m.from===them&&m.opened),'对方已收回原信，可以写一封新信。')
  room.mail.unshift({from:me,signedBy,id:c.id,sent:Date.now(),note:c.note.trim(),card:c.card,reply:c.reply})
 }else if(c.op==='open'){
  const m=find(room.mail);insist(m?.from===them,'这封信已经收回。');m.openedAt??=Date.now();m.opened=true
 }else if(c.op==='recall'){
  insist(find(room.mail)?.from===me)
  room.mail=room.mail.filter(m=>m.id!==c.id)
 }else if(c.op==='page'){
  insist(c.image||c.caption.trim())
  let page=find(room.album)
  if(!page){
   insist(c.create&&room.album.length<100,'这页已撤回，或相册已满。')
   page={author:me,id:c.id,date:c.date,title:c.title,entries:{}}
   room.album.unshift(page)
  }else{
   insist(!c.create)
   if(page.author===me){page.title=c.title;page.date=c.date}
  }
  page.entries[me]={image:c.image,caption:c.caption.trim(),updated:Date.now()}
 }else if(c.op==='remove'){
  const page=find(room.album);insist(page?.entries[me])
  delete page.entries[me]
  if(!page.entries[them])room.album=room.album.filter(p=>p!==page)
  else if(page.author===me){page.author=them;page.title='那一天'}
 }else{
  const event=c.event
  if(event.story)insist(room.stories.some(s=>s.id===event.story&&!s.closed))
  if(event.action==='start')insist(room.visits.length<1000)
  try{room.visits=changeVisits(room.visits,me,event)}catch{insist(false)}
 }
 return room
}
export function project(room,me){
 const them=other(me)
 const stories=room.stories.map(s=>{
  const t=s.turns[them]
  const view={pieces:[],confirmed:t.confirmed,done:t.done,save:t.save,item:t.item}
  if(!s.closed){
   if(t.supplement?.shared)view.supplement=t.supplement
   if(s.revealed){
    view.pieces=t.pieces.filter(p=>p.shared)
    for(const key of ['reason','root'])if(t[key]?.shared)view[key]=t[key]
   }
  }
  return {...s,title:(s.titleHidden||s.closed)&&s.author===them?'':s.title,turns:{[me]:s.turns[me],[them]:view}}
 })
 const mail=room.mail.map(m=>m.from===them&&!m.opened?{id:m.id,from:them,sent:m.sent,note:'',reply:m.reply}:m)
 const duets=(room.duets||[]).map(row=>visibleDuet(row,me))
 return {stories,mail,album:room.album,visits:visibleVisits(room.visits,me),excerpts:room.excerpts||[],duets}
}
