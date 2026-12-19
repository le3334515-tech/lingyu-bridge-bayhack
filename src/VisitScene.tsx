import {useEffect,useRef} from 'react'
import {actorInk,person,type Pose} from './figures'
import {ease,oval,path,line,at,group} from './ink'
import type {Place} from './visits'
import './visit-scene.css'

type View=Place|'letter'|'album'|'daily'|'lights'
function scene(view:View,progress:number,lit:boolean){
 const t=Math.min(1,progress)
 const together=['jade','meet','game','daily','album'].includes(view)
 const paper=view==='letter'
 const decorate=view==='jade'
 const settled=ease((t-.58)/.42)
 const arrive=ease(t/.78)
 const beat=Math.sin(5*Math.PI*arrive)*Math.sin(Math.PI*arrive)
 const boat=view==='boat',hearth=view==='hearth',lights=view==='lights'
 const endX=paper?168:boat?300:hearth?173:lights?254:decorate?273:lit?292:251
 const x=endX-(1-arrive)*(boat?29:paper?63:98)
 const y=boat?130:211
 const heroine:Pose={x,y,t,scale:paper?.53:boat?.23:.45,girl:true,pace:beat,bend:paper?.44:hearth?.54*settled:.05,
  reach:.15+.8*settled,wind:.24+beat*.3,bow:.64*settled,mode:decorate||lights?'light':'listen',release:settled,
  hold:lights?[129,-229]:paper?[124+64*settled,-114]:hearth?[165,-82]:undefined}
 const male:Pose={...heroine,x:700-x,y:y-2,scale:.47,girl:false,pace:-beat,bend:0,mode:decorate?'light':'walk',hold:decorate?[147,-245]:undefined,wind:-beat*.22}
 let out=oval(x,y,boat?27:54,4,'#532a1b',.2)+person(heroine)
 if(lights){
  const gold='#f7b85b'
  out+=group(at(x+60,y-106,1,beat*9),
   oval(0,38,66,64,'#ffc563',.12)+oval(0,38,39,39,'#ffc563',.18)+
   line('M-9 18Q-7 -14 0 0Q7 -14 9 18',gold,2)+oval(0,38,22,24,'#aa2e18')+
   oval(0,38,16,24,'#ed6d1e')+oval(0,38,10,24,'#ffaf2e')+oval(0,38,5,23,'#ffe779')+
   line('M-12 15H12M-12 61H12',gold,4)+line('M0 62V82M-2 68L-4 82M2 68L4 82','#ae3821',2))
 }
 if(boat)out+=line('M279 132Q327 139 355 123M258 154h99M288 163h41','#fdf2c9',2,.61)
 if(hearth&&lit)out+=group(at(270,130),line('M-5 18Q-14 2 -7 -6T-9 -26M6 18Q12 5 6 -6T8 -24','#ffeed6',3,.75*settled))
 if(together)out+=oval(male.x,male.y,45,4,'#532a1b',.2)+person(male)
 if(decorate){
  const hand=x+83+settled*(lit?24:0)
  out+='<g transform="translate('+hand+' '+(92-8*settled)+')" opacity="'+settled+'">'+
   (lit?oval(0,2,13,13,'#d5eace',1,'stroke="#728779" stroke-width="2"')+oval(0,2,5,5,'#908259')+line('M0 14V36M-2 19L-4 36M2 19L4 36','#ae3620',2):
   path('M0 -12Q-22 -3 -12 9Q-6 15 0 11Q6 15 12 9Q22 -3 0 -12Z','#ed8163','stroke="#a34636" stroke-width="1.3"')+
   path('M-1 8Q-15 11 -20 1Q-6 1 -1 8M0 10Q3 1 21 -1Q15 10 0 10','#788857'))+'</g>'
 }
 if(paper){
  const brush=276+settled*35
  const fold=lit?ease((t-.61)/.39):0
  out+=group(at(0,0),path('M161 155H407L461 207H190Z','#f9e9cc','stroke="#a6744a" stroke-width="2"')+
   line('M198 171H'+brush+'M205 182H'+(brush-28)+'M215 193H'+(brush-52),'#7b543f',2,settled*.7)+
   line('M'+brush+' 169l-64 -56','#422316',5,settled),1-fold)
  if(fold)out+=group(at(332,175,.75+.25*fold,6-6*fold),
   path('M-79 -30H79V30H-79Z','#f9e8bc','stroke="#a8784c" stroke-width="2"')+
   line('M-79 -30L0 7L79 -30M-79 30L-21 -4M79 30L21 -4','#af885e',2)+
   oval(0,6,11,11,'#ae3622')+oval(0,6,7,7,'none',1,'stroke="#efb761" stroke-width="1.4"'),fold)
 }
 return out
}

// Animate only the new picture. The surrounding panel remains interactive throughout.
export function VisitScene({view,lit=false,petals=false}:{view:View;lit?:boolean;petals?:boolean}){
 const ref=useRef<SVGGElement>(null)
 useEffect(()=>{
  const node=ref.current
  if(!node)return
  const key='lingyu.arrived.'+view+(lit?'.lit':'')
  let still=document.documentElement.dataset.motion==='quiet'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  try{still=still||sessionStorage.getItem(key)==='1';sessionStorage.setItem(key,'1')}catch{}
  if(still){node.innerHTML=scene(view,1,lit);return}
  let frame=0,start=performance.now(),last=-100
  const paint=(time:number)=>{
   const elapsed=time-start
   if(elapsed>=1250||elapsed-last>45){
    node.innerHTML=scene(view,elapsed/1250,lit)
    last=elapsed
   }
   if(elapsed<1250)frame=requestAnimationFrame(paint)
  }
  paint(start)
  return ()=>cancelAnimationFrame(frame)
 },[view,lit])
 return <div className={'visiting visiting-'+view+(lit?' visiting-lit':'')} aria-hidden="true">
  <svg viewBox="0 0 700 220">
   <defs dangerouslySetInnerHTML={{__html:actorInk}}/>
   <g ref={ref}/>
  </svg>
  {petals&&<span className="visit-blossoms">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i%2?37:49)+(i*13%12)+'%',animationDelay:i*.046+'s'}}/>)}</span>}
 </div>
}

