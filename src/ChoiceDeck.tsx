import {useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {X} from 'lucide-react'
import {media} from './media'
import {feedback} from './sound'
import './choices.css'

export type Choice={id:string;title:string;text:string;art?:string}
const motifs:Record<string,string>={walk:'guide-daily',tea:'guide-visits',music:'guide-memory',flower:'guide-profile',moon:'guide-memory',home:'guide-solo',water:'lake-sm',gift:'visits',letter:'guide-sharing',light:'guide-lights'}
function painting(choice:Choice,i:number){
 const art=choice.art||['walk','tea','music','letter','light'][i%5]
 return <span className={'choice-art'+(art==='gift'?' choice-gift':'')} style={{backgroundImage:'url("'+media('./art/'+(motifs[art]||art)+'.webp')+'")'}} aria-hidden="true">{art==='music'&&<svg viewBox="0 0 120 70"><g transform="translate(3 4) rotate(-12 60 49)"><path fill="#55271b" d="M6 50Q22 43 105 46L111 56Q55 60 9 57Z"/><path fill="#301411" d="M5 54L109 53L108 58L9 59Z"/>{[49,51,53].map(y=><path key={y} d={'M12 '+y+'l93 -1'} stroke="#ebc38a" strokeWidth=".6"/>)}</g></svg>}</span>
}
type Props={options:Choice[];value:string;onSelect:(id:string)=>void;label?:string}
export function ChoiceDeck({options,value,onSelect,label}:Props){
 const [active,open]=useState<Choice|null>(null)
 const source=useRef<HTMLButtonElement|null>(null),dialog=useRef<HTMLDialogElement>(null),sheet=useRef<HTMLDivElement>(null)
 const closing=useRef(false)
 function motion(reverse=false){
  const el=sheet.current
  if(!source.current||!el||!el.animate||document.documentElement.dataset.motion==='quiet'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
  const from=source.current.getBoundingClientRect(),to=el.getBoundingClientRect()
  const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2
  const keys=[
   {transform:'translate('+x+'px,'+y+'px) perspective(1200px) scale('+from.width/Math.max(1,to.width)+','+from.height/Math.max(1,to.height)+') rotateY(85deg)',opacity:.45},
   {transform:'translate(0,0) perspective(1200px) scale(1) rotateY(0deg)',opacity:1}
  ]
  return el.animate(reverse?keys.reverse():keys,{duration:reverse?185:245,easing:'cubic-bezier(.25,.74,.24,1)'})
 }
 function close(choose=false){
  if(closing.current||!active)return
  closing.current=true
  const finish=()=>{dialog.current?.close?.();open(null);source.current?.focus({preventScroll:true});if(choose){onSelect(active.id);feedback('touch')}}
  const animation=motion(true)
  if(animation)animation.finished.then(finish,()=>{});else finish()
 }
 useLayoutEffect(()=>{
  if(!active)return
  closing.current=false
  const d=dialog.current!
  if(d.showModal)d.showModal();else d.setAttribute('open','')
  const a=motion()
  return ()=>{a?.cancel();d.close?.()}
 },[active])
 return <section className="choice-deck" aria-label={label||'选牌'} style={{'--cards':Math.max(1,Math.min(3,options.length))} as React.CSSProperties}>
  {options.map((c,i)=><button type="button" key={c.id} className="choice-face" aria-pressed={value===c.id} aria-label={c.title} aria-haspopup="dialog" onClick={e=>{source.current=e.currentTarget;feedback('paper');open(c)}}>
    {painting(c,i)}<strong>{c.title}</strong>{c.id===value&&<i aria-label="已选">选</i>}
  </button>)}
  {active&&createPortal(<dialog ref={dialog} className="choice-overlay" aria-label={active.title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(!(e.target as Element).closest('button,input,textarea,select,a'))close()}}>
   <div className="choice-sheet" ref={sheet}>
    {painting(active,options.findIndex(v=>v.id===active.id))}
    <button className="choice-dismiss" type="button" aria-label="收回" onClick={()=>close()}><X size={20}/></button>
    <h2>{active.title}</h2><p>{active.text}</p>
    <button type="button" className="btn primary" onClick={()=>close(true)}>选这张</button>
    <small>轻点空白处收回</small>
   </div>
  </dialog>,document.body)}
 </section>
}

