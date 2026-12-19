import {useEffect,useRef,useState,useLayoutEffect,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,SkipForward,VolumeX,Volume2,X} from 'lucide-react'
import {approachTime,definitions,motion,times,impact,finale} from './scene'
import {note,enabled,music,feedback} from './sound'
import {sceneArt} from './media'
import {LeafPainting} from './LeafPainting'
import {createPortal} from 'react-dom'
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
// Opening a card and watching the whole film use the same scene, camera and clock.
// A single selection returns to the reader at the end of its chosen chapter.
const target={x:526,y:549}
const ends=[4.6,6.3,6.1,5.1]
function Stage({first,leave,complete}:{first?:number;leave:()=>void;complete:(index:number)=>void}){
 const single=first!==undefined
 const still=quiet()
 const [act,choose]=useState(first??0)
 const [paused,pause]=useState(false)
 const [round,replay]=useState(0)
 const [visible,reveal]=useState(still)
 const svg=useRef<SVGSVGElement>(null)
 const skip=useRef<HTMLButtonElement>(null)
 const stopped=useRef(false)
 const done=useRef(complete);done.current=complete
 function halt(value:boolean){stopped.current=value;pause(value)}
 function move(i:number){choose(i);replay(v=>v+1)}
 useLayoutEffect(()=>{
  if(single)skip.current?.focus({preventScroll:true})
 },[single])
 useLayoutEffect(()=>{
  const canvas=svg.current!
  if(single&&(still||!canvas.getBoundingClientRect().width||!window.requestAnimationFrame)){done.current(act);return}
  canvas.innerHTML=definitions+'<g data-ink-frame=""></g>'
  const layer=canvas.lastElementChild!
  let position=still?times[act]:act===0?-approachTime:0
  let clock=0,token=0,last=0,painted=0,spoke=still
  const draw=()=>{layer.innerHTML=motion(act,position,clock,target,false)}
  halt(false);reveal(still);draw()
  if(still)return
  const photo=new Image()
  photo.src=sceneArt('lake')
  let ready=photo.complete
  photo.onload=photo.onerror=()=>{ready=true}
  const unblock=window.setTimeout(()=>{ready=true},950)
  const resetClock=()=>{last=0}
  document.addEventListener('visibilitychange',resetClock)
  const tick=(stamp:number)=>{
   // Missed frames must not stretch the film. Exclude time spent in a hidden tab.
   const dt=last?Math.max(0,(stamp-last)/1000):0
   last=stamp
   if(stopped.current||document.hidden||!ready){token=requestAnimationFrame(tick);return}
   const previous=position
   clock+=dt
   position=act===0?clock-approachTime:act===3?Math.max(clock*.5,clock-.79):clock
   const crossed=(t:number)=>previous<t&&position>=t
   if(act===0){
    if(crossed(-3.23)||crossed(-2.27))feedback('step')
    if(crossed(impact(target))){
     painted=stamp;draw();feedback('stone',target.x/836-1)
    }
   }else if(act===1){
    if(crossed(tideCue))feedback('tide')
   }else if(act===2&&crossed(.31)){feedback('paper');feedback('root')}
   else if(act===3&&crossed(1.09))feedback('lit')
   if(!spoke&&position>=opening[act]){spoke=true;reveal(true)}
   if(position>ends[act]){
    if(!single&&act<3)choose(act+1)
    else done.current(act)
    return
   }
   if(stamp-painted>=(position>times[act]?65:14)){painted=stamp;draw()}
   token=requestAnimationFrame(tick)
  }
  token=requestAnimationFrame(tick)
  return ()=>{
   document.removeEventListener('visibilitychange',resetClock)
   photo.onload=photo.onerror=null;window.clearTimeout(unblock);cancelAnimationFrame(token)
  }
 },[round,act,still,single])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();complete(act)}
   if(e.code==='Space'&&!still&&e.target===document.body){e.preventDefault();halt(!paused)}
   if(e.key==='ArrowRight'){if(act===3)complete(act);else move(act+1)}
   if(e.key==='ArrowLeft')move(Math.max(0,act-1))
   if(single&&e.key==='Tab'){
    const buttons=skip.current?.closest('.chapter-action')?.querySelectorAll('button')
    if(!buttons?.length)return
    const first=buttons[0],last=buttons[buttons.length-1]
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
   }
  }
  document.addEventListener('keydown',key)
  return ()=>document.removeEventListener('keydown',key)
 })
 return <div className={'journey rolling is-film'+(single?' chapter-action':'')+(paused?' paused':'')}
  role={single?'dialog':'main'} aria-modal={single||undefined} aria-label={'桃花共读 · '+chapters[act].name}>
  <div className={'painting-wrap shot-'+act} key={act}>
   <div className="j-screen"><svg ref={svg} viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid meet" role="img" aria-label={['两人走到桥边，女子蹲下，指间捏着一粒小石子','女子在岸边拢手听潮，水面泛起细浪','女子打开掌中窄笺，浅水映出细根','两人在桥心悬灯，暖光落在水面'][act]}/></div>
  </div>
  <div className="j-tools">
   <button className="j-tool" onClick={leave} aria-label="返回"><ChevronLeft/></button>
   <div><SoundButton/>{!still&&<button className="j-tool" aria-label={paused?'继续':'暂停'} onClick={()=>halt(!paused)}>{paused?<Play size={18}/>:<Pause size={18}/>}</button>}
    <button ref={skip} className="j-tool skip" aria-label={single?'跳过'+chapters[act].name+'动画':undefined} onClick={()=>complete(act)}>{single?'跳过':'看牌'}<SkipForward size={16}/></button>
   </div>
  </div>
  <div className={'film-deck '+(visible?'is-readable':'')}>
    <div className="j-captions" key={act}><b>{chapters[act].name}</b><Words index={act}/></div>
    <div className="j-track">{chapters.map((c,i)=><button key={c.name} aria-pressed={i===act} onClick={()=>move(i)}>{c.name}</button>)}
     <button aria-label={single?'打开画牌':'回到牌组'} onClick={()=>complete(act)}><ChevronRight size={18}/></button></div>
  </div>
 </div>
}

type PropsBoard={practice?:{aim:number;hint:string};allowFilm?:boolean;tapDismiss?:boolean;leave:()=>void;startFilm?:boolean;select?:(n:number)=>void;index?:number;invitation?:string;children?:ReactNode;slot?:ReactNode;tools?:ReactNode}
export function Board({practice,allowFilm=false,tapDismiss=false,leave,startFilm=false,select,index=0,invitation,children,slot,tools}:PropsBoard){
 const demo=!select
 const [film,stage]=useState(startFilm)
 const [open,display]=useState(false)
 const [active,pick]=useState(index)
 const [closing,hide]=useState(false)
 const panel=useRef<HTMLDivElement>(null),cells=useRef<(HTMLButtonElement|null)[]>([])
 const anim=useRef<Animation|undefined>(undefined)
 const cover=useRef<Animation|undefined>(undefined)
 const restore=useRef<number|null>(null)
 const current=select?index:active
 const [player,play]=useState<'card'|'replay'|null>(null)
 const entering=player==='card'
 const replayed=useRef(false)
 function finishScene(i:number){
  if(player==='card'&&i!==current){select?.(i);pick(i);director.current=i}
  replayed.current=player==='replay'
  play(null)
 }
 useLayoutEffect(()=>{
  if(!player&&replayed.current){
   replayed.current=false
   panel.current?.querySelector<HTMLButtonElement>('.leaf-replay')?.focus({preventScroll:true})
  }
 },[player])
 const director=useRef<number|null>(null)
 const card=chapters[current]
 const aim=practice?.aim??index
 const guidance=practice?'点这里':'从这里继续'
 function choose(i:number){
  if(closing||player)return
  if(!open&&location.protocol!=='file:')history.pushState({lyqLeaf:true},'',location.href)
  director.current=open?null:i
  select?.(i);pick(i);display(true)
  if(quiet())note(i)
  else if(!open)play('card')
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
  const returnFocus=()=>{restore.current=current;play(null);display(false);hide(false)}
  const el=panel.current
  if(player||!el?.animate||quiet()){returnFocus();return}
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
  if(film)return
  function key(e:KeyboardEvent){
   if(player)return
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
 if(film)return <Stage complete={()=>stage(false)} leave={()=>stage(false)}/>
 return <main className="journey at-cards" aria-label="桃花共读" inert={!!player}>
  <div className="j-tools" inert={open}>
   <button className={'j-tool'+(practice?' hb-leave':'')} onClick={leave} aria-label={practice?'退出练习':'返回'}><ChevronLeft size={23}/>{practice&&'退出练习'}</button>
   {practice&&<span className="hb-target" role="status">{practice.hint}</span>}
   <div>{tools}<SoundButton/>{(demo||allowFilm)&&<button className="j-tool skip" onClick={()=>stage(true)}><Play size={16}/>连看四幕</button>}
   </div>
  </div>
  <div className="j-cards" inert={open}>
   {chapters.map((c,i)=><button className={'leaf j-card j-'+i} key={c.name} ref={node=>{cells.current[i]=node}} aria-label={c.name+'，'+c.sub+(!demo&&i===aim?'，'+guidance:'')} aria-haspopup="dialog" aria-expanded={open&&i===current} onClick={()=>choose(i)}>
    <span className="j-emblem" aria-hidden="true"><LeafPainting name={c.name} preview/></span>
    <strong>{c.name}</strong><span className="j-sub">{c.sub}</span>
    {!demo&&i===aim&&<span className="j-way">{guidance}</span>}
   </button>)}
  </div>
  {invitation&&!open&&<span className="j-hint">{invitation}</span>}
  {player&&createPortal(<Stage first={current} complete={finishScene} leave={()=>player==='replay'?finishScene(current):close()}/>,document.body)}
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
     <LeafPainting name={card.name} onReplay={()=>play('replay')}/>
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
 return <Board leave={()=>go('home')} startFilm={id==='film'}/>
}

export function Finish({onDone,again,caption,inscription,practice=false}:{onDone:()=>void;again?:()=>void;caption?:string;inscription?:string;practice?:boolean}){
 const svg=useRef<SVGSVGElement>(null)
 const [time]=useState(()=>Date.now())
 useLayoutEffect(()=>{
  // The fourth chapter has already played. Keep the keepsake on its final frame.
  svg.current!.innerHTML=definitions+'<g data-ink-frame="">'+finale(2.38)+'</g>'
 },[])
 return <main className="journey rolling j-finale">
  <div className="painting-wrap"><div className="j-screen"><svg ref={svg} viewBox="0 0 1672 941" role="img" aria-label="两人走到桥心，一起托起桃花灯。灯火照亮桥栏，金色倒影落入水面。"/></div></div>
  <div className="j-tools"><button className="j-tool" onClick={onDone} aria-label={practice?'返回指南':caption?'回看桥灯':'回园'}><ChevronLeft/></button><div>
   <SoundButton/></div></div>
  <div className="end-note" aria-live="polite"><h1>{caption||'桥灯已亮'}</h1>
    <p className={inscription?'inscription':''}>{inscription||(caption?'两个人愿意留下的话，都收在这里。':'这一次，听见了彼此。')}</p>
    <div className="actions"><button className="btn primary" onClick={onDone}>{practice?'返回指南':caption?'回看桥灯':'回到园子'}</button>
    {again&&<>{!practice&&<Print bridge time={time} promise={inscription}/>}<button className="btn again" onClick={again}>再走一遍</button></>}</div></div>
 </main>
}
