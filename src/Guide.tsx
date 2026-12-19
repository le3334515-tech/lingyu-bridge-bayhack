import {useEffect,useRef,useState} from 'react'
import {Check,Feather,Sparkles,X} from 'lucide-react'
import {api,useLive} from './connected'
import {observed,rounds,type Entry,type Book,type Pattern} from './self-book'
import {uid} from './shared'

export type Reading={anchor:string;options:string[];question:string;templateQuestion:boolean;engine:string}
export function useGuide<T>(){
 const {service,member}=useLive()
 const ready=service?.model.available&&(!service.external||member)
 const [waiting,set]=useState(false)
 const [issue,problem]=useState('')
 const [result,save]=useState<T>()
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 function cancel(){
  controller.current?.abort();controller.current=null;set(false);problem('');save(undefined)
 }
 async function ask(input:unknown){
  cancel()
  const token=new AbortController()
  controller.current=token;set(true)
  try{
   const result=await api<T>('guide',input,token.signal)
   if(token.signal.aborted)return
   save(result);return result
  }catch(e){if(!token.signal.aborted)problem((e as Error).message)}
  finally{if(!token.signal.aborted)set(false)}
 }
 return {ask,cancel,ready,waiting,issue,result}
}
export function Think({name,guide,run}:{name:string;guide:ReturnType<typeof useGuide<unknown>>;run:()=>void}){
 if(!guide.ready)return null
 return <div className="think">
  {guide.waiting?<div role="status"><span className="moving-ink">在读你选的文字，初次加载会慢一点</span>
   <button className="sy-link" onClick={guide.cancel}><X size={15}/>取消</button></div>:
   <button type="button" className="sy-link" onClick={run}><Sparkles size={16}/>{guide.result?'再换一种读法':name}</button>}
  {guide.issue&&<small role="alert">{guide.issue}</small>}
 </div>
}
export function Polisher({entry,use}:{entry:Entry;use:(text:string,ai:boolean)=>void}){
 const guide=useGuide<{text:string;source:'model'|'original';appended?:boolean}>()
 const [checks,select]=useState<string[]>(['fact','view','ask'])
 const [open,set]=useState(false)
 const options=[['fact','发生的事',entry.fact],['view','我的理解',entry.view],['ask','想问的话',entry.ask],
   ...entry.answers.map((a,i)=>['answer'+i,rounds[i],a])].filter(([, ,v])=>!!v.trim())
 if(!guide.ready)return null
 const send=()=>guide.ask({kind:'write',fact:entry.fact,view:checks.includes('view')?entry.view:'',
   ask:checks.includes('ask')?entry.ask:'',selected:entry.answers.filter((v,i)=>v&&checks.includes('answer'+i))})
 return <div className={'words '+(open?'expanded':'')}>
  <button type="button" className="sy-link" aria-expanded={open} onClick={()=>{set(!open);guide.cancel()}}><Feather size={16}/>{open?'收起润色':'用本地 AI 润色'}</button>
  {open&&<>
   <small>只把下面勾选的文字交给园子主机上的模型。改好后由你决定是否采用。</small>
   {options.map(([key,label,text])=><label className="sy-check" key={key}>
    <input type="checkbox" checked={checks.includes(key)} disabled={key==='fact'} onChange={e=>{guide.cancel();select(e.target.checked?[...checks,key]:checks.filter(k=>k!==key))}}/>
    <span><small>{label}</small>{text}</span></label>)}
   <Think name="试写一句" guide={guide} run={send}/>
   {guide.result&&<div className="suggestion"><small>{guide.result.source==='original'?'这次按原话整理，保留你的表述':guide.result.appended?'AI 草稿 · 末尾补入开场问句':'AI 草稿 · 请核对事实与语气'}</small><p>{guide.result.text}</p>
    <button className="btn small" onClick={()=>{use(guide.result!.text,guide.result!.source==='model');guide.cancel();set(false)}}><Check size={15}/>用这句，继续改</button></div>}
  </>}
 </div>
}
const source=(x:Entry)=>({fact:x.fact,context:x.context,action:x.answers.filter(Boolean).join('，').slice(0,270),after:x.after})
export function portraitRequest(p:Pick<Pattern,'support'|'exceptions'>){
 return {kind:'portrait',sources:p.support.slice(0,4).map(source),exceptions:p.exceptions.slice(0,2).map(source)}
}
export function Discover({book,add}:{book:Book;add:(pattern:Pattern)=>void}){
 const choices=book.pages.filter(e=>observed(e)&&!e.demo)
 const guide=useGuide<{text:string}>()
 const [open,show]=useState(false)
 const [modes,mark]=useState<Record<string,number>>({})
 const support=choices.filter(c=>modes[c.id]===1),exceptions=choices.filter(c=>modes[c.id]===2)
 const distinct=new Set(support.map(e=>e.fact.trim()+e.context.trim()))
 const valid=support.length>=2&&distinct.size===support.length&&support.length<=4&&exceptions.length<=2
 if(!guide.ready||choices.length<2)return null
 return <div className={'words '+(open?'expanded':'')}>
  <button className="sy-link" aria-expanded={open} onClick={()=>{guide.cancel();show(!open)}}><Sparkles size={15}/>{open?'收起对照':'挑几页，让 AI 一起读'}</button>
  {open&&<>
   <small>挑 2 到 4 件情境相似、反应相近的小事。也可以再选 1 到 2 件做法不同的事。仅使用所选页的事实、场合、已确认回答和后续。</small>
   {choices.map(c=><div key={c.id} className="source-pick"><strong>{c.fact}</strong><small>{c.context}　{c.answers.find(Boolean)}</small>
    <div>{['不引用','相似','例外'].map((s,i)=><button key={s} aria-pressed={(modes[c.id]||0)===i} onClick={()=>{guide.cancel();mark({...modes,[c.id]:i})}}>{s}</button>)}</div></div>)}
   {valid?<Think name="对照所选记录" guide={guide} run={()=>guide.ask(portraitRequest({support,exceptions}))}/>:<small>已选 {support.length} 条相似记录和 {exceptions.length} 条例外，请检查数量与重复内容。</small>}
   {guide.result&&<div className="suggestion"><small>AI 归纳 · 尚未确认</small><p>{guide.result.text}</p>
    <button className="btn small" onClick={()=>{
     const key='picked:'+uid()
     const sources=[...support,...exceptions].map(s=>s.id+'.'+s.time).sort().join('|')
     add({key,text:guide.result!.text,byAI:true,status:'pending',title:'我在相似情境中的取舍',sources,support,exceptions,chosen:[support.map(c=>c.id),exceptions.map(c=>c.id)]})
     mark({});show(false);guide.cancel()
    }}>放入待确认画像</button></div>}
  </>}
 </div>
}
