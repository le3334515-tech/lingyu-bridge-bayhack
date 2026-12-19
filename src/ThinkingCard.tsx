import {useLayoutEffect,useRef,useState} from 'react'
import {Check,Feather,LockKeyhole,Sparkles} from 'lucide-react'
import {useGuide} from './Guide'
import Voice from './Voice'
import './thinking-card.css'

const cards=[
 {label:'发生了什么',hint:'用自己的话，说说刚才发生的事。'},
 {label:'我感到',hint:'那一刻，你心里是什么滋味？'},
 {label:'我希望',hint:'接下来，你想和对方一起做什么？'}
]
const limit=1200
type Props={initial:string;onUse:(text:string)=>void;onBack:()=>void}
type Wording={text:string;source:'model'|'original'}

// Keep the original draft intact. Joining lines adds no guessed feelings or events.
export function ThinkingCard({initial,onUse,onBack}:Props){
 const [parts,setParts]=useState(()=>[initial,'',''])
 const [active,pick]=useState(0)
 const [preview,show]=useState(false)
 const [polished,choose]=useState(false)
 const body=useRef<HTMLElement>(null)
 const guide=useGuide<Wording>()
 const text=parts.map(line=>line.trim()).filter(Boolean).join('\n')
 const extra=text.length-limit
 const candidate=guide.result?.source==='model'?guide.result.text.trim():''
 const safe=candidate&&candidate!==text&&candidate.length<=limit&&
  !/创伤|原生家庭|人格障碍|童年|依恋型|(?:你|他|她|对方)(?:其实|肯定|一定|根本|故意|觉得|就是|认为|可能|应该)/.test(candidate)
 function write(value:string){
  setParts(old=>old.map((line,i)=>i===active?value:line))
 }
 function clear(){
  guide.cancel()
  choose(false)
 }
 function back(){
  clear()
  if(preview)show(false)
  else onBack()
 }
 useLayoutEffect(()=>{
  if(body.current)body.current.scrollTop=0
 },[preview])
 return <section className="thinking-card" aria-label="观心" ref={body} onClick={e=>e.stopPropagation()}>
  <header>
   <h2><Feather size={22}/>观心</h2>
   <small><LockKeyhole size={14}/>只给自己看</small>
  </header>
  {!preview?<div className="thinking-write">
   <p>任选一张，写一句就好。</p>
   <div className="thinking-picks" role="group" aria-label="任选短句">
    {cards.map(({label},i)=><button type="button" key={label} aria-pressed={active===i} onClick={()=>pick(i)}>
     {label}{!!parts[i].trim()&&<Check size={13} aria-label="已写"/>}
    </button>)}
   </div>
   <div className="voice-field" key={active}>
    <textarea className="field" rows={3} aria-label={cards[active].label} value={parts[active]}
      maxLength={limit} placeholder={cards[active].hint} onChange={e=>write(e.target.value)}/>
    <Voice text={parts[active]} write={write} label={cards[active].label} max={limit}/>
   </div>
   {extra>0&&<small role="alert">几句合起来超出了 {extra} 字，删短一点再预览。</small>}
  </div>:<div className="thinking-preview">
   <p>这些话，像你想说的吗？</p>
   <div className="thinking-letter">{polished&&safe?candidate:text}</div>
   {guide.ready&&text.length<=280&&<div className="thinking-guide">
    {guide.waiting?<><span role="status">正在整理这段话…</span>
     <button type="button" onClick={clear}>取消润色</button></>:safe?<><span>{polished?'AI 润色稿，请核对语气和事实。':'正在看你的原话。'}</span>
     <button type="button" onClick={()=>choose(!polished)}>{polished?'换回原话':'看润色稿'}</button></>:<>
     <span>{guide.issue||guide.result?'暂时没有合适的改写，已保留你的原话。':'同意后，园子主机上的本地模型只读取上面这段话。'}</span>
     <button type="button" onClick={async()=>{
      const result=await guide.ask({kind:'write',fact:text,view:'',ask:'',selected:[]})
      if(result?.source==='model')choose(true)
     }}><Sparkles size={15}/>同意用本地 AI 润色</button>
    </>}
   </div>}
   <small>带回后仍是你的草稿，可以继续改。</small>
  </div>}
  <footer>
   <button type="button" className="thinking-back" onClick={back}>{preview?'再改改':'返回'}</button>
   {preview?<button type="button" className="thinking-apply" disabled={guide.waiting} onClick={()=>{
    const draft=polished&&safe?candidate:text
    clear();onUse(draft)
   }}>带回我的牌</button>:<button type="button" className="thinking-apply" onClick={()=>show(true)} disabled={!text||extra>0}>预览</button>}
  </footer>
 </section>
}
