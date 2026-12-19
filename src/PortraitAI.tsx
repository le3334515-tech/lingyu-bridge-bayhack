import {useLayoutEffect,useRef,useState} from 'react'
import {ChevronDown,Sparkles} from 'lucide-react'
import {useLive} from './connected'
import type {HistoryItem,Lens} from './portrait'
import {consultPortrait} from './portraitRequest'

type Props={rows:HistoryItem[];lens:Lens}
type Result=Awaited<ReturnType<typeof consultPortrait>>
const date=(time:number)=>new Date(time).toLocaleDateString('zh-CN')

// Mount one request per distinct preview. A changed selection, account or lens
// invalidates consent immediately, even when an earlier reply arrives late.
function Confirm({passages,lens}:{passages:string[];lens:Lens}){
 const [consent,allow]=useState(false)
 const [waiting,busy]=useState(false)
 const [result,show]=useState<Result>()
 const [error,report]=useState('')
 const active=useRef<AbortController|null>(null)
 useLayoutEffect(()=>()=>active.current?.abort(),[])
 const feedback=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  if(waiting||error||result)feedback.current?.scrollIntoView?.({block:'center',inline:'nearest',behavior:'instant'})
 },[waiting,error,result])
 const issue=passages.some(text=>!text)?'每条记录至少保留一行。':
  passages.length&&!passages.some(text=>text.length>=2)?'请至少保留两个字，再开始分析。':
  passages.some(text=>text.length>1200)?'每条最多 1200 字，请去掉几行。':
  new Set(passages).size!==passages.length?'请选择内容不同的记录。':''
 const valid=passages.length>=1&&passages.length<=4&&!issue
 function cancel(){
  active.current?.abort()
  active.current=null
  busy(false)
 }
 async function ask(retry=false){
  if(!valid||!(consent||retry&&error)||active.current)return
  const ctrl=new AbortController()
  active.current=ctrl
  allow(false);busy(true);report('');show(undefined)
  try{
   const answer=await consultPortrait(lens,passages,ctrl.signal,retry)
   if(!ctrl.signal.aborted)show(answer)
  }catch(e){
   if(!ctrl.signal.aborted)report(e instanceof Error&&e.message||'暂时无法分析，仍可查看本机线索。')
  }finally{
   if(active.current===ctrl){active.current=null;busy(false)}
  }
 }
 return <>
  {issue&&<small role="alert">{issue}</small>}
  <div ref={feedback} className="hp-ai-feedback">
  <div className="hp-ai-actions">
   <label className="hp-ai-consent">
    <input type="checkbox" checked={consent} disabled={!valid||waiting} onChange={e=>{
     show(undefined);report('');allow(e.currentTarget.checked)
    }}/>
    <span>仅同意本次将勾选的原话和「{lens}」视角发送至阿里云百炼 DeepSeek</span>
   </label>
   {waiting?<div role="status">正在分析，最多等 10 秒… <button type="button" className="sy-link hp-ai-cancel" onClick={cancel}>取消</button></div>:
    <button type="button" className="btn small primary hp-ai-submit" onClick={()=>ask()} disabled={!valid||!consent}>开始分析</button>}
  </div>
  {error&&<div className="hp-ai-error">
   <small role="alert">{error}</small>
   <button type="button" className="btn small primary hp-ai-retry" onClick={()=>ask(true)}>同意再次发送并重试</button>
  </div>}
  {result&&<div className="hp-ai-result" role="status">
   <header><strong>DeepSeek · {lens}</strong><small>仅供回看，不自动保存</small>
    <button type="button" className="sy-link hp-ai-clear" onClick={()=>show(undefined)}>清除结果</button></header>
   <div className="hp-ai-focus">{result.focus}</div>
   <blockquote>原句「{result.anchor}」{result.secondAnchor&&<> 与「{result.secondAnchor}」</>}</blockquote>
   <p>{result.thought}</p>
   <p>{result.question}</p>
  </div>}
  </div>
 </>
}

function PickRecords({rows,lens}:Props){
 const [picked,choose]=useState<number[]>([])
 const [omitted,omit]=useState<string[]>([])
 const selected=rows.flatMap((row,index)=>{
  if(!picked.includes(index))return []
  const lines=row.parts.flatMap(p=>p.text.split(/\r\n?|\n/)).map(s=>s.trim()).filter(Boolean)
   .map((text,i)=>({text,key:index+'.'+i}))
  const passage=lines.filter(line=>!omitted.includes(line.key)).map(line=>line.text).join('\n')
  return [{row,lines,passage}]
 })
 return <div className="hp-ai-form">
  <header><strong>选 1 至 4 条自己的记录</strong><small>已选 {picked.length} 条</small></header>
  <div className="hp-ai-list">
   {rows.map((row,i)=><label key={row.key} className="hp-ai-record">
    <input type="checkbox" checked={picked.includes(i)} disabled={picked.length>=4&&!picked.includes(i)}
     onChange={e=>choose(e.currentTarget.checked?[...picked,i]:picked.filter(k=>k!==i))}/>
    <span><small>{row.source} · {date(row.time)}</small><span>{row.parts[0].text}</span></span>
   </label>)}
  </div>
  {selected.length>0&&<div className="hp-ai-preview">
   <strong>核对要发送的原话</strong>
   <small>取消勾选即可去掉一行。请去掉姓名、联系方式等私密内容。</small>
   {selected.map(({row,lines,passage})=><div key={row.key} className="hp-ai-page">
    <header><small>{row.source} · {date(row.time)}</small><small>{passage.length} / 1200 字</small></header>
    {lines.map(({key,text})=><label key={key} className="hp-ai-line">
     <input type="checkbox" checked={!omitted.includes(key)}
      onChange={e=>omit(e.currentTarget.checked?omitted.filter(k=>k!==key):[...omitted,key])}/>
     <span>{text}</span>
    </label>)}
   </div>)}
  </div>}
  <Confirm key={JSON.stringify([lens,picked,omitted])} lens={lens} passages={selected.map(s=>s.passage)}/>
 </div>
}

export function PortraitAI({rows,lens}:Props){
 const {member}=useLive()
 const [open,expand]=useState(false)
 return <div className="hp-ai">
  <button type="button" className="hp-ai-toggle" aria-expanded={open} onClick={()=>expand(!open)}>
   <Sparkles size={16} aria-hidden/>AI 深读<ChevronDown size={16} aria-hidden/>
  </button>
  <small>{{心理学:'看看感受背后的需要',社会学:'看看谁在开口、协商和决定',MBTI:'对照同一情境下的两种做法',荣格八维:'从原句看注意力如何转向下一步'}[lens]}</small>
  {open&&<PickRecords key={JSON.stringify([member?.uid,rows.map(r=>[r.key,r.time,r.parts])])} rows={rows} lens={lens}/>}
 </div>
}
