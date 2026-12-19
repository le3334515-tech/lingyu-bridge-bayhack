import {useState} from 'react'
import {Check,PenLine} from 'lucide-react'

/** Keep a quoted sentence intact, including punctuation inside the quotes. */
export function clauses(text:string){
 const ends:Record<string,string>={'「':'」','『':'』','“':'”','‘':'’','（':'）','(' :')','《':'》','"':'"'}
 const stack:string[]=[],words:string[]=[]
 let current=''
 for(const c of text){
  if(stack.at(-1)===c)stack.pop()
  else if(ends[c])stack.push(ends[c])
  current+=c
  if(c==='\n'||(!stack.length&&/[。？！；，,;!?]/.test(c))){
   if(current.trim()&&!/^[。？！；，,;!?]+$/.test(current.trim()))words.push(current.trim())
   else if(words.length)words[words.length-1]+=current.trim()
   current=''
  }
 }
 if(current.trim())words.push(current.trim())
 return words.length?words:[text]
}
export function joinParts(parts:string[],list:number[]){
 return parts.filter((_,i)=>list.includes(i)).join('').replace(/[，；,;]$/,'。')
}

/** This edits a copy for the other person. The private note is never changed. */
export function Excerpt({text,value,onChange,label,limit=1200}:{text:string;value:string;onChange:(s:string)=>void;label:string;limit?:number}){
 const [open,show]=useState(false)
 const [indices,choose]=useState<number[]|null>(null)
 const parts=clauses(text)
 const untouched=value===text
 const marked=indices??(untouched?parts.map((_,i)=>i):[])
 return <div className="excerpt">
  <button type="button" className="ex-toggle" aria-expanded={open} onClick={()=>show(!open)}>
   <PenLine size={14}/>{open?'收起编辑':untouched?'只给对方看一部分':'修改分享片段'}
  </button>
  {open&&<div className="ex-parts">
   {parts.length>1&&<><small>点句子保留或去掉</small>
    <div>{parts.map((part,i)=><button key={i} type="button" aria-pressed={marked.includes(i)} onClick={()=>{
     const next=marked.includes(i)?marked.filter(j=>j!==i):[...marked,i]
     choose(next);onChange(joinParts(parts,next))
    }}>{marked.includes(i)&&<Check size={14}/>}{part}</button>)}</div></>}
   <label>分享副本 · 原稿不变
    <textarea aria-label={'分享副本 · '+label} rows={2} maxLength={limit} className="field" value={value} onChange={e=>{choose([]);onChange(e.target.value)}}/>
   </label>
   {!untouched&&<button type="button" className="ex-toggle" onClick={()=>{choose(null);onChange(text)}}>还原这段原话</button>}
  </div>}
 </div>
}

