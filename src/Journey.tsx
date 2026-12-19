import {useEffect,useRef,useState,useLayoutEffect,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,RotateCcw,SkipForward,VolumeX,Volume2,X} from 'lucide-react'
import {approachTime,definitions,motion,times,impact,waterPoint,type Point,finale} from './scene'
import {note,enabled,music,feedback} from './sound'
import {sceneArt} from './media'
import {LeafPainting} from './LeafPainting'
import {ChapterAction} from './ChapterAction'
import {tideCue} from './tide'
import {Print} from './Keepsake'
import type {Props} from './shared'
import './journey.css'
import './leaf.css'

export const chapters=[
 {name:'落子',sub:'发生了什么',title:'周五改约',words:['周五的晚饭，临时改到了周日。']},
 {name:'听潮',sub:'看看两岸',title:'两岸各一句',words:['我回了『都行』，其实挺期待今晚见你。','我也想见你，想把周日整个晚上留给你。']},
 {name:'寻根',sub:'回看自己',title:'只给自己看',words:['我在意的是，时间改了以后，我们是不是还一样期待见面。','以前也有过这样的感觉吗？']},
 {name:'结灯',sub:'留一句话',title:'留给下一次',words:['下次改约时，顺手说一下原因，再一起定个新时间。']}
] as const
export const quiet=()=>document.documentElement.dataset.motion==='quiet'||!!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches
const opening=[.8,.78,.7,.95]
function Words({index}:{index:number}){
 const chapter=chapters[index]
 return <div className={'j-words wad-'+index}>
  {chapter.words.map((line,i)=><p key={i}>{index===1&&<small>{i?'他':'她'}</small>}{index===1?'「'+line+'」':line}</p>)}
 </div>
}
function SoundButton(){
 const [on,toggle]=useState(enabled)
 useEffect(()=>{
  const sync=()=>toggle(enabled())
  window.addEventListener('lingyu:music',sync)
  return ()=>window.removeEventListener('lingyu:music',sync)
 },[])
 return <button className="j-tool" aria-pressed={on} aria-label={on?'关闭乐声':'开启乐声'} onClick={()=>{
  try{music(!on);toggle(enabled())}catch{toggle(false)}
 }}>{on?<Volume2 size={20}/>:<VolumeX size={20}/>}</button>
}
type Phase='walk'|'cards'|'film'
// Keep the opening optional for the rest of this visit. No user data is stored.
let visitedShore=false

function Stage({film,leave,complete,practice}:{film:boolean;leave:()=>void;complete:()=>void;practice?:boolean}){
 const still=quiet()
 const [act,choose]=useState(0)
 const target=useRef<Point>({x:526,y:549})
 const [casting,cast]=useState(false)
 const [aim,aimAt]=useState<Point|null>(null)
 const [paused,pause]=useState(false)
 const [round,replay]=useState(0)
 const [waiting,hold]=useState(false)
 const [visible,reveal]=useState(false)
 const svg=useRef<SVGSVGElement>(null)
 const state=useRef({clock:0,position:-approachTime,pause:false,waiting:false,ready:false,done:false})
 const aiming=useRef(false)
 function halt(value:boolean){
  state.current.pause=value;pause(value)
  if(value){aiming.current=false;aimAt(null)}
 }
 function sight(x:number,y:number){
  const box=svg.current?.getBoundingClientRect()
  if(!box?.width||!box.height)return target.current
  return waterPoint(1672*(x-box.left)/box.width,941*(y-box.top)/box.height)
 }
 function aimHere(x:number,y:number){
  const box=svg.current?.getBoundingClientRect()
  if(!box?.width||!box.height)return
  const p=sight(x,y)
  aimAt({x:box.left+box.width*p.x/1672,y:box.top+box.height*p.y/941})
 }
 function release(touch?:{clientX:number;clientY:number;detail:number}){
  if(!state.current.waiting||paused)return
  aiming.current=false
  if(touch?.detail)target.current=sight(touch.clientX,touch.clientY)
  aimAt(null)
  state.current.waiting=false;cast(true)
  state.current.position=.001
  hold(false)
 }
 function move(i:number){choose(i);replay(v=>v+1)}
 const done=useRef(complete);done.current=complete
 useLayoutEffect(()=>{
  const canvas=svg.current!
  // Leave the silk, goldwork and paint definitions in place between frames.
  canvas.innerHTML=definitions+'<g data-ink-frame=""></g>'
  const layer=canvas.lastElementChild!
  const s:typeof state.current=state.current={position:still?times[act]:act===0?-approachTime:0,clock:0,pause:false,waiting:false,done:false,ready:false}
  const draw=()=>{
   const k=s.position-impact(target.current)
   if(!film&&canvas.parentElement&&s.position<=0){
    const u=Math.min(1,Math.max(0,(s.position+2.85)/1.8))
    canvas.parentElement.style.setProperty('--arrival',String(u*u*(3-2*u)))
   }
   if(!film&&k>0&&canvas.parentElement){
    const parent=canvas.parentElement
    const u=Math.min(1,Math.max(0,(k-.21)/.88))
    parent.style.transformOrigin=(target.current.x/16.72)+'% '+(target.current.y/9.41)+'%'
    parent.style.transform='scale('+(1+u**3*2.65)+')'
    parent.style.opacity=String(1-Math.max(0,(u-.7)/.3))
   }
   layer.innerHTML=motion(act,s.position,s.clock,target.current,!film)
  }
  pause(false);reveal(still);hold(false)
  let token=0,last=0,painted=0,waitingTime=0
  let spoke=still
  draw()
  if(still)return
  const tick=(stamp:number)=>{
   if(s.done)return
   token=requestAnimationFrame(tick)
   const dt=last?Math.min(.06,(stamp-last)/1000):0
   last=stamp
   if(s.pause||document.hidden||!s.ready)return
   const previous=s.position
   s.clock+=dt
   if(!s.waiting)s.position+=dt*(film?(act===3&&s.position<.79?.5:1):s.position<0?2.08:s.position>impact(target.current)?1.85:1)
   // Pause the automatic cast while a hand (or keyboard focus) is choosing the landing point.
   else if(!aiming.current){
    waitingTime+=dt
    if(waitingTime>=.48)release()
   }
   // Use scene time for sound so pausing in midair or leaving early is silent.
   const crossed=(t:number)=>previous<t&&s.position>=t
   if(act===0){
    if(!film&&crossed(0)){s.position=0;s.waiting=true;hold(true)}
    if(crossed(-3.23)||crossed(-2.27))feedback('step')
    if(crossed(impact(target.current))){
     painted=stamp;draw();feedback('stone',target.current.x/836-1)
    }
   }else if(act===1){
    if(crossed(tideCue))feedback('tide')
   }else if(act===2&&crossed(.31)){feedback('paper');feedback('root')}
   else if(act===3&&crossed(1.09))feedback('lit')
   if(!spoke&&s.position>=opening[act]){spoke=true;reveal(true)}
   if(!film&&s.position>=impact(target.current)+1.105){s.done=true;done.current();return}
   if(film&&s.position>[4.6,6.3,6.1,5.1][act]){
    s.done=true
    if(act<3)choose(act+1)
    else done.current()
    return
   }
   if(stamp-painted>=(s.waiting||s.position>times[act]?65:14)){painted=stamp;draw()}
  }
  token=requestAnimationFrame(tick)
  const photo=new Image()
  photo.onload=()=>{
   s.ready=true
   // The next screen always shows the four leaves. Let the bridge paint first.
   if(!s.done&&!film&&!(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData){
    const leaves=new Image()
    leaves.fetchPriority='low'
    leaves.src=sceneArt('emblems')
   }
  }
  photo.onerror=()=>{s.ready=true}
  photo.src=sceneArt('lake')
  if(photo.complete)s.ready=true
  const unblock=setTimeout(()=>{s.ready=true},950)
  return ()=>{s.done=true;cancelAnimationFrame(token);clearTimeout(unblock)}
 },[round,act,film,still])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();complete()}
   if(e.code==='Space'&&e.target===document.body){e.preventDefault();if(waiting)release();else halt(!paused)}
   if(film&&e.key==='ArrowRight'){if(act===3)complete();else move(act+1)}
   if(film&&e.key==='ArrowLeft')move(Math.max(0,act-1))
  }
  document.addEventListener('keydown',key)
  return ()=>document.removeEventListener('keydown',key)
 })
 return <main className={'journey rolling '+(film?'is-film':'')+(paused?' paused':'')} aria-label="桃花共读 · 动态长卷">
  <div className={'painting-wrap shot-'+act} key={act}>
   <div className="j-screen"><svg ref={svg} viewBox="0 0 1672 941" role="img" aria-label={['两人走到桥边，女子蹲下，指间捏着一粒小石子','两道水纹在桥下相遇','女子打开掌中窄笺，浅水映出细根','两人在桥心悬灯，暖光落在水面'][act]}/></div>
  </div>
  <div className="j-tools">
   <button className={'j-tool'+(practice?' hb-leave':'')} onClick={leave} aria-label={practice?'退出练习':'返回'}><ChevronLeft/>{practice&&'退出练习'}</button>
   <div><SoundButton/>{!still&&<button className="j-tool" aria-label={paused?'继续':'暂停'} onClick={()=>halt(!paused)}>{paused?<Play size={18}/>:<Pause size={18}/>}</button>}
    <button className="j-tool skip" onClick={complete}>看牌<SkipForward size={16}/></button>
   </div>
  </div>
  {film?<div className={'film-deck '+(visible?'is-readable':'')}>
    <div className="j-captions" key={act}><b>{chapters[act].name}</b><Words index={act}/></div>
    <div className="j-track">{chapters.map((c,i)=><button key={c.name} aria-pressed={i===act} onClick={()=>move(i)}>{c.name}</button>)}
    <button aria-label="回到牌组" onClick={complete}><ChevronRight size={18}/></button></div>
  </div>:<>
   {waiting&&!paused&&<button type="button" className="drop-action" onClick={release}
     onFocus={()=>{aiming.current=true}} onBlur={()=>{aiming.current=false}}
     onPointerDown={e=>{if(e.isPrimary&&e.button===0){aiming.current=true;e.currentTarget.setPointerCapture?.(e.pointerId);aimHere(e.clientX,e.clientY)}}}
     onPointerMove={e=>{if(e.isPrimary&&e.currentTarget.hasPointerCapture?.(e.pointerId))aimHere(e.clientX,e.clientY)}}
     onPointerUp={e=>{if(e.isPrimary&&e.button===0)release({clientX:e.clientX,clientY:e.clientY,detail:1})}}
     onPointerCancel={()=>{aiming.current=false;aimAt(null)}}
    ><span>{aim?'松手，落下石子':'石子将落，轻点可换落点'}</span>
    {aim&&<i className="aim-ring" aria-hidden="true" style={{left:aim.x,top:aim.y}}/>}
   </button>}
   {!waiting&&!paused&&!casting&&<div className="walk-hint" aria-live="polite">{visible?'':state.current.position<0?'走到桥边，听听彼此的心意':''}</div>}
   {paused&&<button type="button" className="j-resume" onClick={()=>halt(false)}><Play size={20}/>继续入画</button>}
  </>}
 </main>
}

type PropsBoard={practice?:{aim:number;hint:string};allowFilm?:boolean;tapDismiss?:boolean;leave:()=>void;startFilm?:boolean;select?:(n:number)=>void;index?:number;intro?:boolean;invitation?:string;children?:ReactNode;slot?:ReactNode;tools?:ReactNode}
export function Board({practice,allowFilm=false,tapDismiss=false,leave,startFilm=false,select,index=0,intro=true,invitation,children,slot,tools}:PropsBoard){
 const demo=!select
 const [phase,stage]=useState<Phase>(startFilm?'film':visitedShore||quiet()||!intro?'cards':'walk')
 const [open,display]=useState(false)
 const [active,pick]=useState(index)
 const [closing,hide]=useState(false)
 const panel=useRef<HTMLDivElement>(null),cells=useRef<(HTMLButtonElement|null)[]>([])
 const anim=useRef<Animation|undefined>(undefined)
 const cover=useRef<Animation|undefined>(undefined)
 const restore=useRef<number|null>(null)
 const current=select?index:active
 // A chapter plays once per visit. Reopening a draft goes straight to the original leaf.
 const [seen,remember]=useState<number[]>([])
 const entering=open&&!quiet()&&!seen.includes(current)
 const director=useRef<number|null>(null)
 const card=chapters[current]
 const aim=practice?.aim??index
 const guidance=practice?'点这里':'从这里继续'
 function choose(i:number){
  if(closing||entering)return
  if(!open&&location.protocol!=='file:')history.pushState({lyqLeaf:true},'',location.href)
  director.current=open?null:i
  select?.(i);pick(i);display(true)
  if(quiet())note(i)
  else if(!open)feedback('paper')
 }
 function transform(){
  const start=cells.current[current]?.getBoundingClientRect()
  const end=panel.current?.getBoundingClientRect()
  if(!start||!end||!end.width||!end.height)return ''
  return 'translate('+(start.left-end.left+(start.width-end.width)/2)+'px,'+(start.top-end.top+(start.height-end.height)/2)+'px) scale('+(start.width/end.width)+','+(start.height/end.height)+')'
 }
 const enterOptions:KeyframeAnimationOptions={duration:260,easing:'cubic-bezier(.2,.78,.22,1)'}
 const exitOptions:KeyframeAnimationOptions={duration:230,easing:'cubic-bezier(.42,0,.62,1)',fill:'forwards'}
 function unfold(reverse:boolean){
  const el=panel.current,art=el?.querySelector<HTMLElement>('.j-front')
  if(!el||!art?.animate)return
  const fraction=art.offsetWidth/el.clientWidth
  if(fraction>=.95||!fraction)return
  // Compensate for the growing writing area so the illustration fills the leaf at lift-off.
  const frames=Array.from({length:13},(_,i)=>({transform:'scaleX('+(1/(fraction+(1-fraction)*i/12))+')'}))
  cover.current=art.animate(reverse?frames.reverse():frames,reverse?exitOptions:enterOptions)
 }
 function close(pop=false){
  if(closing||!open)return
  if(!pop&&history.state?.lyqLeaf){history.back();return}
  const returnFocus=()=>{restore.current=current;display(false);hide(false)}
  const el=panel.current
  if(!el?.animate||quiet()){returnFocus();return}
  if(anim.current?.playState==='running'&&anim.current.id==='open-leaf'){
   hide(true);anim.current.onfinish=returnFocus;anim.current.reverse()
   if(cover.current?.playState==='running')cover.current.reverse()
   return
  }
  hide(true);anim.current?.cancel();cover.current?.cancel()
  const dest=transform()
  unfold(true)
  anim.current=el.animate([{transform:'none',opacity:1},{transform:dest,opacity:.68}],exitOptions)
  anim.current.onfinish=returnFocus
 }
 useLayoutEffect(()=>{
  if(!open){
   if(restore.current!==null){cells.current[restore.current]?.focus({preventScroll:true});restore.current=null}
   return
  }
  const el=panel.current
  if(!el)return
  el.scrollTop=0;el.focus({preventScroll:true})
  if(quiet()||!el.animate)return
  const expanding=director.current===current
  const from=expanding?transform():'translateY(9px)'
  director.current=null
  if(expanding)unfold(false)
  anim.current=el.animate([{transform:from,opacity:1},{transform:'none',opacity:1}],expanding?enterOptions:{duration:220,easing:'ease-out'})
  if(expanding)anim.current.id='open-leaf'
  return ()=>{if(anim.current){anim.current.onfinish=null;anim.current.cancel()}cover.current?.cancel();cover.current=undefined}
 },[current,open,entering])
 useEffect(()=>{
  if(phase!=='cards')return
  function key(e:KeyboardEvent){
   if(entering)return
   if(e.key==='Escape'){e.preventDefault();if(open)close();else leave();return}
   if(open&&e.key==='Tab'){
    const focusables=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),textarea:not(:disabled),input:not([hidden]):not(:disabled),select:not(:disabled),a[href]')||[])
     .filter(el=>el.tabIndex>=0&&el.getClientRects().length>0)
    const first=focusables[0],last=focusables.at(-1)
    if(!first){e.preventDefault();return}
    if((e.shiftKey&&document.activeElement===first)||document.activeElement===panel.current){e.preventDefault();(e.shiftKey?last:first)?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
   }
   if(open&&demo&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();choose((current+(e.key==='ArrowRight'?1:3))%4)}
  }
  const back=()=>{if(open)close(true)}
  window.addEventListener('keydown',key);window.addEventListener('popstate',back)
  return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('popstate',back)}
 })
 const gesture=useRef<[number,number]|null>(null)
 const dragged=useRef(false)
 if(phase!=='cards')return <Stage practice={!!practice} film={phase==='film'} complete={()=>{if(phase==='walk')visitedShore=true;stage('cards')}} leave={phase==='film'&&allowFilm?()=>stage('cards'):leave}/>
 return <main className="journey at-cards" aria-label="桃花共读">
  <div className="j-tools" inert={open}>
   <button className={'j-tool'+(practice?' hb-leave':'')} onClick={leave} aria-label={practice?'退出练习':'返回'}><ChevronLeft size={23}/>{practice&&'退出练习'}</button>
   {practice&&<span className="hb-target" role="status">{practice.hint}</span>}
   <div>{tools}<SoundButton/>{(demo||allowFilm)&&<button className="j-tool skip" onClick={()=>stage('film')}><Play size={16}/>连看四幕</button>}
   <button className="j-tool" onClick={()=>stage(quiet()?'film':'walk')} aria-label="重看入画"><RotateCcw size={18}/></button></div>
  </div>
  <div className="j-cards" inert={open}>
   {chapters.map((c,i)=><button className={'leaf j-card j-'+i} key={c.name} ref={node=>{cells.current[i]=node}} aria-label={c.name+'，'+c.sub+(!demo&&i===aim?'，'+guidance:'')} aria-haspopup="dialog" aria-expanded={open&&i===current} onClick={()=>choose(i)}>
    <span className="j-emblem" aria-hidden="true"><LeafPainting name={c.name} preview/></span>
    <strong>{c.name}</strong><span className="j-sub">{c.sub}</span>
    {!demo&&i===aim&&<span className="j-way">{guidance}</span>}
   </button>)}
  </div>
  {invitation&&!open&&<span className="j-hint">{invitation}</span>}
  {entering&&<ChapterAction key={current} index={current} onDone={()=>remember(old=>[...old,current])}/>}
  {open&&!entering&&<div className={'j-shade '+(closing?'closing':'')} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={card.name} className={'j-focus lypair j-'+current+(demo?' j-display':' j-edit')}
    onPointerDown={e=>{if(demo){dragged.current=false;gesture.current=[e.clientX,e.clientY]}}}
    onPointerUp={e=>{if(!gesture.current||!demo)return
     const [x,y]=gesture.current;gesture.current=null
     if(Math.abs(e.clientX-x)>55&&Math.abs(e.clientY-y)<55){dragged.current=true;choose((current+(e.clientX<x?1:3))%4)}
    }}
    onClick={e=>{
     const target=e.target as HTMLElement
     if(dragged.current||target.closest('button,textarea,label,input,select,a,[contenteditable],.speech'))return
     if(demo||tapDismiss||target.closest('.j-front')||target.matches('.j-focus,.j-inside,.one-thought,.lyp-stage'))close()
    }}>
    <div className="j-front" key={'front-'+current}>
     <LeafPainting name={card.name}/>
     <div className="j-heading">
      <div className="j-name">
       <h1><button aria-label={'收回'+card.name} onClick={()=>close()}>{card.name}</button></h1>
       <span className="j-seal" aria-hidden="true">{['壹','贰','叁','肆'][current]}</span>
      </div>
      <p>{card.sub}</p>
     </div>
    </div>
    <button className="j-exit" onClick={()=>close()}><X size={17}/>收回</button>
    <div className="j-inside" key={current}>
     {demo?<><h2>{card.title}</h2><Words index={current}/>
      <button type="button" className="j-dismiss" onClick={()=>close()}>轻点收回</button></>:<>{slot}{children}</>}
    </div>
   </div>
  </div>}
 </main>
}

export default function Journey({go,id}:Props){
 return <Board leave={()=>go('home')} startFilm={id==='film'} intro={id!=='cards'}/>
}

export function Finish({onDone,again,caption,inscription,practice=false}:{onDone:()=>void;again?:()=>void;caption?:string;inscription?:string;practice?:boolean}){
 const svg=useRef<SVGSVGElement>(null)
 const [complete,end]=useState(quiet)
 const [time]=useState(()=>Date.now())
 const [paused,stop]=useState(false)
 const stopped=useRef(false)
 const skip=useRef<()=>void>(()=>{})
 useLayoutEffect(()=>{
  const canvas=svg.current!
  // Leave the silk, goldwork and paint definitions in place between frames.
  canvas.innerHTML=definitions+'<g data-ink-frame=""></g>'
  const layer=canvas.lastElementChild!
  let stamp=0,last=0,token=0,elapsed=quiet()?2.38:0,lit=false
  skip.current=()=>{cancelAnimationFrame(token);layer.innerHTML=finale(2.38);end(true)}
  function show(now:number){
   const dt=stamp?Math.min(.06,(now-stamp)/1000):0
   stamp=now
   if(!stopped.current&&!document.hidden){
    const previous=elapsed
    elapsed+=dt*(elapsed<.79?.5:1)
    if(previous===0&&elapsed>0)feedback('near')
    if(previous<.12&&elapsed>=.12)feedback('far')
    if(!lit&&elapsed>=1.09&&!quiet()){lit=true;feedback('lit')}
    if(now-last>14||!last){
     layer.innerHTML=finale(elapsed);last=now
    }
    if(elapsed>=2.38){skip.current();return}
   }
   token=requestAnimationFrame(show)
  }
  show(0)
  return ()=>cancelAnimationFrame(token)
 },[])
 return <main className="journey rolling j-finale">
  <div className="painting-wrap"><div className="j-screen"><svg ref={svg} viewBox="0 0 1672 941" role="img" aria-label="两人走到桥心，一起托起桃花灯。灯火照亮桥栏，金色倒影落入水面。"/></div></div>
  <div className="j-tools"><button className="j-tool" onClick={onDone} aria-label={practice?'返回指南':caption?'回看桥灯':'回园'}><ChevronLeft/></button><div>
   <SoundButton/>{!complete&&<><button className="j-tool" aria-label={paused?'继续':'暂停'} onClick={()=>{stopped.current=!paused;stop(!paused)}}>{paused?<Play size={19}/>:<Pause size={19}/>}</button>
   <button className="j-tool" onClick={()=>skip.current()} aria-label="跳过结灯动画"><SkipForward size={18}/></button></>}</div></div>
  {complete&&<div className="end-note" aria-live="polite"><h1>{caption||'桥灯已亮'}</h1>
    <p className={inscription?'inscription':''}>{inscription||(caption?'两个人愿意留下的话，都收在这里。':'这一次，听见了彼此。')}</p>
    <div className="actions"><button className="btn primary" onClick={onDone}>{practice?'返回指南':caption?'回看桥灯':'回到园子'}</button>
    {again&&<>{!practice&&<Print bridge time={time} promise={inscription}/>}<button className="btn again" onClick={again}>再走一遍</button></>}</div></div>}
 </main>
}
