import {useEffect,useState} from 'react'
import {changeExcerpt,useLive,type BookExcerpt} from './connected'
import {names,other,uid,type Role} from './shared'
import {clauses} from './Excerpt'

const key='lingyu.shared.excerpts.v1'
const load=():BookExcerpt[]=>{
 try{
  const next=JSON.parse(localStorage.getItem(key)||'[]')
  if(Array.isArray(next))return next
 }catch{}
 return []
}
export function useBookExcerpts(role:Role){
 const {member,excerpts=[]}=useLive()
 const [saved,update]=useState<BookExcerpt[]>(()=>member?[]:load())
 useEffect(()=>{
  if(member)return
  function read(e:StorageEvent){if(!e.key||e.key===key)update(load())}
  window.addEventListener('storage',read)
  return ()=>window.removeEventListener('storage',read)
 },[member])
 function change(item:BookExcerpt,remove:boolean){
  if(item.from!==role)return false
  if(member)return changeExcerpt(item,remove)
  const current=load()
  const next=remove?current.filter(p=>p.id!==item.id):[item,...current]
  try{localStorage.setItem(key,JSON.stringify(next));update(next);return true}catch{return false}
 }
 return {items:member?excerpts:saved,send:(text:string)=>change({id:uid(),from:role,text,sent:Date.now()},false),
  revoke:(item:BookExcerpt)=>change(item,true)}
}

export function SharedLines({items,role,revoke}:{items:BookExcerpt[];role:Role;revoke:(item:BookExcerpt)=>void}){
 const [target,set]=useState('')
 if(!items.length)return null
 return <section className="sy-stack sy-shared">
  <h3 aria-level={2}>互相分享的片段</h3>
  {items.map(item=><div className="sy-notes" key={item.id}>
   <small>{item.from===role?'我分享给'+names[other(role)]:'来自'+names[item.from]} · {new Date(item.sent).toLocaleDateString('zh-CN')}</small>
   <p>{item.text}</p>
   {item.from===role&&(target===item.id?<div className="actions">
    <button className="sy-link" onClick={()=>{revoke(item);set('')}}>确认撤回这段</button>
    <button className="sy-link" onClick={()=>set('')}>取消</button>
   </div>:<button className="sy-link" onClick={()=>set(item.id)}>撤回这段</button>)}
  </div>)}
 </section>
}

type Source={label:string;text:string}
export function ShareLine({sources,recipient,send}:{sources:Source[];recipient:string;send:(text:string)=>void}){
 const [chosen,pick]=useState(''),[preview,show]=useState(false)
 const parts=sources.flatMap(source=>clauses(source.text).map(text=>({label:source.label,text}))).filter(e=>e.text.trim())
 const selected=parts.find((_,i)=>String(i)===chosen)
 if(preview&&selected)return <div className="sy-stack">
  <h3 aria-level={2}>分享给{recipient}</h3>
  <blockquote className="sy-quote">{selected.text}</blockquote>
  <small>确认后，{recipient}在自卷中只能看到这段原话。可随时单独撤回，已经保存的副本无法收回。</small>
  <div className="actions">
   <button className="btn primary" onClick={()=>send(selected.text)}>确认分享这一段</button>
   <button className="btn" onClick={()=>show(false)}>重新选一句</button>
  </div>
 </div>
 return <div className="sy-stack">
  <h3 aria-level={2}>哪一句，想让{recipient}读到？</h3>
  <small>只选一段。标题、日期和其他文字都留在自己的卷里。</small>
  {parts.map(({text,label},i)=><button key={i} className="sy-check sy-segment" aria-pressed={chosen===String(i)}
    onClick={()=>pick(chosen===String(i)?'':String(i))}>
    <span><small>{label}</small>{text}</span>{chosen===String(i)&&<strong>已选</strong>}
  </button>)}
  <button className="btn primary" disabled={!selected} onClick={()=>show(true)}>预览这一段</button>
 </div>
}
