import {useLayoutEffect,useRef} from 'react'
import {X} from 'lucide-react'
import {media} from './media'
import {feedback} from './sound'
import './turn-cards.css'

// Each half is drawn about the same centre line. No mask IDs are shared across cards.
export function PeachBack(){
 return <span className="tc-back" aria-hidden="true">
  <svg viewBox="-64 -96 128 192" fill="none" stroke="currentColor">
   <path d="M0 -85V-67m0 134v18M-3 -73l3 -6 3 6 -3 6Z M-3 73l3 -6 3 6 -3 6Z" strokeWidth=".8"/>
   <circle r="53" strokeWidth=".7" opacity=".65"/><circle r="49.5" strokeWidth="1.2"/>
   {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'}>
    <g className="tc-half">
     <path d="M0 -36C7 -46 21 -31 15 -17C30 -29 46 -13 36 -6C43 5 29 10 20 10C34 20 28 36 18 33C13 43 1 29 0 18" fill="#be482a" strokeWidth="1.45"/>
     <path d="M0 -30C6 -38 16 -28 8 -10Q5 -6 2 -5M9 -7C21 -21 37 -16 30 -8Q36 2 11 3M8 7C24 12 26 28 17 26Q8 31 5 9" fill="#e9985b" strokeWidth=".9"/>
     <path d="M0 4Q1 -10 7 -20M0 3Q9 -6 21 -7M1 0Q5 13 14 18" strokeWidth="1.3"/>
     <path d="M1 47Q26 44 36 25Q42 12 44 3M28 33Q25 42 17 41Q21 34 28 33M41 -19Q25 -26 22 -37Q29 -36 32 -29" strokeWidth=".8"/>
     {[[7,-20],[21,-7],[14,18],[37,24]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.8" fill="currentColor" stroke="none"/>)}
    </g>
   </g>)}
   <circle r="5" fill="#fce2a3"/><circle r="2.4" fill="#9a301e"/>
  </svg>
 </span>
}

type Saying={text:string;label?:string}
type PairProps={mine:Saying;peer:Saying;me:string;them:string;role?:'a'|'b';animate?:boolean;onClose:()=>void}

export function TwinCards({mine,peer,me,them,role='a',animate=true,onClose}:PairProps){
 const pair=[[mine,me,role],[peer,them,role==='a'?'b':'a']] as const
 return <div className={'tc-twins'+(animate?' tc-play':'')} onClick={onClose}
   onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
  <button type="button" className="tc-pair" title="轻点收回">
   {pair.map(([line,name,who])=><span className="tc-turn" key={who}>
    <PeachBack/>
    <span className="tc-front tc-person">
     <img alt="" src={media('./art/'+who+'.webp')} width="140" height="140"/>
     <span className="tc-words">
      <strong>{name}</strong>
      {line.label&&<span className="tc-title">{line.label}</span>}
      <span className="tc-saying">{line.text}</span>
     </span>
    </span>
   </span>)}
  </button>
  <svg className="tc-water" viewBox="0 0 720 68" fill="none" strokeWidth="1.4" aria-hidden="true">
   {[200,520].map((cx,i)=><g key={cx} stroke={i?'#ac543c':'#ab6c28'}>
    <ellipse cx={cx} cy="30" rx="192" ry="26" opacity=".44"/>
    <ellipse cx={cx} cy="30" rx="161" ry="20" opacity=".7"/>
    <ellipse cx={cx} cy="30" rx="86" ry="10" opacity=".4"/>
   </g>)}
   <path d="M345 27Q350 14 364 24Q354 38 345 27M365 38Q375 30 383 38Q374 46 365 38" fill="#b63121"/>
  </svg>
 </div>
}

export const dailyOptions:{label:string;text:string}[]=[
 {label:'沿河走走',text:'我想牵着你的手，沿河慢慢走到日落。'},
 {label:'小店喝茶',text:'我想找个安静的地方，跟你聊聊最近的事。'},
 {label:'窝着听歌',text:'我想和你窝在一起，轮流放最近喜欢的歌。'}
]
function Illustration({index}:{index:number}){
 const image=['guide-daily','guide-visits','table'][index]
 return <span className={'tc-ink tc-ink-'+index} aria-hidden="true">
  <img src={media('./art/'+image+'.webp')} alt=""/>
  {index===2&&<svg viewBox="0 0 180 56" fill="none">
   <g transform="rotate(-8 90 30)">
    <path d="M12 21Q62 14 118 17L125 19H166V34H126L120 36Q61 40 12 39Z" fill="#43211b" stroke="#db9859"/>
    <path d="M12 34L166 30V34L14 40Z" fill="#291917"/>
    <path d="M20 21L20 34M157 21V30" stroke="#b97436" strokeWidth="3"/>
    {[0,1,2,3,4,5,6].map(i=><path key={i} d={'M19 '+(22+1.8*i)+'L158 '+(21+1.4*i)} stroke="#f7d18d" strokeWidth=".62"/>)}
    <path d="M149 34Q159 39 162 47M149 34Q149 47 156 51" stroke="#a42b18" strokeWidth="3"/>
   </g>
  </svg>}
 </span>
}

type DailyProps={preview:number|null;onPreview:(n:number|null)=>void;onConfirm:()=>void;real?:boolean}
export function DailyCards({preview,onPreview,onConfirm,real=false}:DailyProps){
 const card=preview===null?null:dailyOptions[preview]
 const source=useRef<HTMLButtonElement|null>(null),sheet=useRef<HTMLDivElement>(null)
 const closing=useRef(false)
 function turn(reverse=false){
  const target=sheet.current
  if(!target?.animate||!source.current||document.documentElement.dataset.motion==='quiet'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
  const a=source.current.getBoundingClientRect(),b=target.getBoundingClientRect()
  const x=a.left+a.width/2-b.left-b.width/2,y=a.top+a.height/2-b.top-b.height/2
  const start='translate('+x+'px,'+y+'px) rotate('+((preview??1)-1)*6+'deg) scale('+source.current.offsetWidth/Math.max(b.width,1)+','+source.current.offsetHeight/Math.max(b.height,1)+') rotateY(180deg)'
  const frames=[{transform:start},{transform:'translate(0,0) rotate(0deg) scale(1,1) rotateY(0deg)'}]
  return target.animate(reverse?frames.reverse():frames,{duration:reverse?180:250,easing:'cubic-bezier(.25,.66,.3,1)'})
 }
 useLayoutEffect(()=>{
  closing.current=false
  if(!card){source.current?.focus({preventScroll:true});return}
  const animation=turn()
  sheet.current?.querySelector('button')?.focus({preventScroll:true})
  return ()=>animation?.cancel()
 },[card])
 function close(){
  if(closing.current)return
  closing.current=true
  const animation=turn(true)
  if(animation)animation.onfinish=()=>onPreview(null)
  else onPreview(null)
 }
 return <section className="tc-daily" onKeyDown={e=>{if(card&&e.key==='Escape'){e.stopPropagation();close()}}}>
  <h2><span>难得一起空出半天，</span><span>你想怎么过？</span></h2>
  <div className="tc-stage">
   <div className="tc-fan" aria-hidden={!!card}>
    {dailyOptions.map(({label},i)=><button type="button" className="tc-front tc-option" key={label}
      tabIndex={card?-1:0} onClick={e=>{source.current=e.currentTarget;feedback('paper');onPreview(i)}}>
     <Illustration index={i}/><span>{label}</span>
    </button>)}
   </div>
   {card&&preview!==null&&<div className="tc-reader" onClick={e=>{if(!(e.target as HTMLElement).closest('button'))close()}}>
    <div ref={sheet} className="tc-turn">
     <PeachBack/>
     <div className="tc-front tc-preview">
      <Illustration index={preview}/>
      <button type="button" className="tc-dismiss" onClick={close} aria-label="收回"><X size={21}/></button>
      <h3>{card.label}</h3><p>{card.text}</p>
      <button type="button" className="tc-confirm" onClick={()=>{if(!closing.current)onConfirm()}}>{real?'确认分享':'一起翻开'}</button>
     </div>
    </div>
   </div>}
  </div>
 </section>
}
