import {useEffect,useState} from 'react'
import {live,publicVisit,useLive} from './connected'
import type {Role} from './shared'

export type DuoRecord={id:string;time:number;event:string;root:string;light:string}
const changed='lingyu:duo-history'
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9_-]{6,64}$/.test(id)
function record(value:unknown):DuoRecord|undefined{
 if(!value||typeof value!=='object')return
 const {id,time,event,root,light}=value as DuoRecord
 if(!validId(id)||!Number.isSafeInteger(time)||time<=0||time>8640000000000000)return
 if(![event,root,light].every(s=>typeof s==='string'&&s.trim()&&s.length<=500))return
 // Never serialize the round response, the other person's cards, or credentials.
 return {id,time,event,root,light}
}
function read(prefix:string){
 const records:DuoRecord[]=[]
 try{
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i)
   if(!key?.startsWith(prefix))continue
   try{
    const item=record(JSON.parse(localStorage.getItem(key)||'null'))
    if(item&&key===prefix+item.id)records.push(item)
   }catch{/* Ignore just the unreadable entry. */}
  }
 }catch{/* The browser may disable persistent storage. */}
 return records.sort((a,b)=>b.time-a.time)
}
function scope(role:Role){
 const account=!publicVisit&&live().member?.uid
 return 'lingyu.duo-history.v1.'+(account?'user.'+account:'local.'+role)+'.'
}
export function useDuoHistory(role:Role){
 useLive()
 const prefix=scope(role)
 const [snapshot,set]=useState(()=>({prefix,records:read(prefix)}))
 useEffect(()=>{
  const refresh=()=>set({prefix,records:read(prefix)})
  const sync=(e:StorageEvent)=>{if(!e.key||e.key.startsWith(prefix))refresh()}
  window.addEventListener('storage',sync)
  window.addEventListener(changed,refresh)
  refresh()
  return ()=>{
   window.removeEventListener('storage',sync)
   window.removeEventListener(changed,refresh)
  }
 },[prefix])
 // Each round has its own key. Saving one can never rewrite a deleted round
 // from an older snapshot still open in a second tab.
 function update(id:string,item?:DuoRecord){
  if(!validId(id)||scope(role)!==prefix)return false
  try{
   const key=prefix+id
   if(item){
    const existing=localStorage.getItem(key)
    if(existing===null)localStorage.setItem(key,JSON.stringify(item))
    else if(record(JSON.parse(existing))?.id!==id)return false
   }else localStorage.removeItem(key)
   window.dispatchEvent(new Event(changed))
   return true
  }catch{return false}
 }
 return {
  records:snapshot.prefix===prefix?snapshot.records:[],
  save:(value:DuoRecord)=>{const item=record(value);return !!item&&update(item.id,item)},
  remove:(id:string)=>update(id)
 }
}
