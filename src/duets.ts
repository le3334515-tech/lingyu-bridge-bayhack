import {useCallback,useMemo} from 'react'
import {uid,type Role} from './shared.ts'
import {live,sendDuet,signalDuet,useLive,type Member} from './connected.ts'
import {nextDuet,visibleDuet,writeDuet,type Action,type Duet,type DuetEvent,type StoredDuet} from '../api/duets.ts'
export type {Action,Answer,Duet,Slot} from '../api/duets.ts'

const key='lingyu.duets.v1'
let local:StoredDuet[]=[]
function loadLocal(){
 try{
  const rows=JSON.parse(localStorage.getItem(key)||'[]')
  if(Array.isArray(rows))local=rows.filter(r=>r&&typeof r.id==='string'&&['a','b'].includes(r.author)
   &&['daily','read'].includes(r.kind)&&Array.isArray(r.cards)&&r.cards.length===(r.kind==='daily'?1:4)
   &&r.cards.every((s:StoredDuet['cards'][number])=>s?.answers&&s.unread))
 }catch{}
}
loadLocal()
window.addEventListener('storage',e=>{
 if(e.key===key||e.key===null){loadLocal();signalDuet()}
})

const accountKey=(member:Member|null)=>member?member.uid+':'+(member.room||''):''
function apply(role:Role,owner:string,id:string,action:DuetEvent){
 const {member,duets}=live()
 if(owner!==accountKey(member)||member&&member.role!==role)return false
 if(member&&!member.room){location.hash='connect';return false}
 try{
  const before=member?duets.find(r=>r.id===id):undefined
  const saved=member?undefined:local.find(r=>r.id===id)
  const source=before??saved
  if(action.type==='seen'&&!(before?.cards[action.index]?.unread||saved?.cards[action.index]?.unread[role]))return true
  if(action.type==='place'&&source?.table?.[source.author===role?'lantern':'cup'])return true
  const event=action.type==='accept'||action.type==='removeLight'
   ?{...action,text:action.text??source?.light?.text}:action
  if(!member){
   local=writeDuet(local,role,id,event)
   try{localStorage.setItem(key,JSON.stringify(local))}
   catch{signalDuet('本机空间不足，这次对话会保留到刷新前。');return true}
   signalDuet()
   return true
  }
  const next=nextDuet(before,role,id,event)
  // Coalesced drafts keep both fields. Sharing sends the exact approved copy,
  // even if another device has since changed the stored draft.
  let update=event
  if(event.type==='draft'||event.type==='share'){
   const mine=next.cards[event.index].mine!
   update={...event,text:mine.text,label:mine.label||''}
  }
  // Wait for the other side's actual record before showing a joint keepsake.
  if(event.type==='accept')next.light=before?.light
  return sendDuet(id,update,before?duets.map(r=>r.id===id?next:r):[next,...duets])
 }catch(error){
  signalDuet(error instanceof Error?error.message:'这次对话已更新，请重新打开。')
  return false
 }
}

export function useDuets(role:Role){
 const {member,duets}=useLive()
 const owner=accountKey(member)
 const cache=local
 const rounds=useMemo(()=>owner?duets:cache.map(row=>visibleDuet(row,role)),[owner,duets,cache,role])
 const create=useCallback((kind:Duet['kind'],title:string)=>{
  const id=uid()
  return apply(role,owner,id,{type:'create',kind,title})?id:''
 },[role,owner])
 const act=useCallback((id:string,action:Action)=>{apply(role,owner,id,action)},[role,owner])
 return {rounds,create,act}
}
