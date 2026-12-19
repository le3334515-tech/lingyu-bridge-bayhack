import {useId,useRef,useState,type AnimationEvent} from 'react'
import {feedback,type SceneCue} from './sound'
import {RotateCcw} from 'lucide-react'
import {media} from './media'

// Draw in the same 418 × 941 coordinates as each panel of the original painting.
// Keeping the plate and the moving marks in one viewBox preserves their alignment.
function Rings({x,y,r,delay=0,cue}:{x:number;y:number;r:number;delay?:number;cue:'stone'|'near'|'far'}){
 const stone=cue==='stone'
 return <g transform={`translate(${x} ${y}) scale(${r/100} ${r/100})`}>
  {[0,1,2].map(i=><g key={i} className="leaf-ripple" data-cue={i===0?cue:undefined} style={{animationDelay:(delay+i*.37)+'s'}} fill="none" strokeLinecap="round">
   <path d={stone?'M-96 -3 C-127 9 -43 24 18 20 Q90 18 100 2':'M-96 -3 C-127 9 -43 24 18 20 Q90 18 100 2 C112 -10 49 -19 5 -19 Q-63 -20 -90 -7'} stroke={stone?'#fff5d3':'#b8542c'} strokeWidth="2.3"/>
   <path d="M-71 11 Q-16 26 60 16 M78 12 Q95 9 97 5" stroke="#fff3c8" strokeWidth="2.9"/>
   <path d="M-74 15 Q-18 27 45 21" stroke="#895328" strokeWidth="1.2"/>
  </g>)}
 </g>
}

function Stone(){
 return <>
  <g className="leaf-drop">
   <path d="M126 491 Q126 484 135 481 C147 477 156 488 149 495 Q144 502 130 498 Q125 496 126 491Z" fill="#68402b" stroke="#ffe2a7" strokeWidth="1.6"/>
   <path d="M129 491 Q136 480 145 484 Q139 484 135 490Z" fill="#d8a469"/>
   <path d="M132 488 L137 485" stroke="#ffedc0" strokeWidth="2" strokeLinecap="round"/>
  </g>
  <Rings x={139} y={493} r={155} delay={.78} cue="stone"/>
  {[-58,-31,14,39,67].map((dx,i)=><g key={dx} transform="translate(140 490)">
   <g className="leaf-spray" style={{animationDelay:(.79+i*.014)+'s'}}>
    <g transform={`translate(${dx} ${-45-(i%3)*26})`}>
     <circle r={3+i%3} fill="#fcf0c4" stroke="#a77e52" strokeWidth="1.2"/>
     <circle cx="-1" cy="-1.6" r="1.6" fill="#fff"/>
    </g>
   </g>
  </g>)}
 </>
}

function Tide({glow}:{glow:string}){
 return <>
  <Rings x={131} y={482} r={150} delay={.31} cue="near"/>
  <Rings x={293} y={531} r={138} delay={.43} cue="far"/>
  <ellipse className="leaf-meeting" data-cue="meet" cx="207" cy="507" rx="68" ry="17" fill={`url(#${glow})`}/>
 </>
}

function Roots(){
 return <g fill="none" strokeLinecap="round">
  {[
   'M408 155 C391 206 340 213 310 264 C298 286 302 311 277 327 Q246 338 236 371 C219 406 176 392 166 441 C160 479 135 465 109 494 Q83 504 35 526',
   'M309 268 C296 310 309 317 325 343 Q347 374 333 399 C319 433 343 452 305 472 C266 502 239 490 210 508 Q198 519 166 522',
   'M168 435 Q159 469 176 488 Q190 515 157 540 Q144 551 109 554 Q70 558 62 588',
   'M241 357 Q209 391 177 399 C139 408 136 405 116 428 Q98 440 74 439 L15 446',
   'M322 342 C357 333 353 375 388 385 Q405 390 417 386'
  ].map((d,i)=><g key={i} style={{animationDelay:[.36,.87,1.52,1.17,1.29][i]+'s'}}>
   <path className="leaf-root" data-cue={i===0?'root':undefined} d={d} pathLength="1" stroke="#ffdf8b" strokeWidth={i===0?4:2.5}/>
   <path className="leaf-tip" d={d} pathLength="1" stroke="#fffbe0" strokeWidth={i===0?5:3}/>
  </g>)}
 </g>
}

function Light({glow}:{glow:string}){
 return <>
  <circle className="leaf-flame" cx="227" cy="281" r="141" fill={`url(#${glow})`}/>
  {Array.from({length:13},(_,i)=>{
   const x=226+Math.sin(i*7)*15,y=518+i*12,w=12+i*2.4
   return <path key={i} className="leaf-shimmer" data-cue={i===0?'lit':undefined} d={`M${x-w} ${y} q${w*.7} ${i%2?3:-3} ${w*2} 0`}
    stroke="#fff0ad" strokeWidth={1.8+i%3} fill="none" strokeLinecap="round" style={{animationDelay:(.7+i*.084)+'s'}}/>
  })}
 </>
}

const motifs={
 落子:{column:0,effect:'stone',Paint:Stone},
 听潮:{column:1,effect:'tide',Paint:Tide},
 寻根:{column:2,effect:'root',Paint:Roots},
 结灯:{column:3,effect:'lantern',Paint:Light}
}
type Chapter=keyof typeof motifs
export function LeafPainting({name,preview=false}:{name:Chapter;preview?:boolean}){
 const glow=useId().replace(/[^a-zA-Z0-9_-]/g,'')+'-light'
 const [play,repeat]=useState(0)
 const heard=useRef(new Set<SceneCue>())
 // Follow the actual brush mark. Delayed animations disappear with their card.
 function sound(e:AnimationEvent<SVGGElement>){
  const node=e.target as SVGElement
  const cue=node.dataset.cue as SceneCue|undefined
  if(!cue||heard.current.has(cue))return
  heard.current.add(cue)
  if(node.isConnected&&!node.closest('.closing,.typing'))feedback(cue)
 }
 const {column,effect,Paint}=motifs[name]
 return <>
 <svg className="leaf-plate" data-motif={effect} viewBox={preview?'0 0 418 941':'0 0 418 782'}
   preserveAspectRatio={preview?'none':'xMidYMid slice'} aria-hidden="true" focusable="false">
  <defs><radialGradient id={glow}>
   <stop stopColor="#fffcd4"/><stop offset=".4" stopColor="#ffdc75" stopOpacity=".68"/><stop offset="1" stopColor="#ff9c30" stopOpacity="0"/>
  </radialGradient></defs>
  <image href={media('./art/emblems.webp')} x={-418*column} width="1672" height="941"/>
  <g key={play} className="leaf-accents" onAnimationStart={preview?undefined:sound}>
   <Paint glow={glow}/>
   {[0,1,2,3].map(i=><g key={i} transform={`translate(${[90,268,47,347][i]} ${[95,118,254,228][i]})`}>
    <g className={'leaf-blossom blossom-'+i} style={{animationDelay:[.23,.65,1.24,1.58][i]+'s'}}>
     <path d="M-13 1 Q-8 -9 2 -6 Q7 -10 14 -4 Q10 5 2 6 Q-4 7 -13 1" fill={i%2?'#ee8c71':'#d45842'}/>
     <path d="M-13 1 Q-4 -1 12 -3 Q6 4 -2 4Z" fill="#ffd1a3" opacity=".84"/>
    </g>
   </g>)}
  </g>
 </svg>
 {!preview&&<button type="button" className="leaf-replay" aria-label={'重播'+name+'动画'} title={'重播'+name+'动画'} onClick={()=>{heard.current.clear();repeat(n=>n+1)}}><RotateCcw size={17}/></button>}
 </>
}
