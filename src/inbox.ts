import {useEffect,useState,useSyncExternalStore} from 'react'
import type {BookExcerpt,ReadingStatus} from './connected'
import {publicCall,type Seat} from './publicRoom'
import {names,other,type Page,type Role} from './shared'
import {places,type Place} from './visits'

// Outside the shared garden the server returns flags, identifiers and shared nicknames.
// The same rules run over full, recipient-projected objects on the inbox page.
type Flags={confirmed?:boolean;save?:boolean;item?:unknown;done?:boolean}
export type Source={
 reading?:ReadingStatus;excerpts?:BookExcerpt[];names?:Record<Role,string>
 mail:{id:string;from:Role;sent:number;opened?:boolean;openedAt?:number;reply?:unknown;demo?:boolean;note?:string}[]
 album:{id:string;demo?:boolean;title?:string;entries:Partial<Record<Role,{updated:number}>>}[]
 visits:{id:string;from:Role;kind:Place;time:number;response?:boolean|string;finished?:boolean;opened?:boolean;note?:string}[]
 stories:{id:string;kind:'read'|'daily';time:number;author:Role;title?:string;titleHidden?:boolean;closed?:boolean;demo?:boolean
  turns:Record<Role,Flags>;revealed?:unknown;promise?:{author:Role;accepted:boolean}}[]
}
export type Notice={key:string;title:string;hint:string;page:Page;id?:string;when:number;incoming:boolean}
export function notices(source:Source,role:Role){
 const peer=other(role),who=(source.names??names)[peer]||'对方'
 const list:Notice[]=[]
 // Keys are deliberately independent of message text and editable nicknames.
 function add(kind:string,page:Page,id:string,when:number,title:string,hint:string,incoming=true){
  list.push({key:kind+':'+id,page,id:page==='duo'||page==='profile'?undefined:id,when,title,hint,incoming})
 }
 for(const m of source.mail){
  if(m.demo)continue
  if(m.from===peer){
   add('letter','letters',m.id,m.sent,who+'寄来一封'+(m.reply?'回信':'信笺'),m.opened?m.note||'已拆阅':'尚未拆阅，点开信封查看',!m.opened)
  }else if(m.opened)add('receipt','letters',m.id,m.openedAt||m.sent,who+'已拆阅你的信笺','查看寄出的信')
  else add('sent','letters',m.id,m.sent,'信笺已寄给'+who,'等对方拆阅',false)
 }
 for(const v of source.visits){
  const place=places.find(p=>p.id===v.kind)
  if(!place)continue
  if(v.from===peer){
   if(v.kind==='boat'&&v.finished)add('back','visits',v.id,v.time,who+'回来了','可以继续上次的交流')
   else{
    const seen=v.opened||v.response||v.finished
    const summary=v.kind==='jade'&&!v.opened?'有一份心意等你拆开':
     (v.kind==='game'||v.kind==='hearth')&&!v.response?place.tag:v.note||place.tag
    add('visit','visits',v.id,v.time,who+'邀你'+place.title,summary,!seen)
   }
  }else if(v.response){
   const line=v.kind==='game'?'两张心意牌已翻开':typeof v.response==='string'?v.response:'查看回应'
   add('response','visits',v.id,v.time,place.title+'有了回应',line)
  }else if(!v.finished)add('waiting','visits',v.id,v.time,'已邀请'+who+place.title,'等待回应',false)
 }
 for(const p of source.album){
  const entry=p.entries[peer]
  if(entry&&!p.demo)add('album-'+entry.updated,'album',p.id,entry.updated,who+'给相册添了一笔',p.title||'查看同游拾景')
 }
 for(const e of source.excerpts||[])if(e.from===peer)add('excerpt','profile',e.id,e.sent,who+'分享了一段自卷','查看对方分享的片段')
 for(const s of source.stories){
  if(s.closed||s.demo)continue
  const me=s.turns[role],them=s.turns[peer],light=!!me.save&&!!them.save
  const title=s.titleHidden&&s.author===peer?'对方撤回了事件文字':s.title||'查看详情'
  const row=(key:string,line:string,incoming=true,page:Page=s.kind)=>add(key,page,s.id,s.time,line,title,incoming)
  if(!me.confirmed&&s.author===peer)row('invite',who+(s.kind==='daily'?'想和你答同一道题':'邀你共读'))
  else if(!them.confirmed)row('await','已送到'+who+'一侧',false)
  else if(!s.revealed)row('answered','两份回答都到了',s.author===role)
  else if(!me.done&&!light)row('continue','继续上次的交流',false)
  if(them.save&&!me.save)row('collect',who+'想和你留一盏灯')
  if(light)row('lights','两个人收藏的桥灯',false,'lights')
  if(them.item)row('item',me.item?'灯下小桌亮起来了':who+'在小桌上添了一件物品',true,light?'lights':s.kind)
  if(s.promise?.author===peer)row('promise',s.promise.accepted?'你们的小约定':'有一份小约定等你读',!s.promise.accepted)
  if(s.promise?.author===role&&s.promise.accepted)row('accepted',who+'同意了小约定')
 }
 const r=source.reading
 if(r&&r.phase!=='waiting'){
  const chapter=({event:'落子',tide:'听潮',root:'寻根',light:'结灯'} as Record<string,string>)[r.phase]
  const done=r.phase==='done',waiting=r.peerSubmitted&&!r.submitted&&!done
  add('reading-'+r.phase,'duo',r.round,0,done?'结灯 · 留给彼此的话':'共读 · '+chapter,
   done?'重读双方留言，或继续游园':waiting?who+'已完成，等你回来':'回到桃花共读',waiting)
 }
 return list
}

// Poll only while a paired tab is showing an ordinary page outside the garden.
// This does not refresh the room lifetime or advertise a presence in either scene.
export function useRoomInbox(seat?:Seat){
 const [data,set]=useState<{room:string;role:Role;source:Source}>()
 const room=seat?.room,token=seat?.token,role=seat?.role
 useEffect(()=>{
  if(!room||!token||!role){set(undefined);return}
  const ctrl=new AbortController()
  let timer=0,busy=false
  async function poll(){
   if(!room||!role||ctrl.signal.aborted||busy||document.hidden)return
   window.clearTimeout(timer)
   busy=true
   let delay=3800
   try{
    const source=await publicCall<Source>({room,token,action:'inbox'},ctrl.signal)
    if(!ctrl.signal.aborted)set({room,role,source})
   }catch(e){
    if(ctrl.signal.aborted)return
    if([401,403,404,410].includes((e as {status:number}).status)){set(undefined);return}
    delay=9500
   }finally{busy=false}
   if(!ctrl.signal.aborted)timer=window.setTimeout(poll,delay)
  }
  document.addEventListener('visibilitychange',poll)
  window.addEventListener('online',poll)
  window.addEventListener('pageshow',poll)
  void poll()
  return ()=>{
   ctrl.abort();window.clearTimeout(timer)
   document.removeEventListener('visibilitychange',poll)
   window.removeEventListener('online',poll)
   window.removeEventListener('pageshow',poll)
  }
 },[room,token,role])
 return data&&data.room===room&&data.role===role?data.source:undefined
}

// Read receipts for the notification itself are local. They never open mail,
// accept an invitation or send a game move. No message bodies are copied.
const memory=new Map<string,string>()
const change='lingyu:inbox'
function listen(fn:()=>void){
 window.addEventListener(change,fn);window.addEventListener('storage',fn)
 return ()=>{window.removeEventListener(change,fn);window.removeEventListener('storage',fn)}
}
export function useReadMarks(scope:string,temporary:boolean){
 const key='lingyu.inbox.v1.'+scope
 function snapshot(){
  if(memory.has(key))return memory.get(key)!
  try{return (temporary?sessionStorage:localStorage).getItem(key)||'[]'}catch{return '[]'}
 }
 function decode(raw:string):string[]{
  try{const a=JSON.parse(raw);if(Array.isArray(a))return a.filter(v=>typeof v==='string')}catch{}
  return []
 }
 const seen=new Set(decode(useSyncExternalStore(listen,snapshot)))
 function mark(keys:string[]){
  const values=new Set(decode(snapshot())),before=values.size
  keys.forEach(k=>values.add(k))
  if(values.size===before)return
  const next=JSON.stringify([...values])
  try{(temporary?sessionStorage:localStorage).setItem(key,next);memory.delete(key)}catch{memory.set(key,next)}
  window.dispatchEvent(new Event(change))
 }
 return {seen,mark}
}
