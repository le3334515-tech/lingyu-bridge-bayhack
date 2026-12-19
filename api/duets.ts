import type {Role} from '../src/shared.ts'

export type Answer={
 text:string;label?:string;shared?:boolean;private?:boolean
 original?:string;originalLabel?:string;originalPrivate?:boolean
}
export type Slot={mine?:Answer;peer?:Answer;peerReady?:boolean;unread?:boolean}
export type Duet={
 id:string;kind:'daily'|'read';title:string;author:Role;cards:Slot[]
 light?:{text:string;author:Role;accepted:boolean};table?:{lantern:boolean;cup:boolean};time:number
}
export type Action=
 |{type:'draft'|'share'|'private'|'withdraw'|'seen';index:number;text?:string;label?:string}
 |{type:'propose'|'accept'|'removeLight';text?:string}
 |{type:'place'}
export type DuetEvent=Action|{type:'create';kind:Duet['kind'];title:string}
type StoredSlot={answers:Partial<Record<Role,Answer>>;unread:Partial<Record<Role,boolean>>}
export type StoredDuet=Omit<Duet,'cards'>&{cards:StoredSlot[]}

const other=(r:Role)=>r==='a'?'b':'a'
function check(ok:unknown,message='这张牌已经变化，请再看一眼。'):asserts ok{
 if(!ok)throw Object.assign(new Error(message),{status:409})
}

// Project each card separately. A ready cover never contains a hidden choice or sentence.
export function visibleDuet(record:StoredDuet,me:Role):Duet{
 const cards=record.cards.map(({answers,unread})=>{
  const mine=answers[me],peer=answers[other(me)]
  const slot:Slot={}
  if(mine)slot.mine={...mine}
  if(peer?.shared){
   slot.peerReady=true
   // The owner's private copy must never be included in a partner's response.
   if(mine?.shared)slot.peer={text:peer.text,...(peer.label?{label:peer.label}:{}),shared:true}
  }
  if(unread[me])slot.unread=true
  return slot
 })
 const {id,kind,title,author,time,light,table}=record
 return {id,kind,title,author,time,cards,...(light&&cards[3]?.peer?{light:{...light}}:{}),
  ...(table&&cards[3]?.peer?{table:{...table}}:{})}
}

// The optimistic client can change its own view but cannot invent a peer answer.
export function nextDuet(prev:Duet|undefined,me:Role,id:string,event:DuetEvent,now=Date.now()):Duet{
 if(event.type==='create'){
  const title=event.title.trim()
  check(!prev&&title&&title.length<=600,'请给这次对话留一个简短的题目。')
  return {id,kind:event.kind,title,author:me,time:now,cards:Array.from({length:event.kind==='read'?4:1},()=>({}))}
 }
 check(prev)
 const next={...prev,cards:[...prev.cards]}
 if('index' in event){
  const i=event.index
  check(Number.isInteger(i)&&i>=0&&i<prev.cards.length)
  const slot={...prev.cards[i]},mine=slot.mine
  next.cards[i]=slot
  if(event.type==='seen'){
   delete slot.unread
  }else if(event.type==='withdraw'){
   check(mine?.shared,'只能收回自己已分享的那句话。')
   slot.mine=mine.original===undefined?{text:mine.text,...(mine.label?{label:mine.label}:{}),shared:false}
    :{text:mine.original,...(mine.originalLabel?{label:mine.originalLabel}:{}),shared:false,
      ...(mine.originalPrivate?{private:true}:{})}
   delete slot.peer
   delete slot.unread
   if(i===3)delete next.table
   if(i===3||[mine.text,mine.label].some(s=>s&&next.light?.text.includes(s)))delete next.light
  }else{
   check(!mine?.shared,'请先收回这句话，再重新编辑。')
   check(event.type!=='private'||(prev.kind==='read'&&i===2),'只有寻根能单独私藏。')
   const draft=event.type==='draft'
   // A deliberately shortened share must not silently include another draft field.
   const inherit=event.type!=='share'||(event.text===undefined&&event.label===undefined)
   const raw=event.text??(inherit?mine?.text:undefined)??''
   const text=draft?raw:raw.trim()
   const label=(event.label??(inherit?mine?.label:undefined)??'').trim()
   check(text.length<=1200&&label.length<=120,'请把这句话稍微写短一些。')
   check(draft||text||label,'先写一句话，或选一个答案。')
   slot.mine={text,...(label?{label}:{}),...(event.type==='share'?{shared:true}:event.type==='private'?{private:true}:{})}
   if(event.type==='share'&&prev.kind==='read'&&mine&&(mine.text||mine.label)
     &&(mine.text!==text||mine.label!==slot.mine.label||mine.private)){
    slot.mine.original=mine.text
    if(mine.label)slot.mine.originalLabel=mine.label
    if(mine.private)slot.mine.originalPrivate=true
   }
  }
 }else{
  check(prev.kind==='read'&&prev.cards[3]?.peer,'请等两人都确认最后一张牌。')
  const light=prev.light
  if(event.type==='place'){
   const table=prev.table??{lantern:false,cup:false}
   next.table={...table,[prev.author===me?'lantern':'cup']:true}
  }else if(event.type==='propose'){
   const text=event.text?.trim()
   check(!light&&text&&text.length<=1200,'请核对准备一起留下的约定。')
   next.light={text,author:me,accepted:false}
  }else{
   check(light&&event.text===light.text,'约定已有变化，请重新读一遍。')
   if(event.type==='accept'){
    check(light.author!==me&&!light.accepted,'请由另一人确认这盏灯。')
    next.light={...light,accepted:true}
   }else delete next.light
  }
 }
 return next
}

export function writeDuet(list:StoredDuet[],me:Role,id:string,event:DuetEvent):StoredDuet[]{
 const old=list.find(r=>r.id===id)
 const result=nextDuet(old&&visibleDuet(old,me),me,id,event)
 if(!old){
  check(list.length<1000,'请先整理已有的对话。')
  return [{...result,cards:result.cards.map(()=>({answers:{},unread:{}}))},...list]
 }
 const cards=[...old.cards]
 if('index' in event){
  const i=event.index
  const answers={...cards[i].answers}
  const unread={...cards[i].unread}
  if(event.type==='seen')delete unread[me]
  else{
   answers[me]=result.cards[i].mine
   if(event.type==='share'){
    unread[other(me)]=true
    if(answers[other(me)]?.shared)unread[me]=true
   }
   if(event.type==='withdraw'){delete unread.a;delete unread.b}
  }
  cards[i]={answers,unread}
 }else{
  const last=cards[3]
  cards[3]={...last,unread:{...last.unread,[other(me)]:true}}
 }
 return list.map(row=>row.id===id?{...result,cards}:row)
}
