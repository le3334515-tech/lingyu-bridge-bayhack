import {useState,useEffect,useRef,useLayoutEffect} from 'react'
import {LockKeyhole,Feather,X} from 'lucide-react'
import {nextDuet} from '../api/duets'
import {type Role,type Props,names,other} from './shared'
import {useDuets,type Duet,type Slot,type Answer,type Action} from './duets'
import {useLive} from './connected'
import {media} from './media'
import {feedback} from './sound'
import {ChapterAction,ChapterSpread} from './ChapterSpread'
import {PeachBack,TwinCards} from './TurnCards'
import {Frame} from './FlipGarden'
import {ThinkingCard} from './ThinkingCard'
import Voice,{closeVoice} from './Voice'
import Keepsake from './Keepsake'

export const cardNames=['落子','听潮','寻根','结灯']
const questions=['你记得哪一刻？','那时你没说出口的是什么？','以前也有过这种感觉吗？','下次，你愿意试试什么？']
const friday=[
 ['我已经换好衣服了。看到你说改天，我回了句「都行」。','我一听说要加班，就问你能不能改到周日。'],
 ['我其实盼了一整周。你那么快就说改天，我以为你没那么想见我。','我也很想见你。那晚只剩半小时，我想把整个周日都留给你。'],
 ['以前说过几次失望，被人说太敏感。后来我就习惯说「没事」。','以前我一着急就乱答应，后来又做不到。我怕再让人白等。'],
 ['我会告诉你「我有点失落，但我还是想见你」。','我会先告诉你我也很期待，再跟你一起商量改到哪天。']
]
const suggestions=[
 ['我记得你说那句话的时候。','我记得我们都安静了一会儿。'],
 ['我其实很期待。','我当时有一点失落。'],
 ['以前也有过类似的感觉。','我还在慢慢想。'],
 ['我想试着早一点说。','我愿意先听你说完。']
]
const sampleKey='lingyu.sample.friday.v1'
const demoLight='改约时，先说还想见面，再一起挑时间。'
function getExample():Duet{
 const empty:Duet={kind:'read',title:'周五改约',time:Date.now(),author:'a',id:'friday',cards:[{},{},{},{}]}
 try{
  const saved=JSON.parse(localStorage.getItem(sampleKey)||'null')
  if(saved?.id==='friday'&&saved.cards?.length===4){
   return {...empty,...saved,cards:saved.cards.map((s:Slot,i:number)=>({mine:s.mine,...s.mine?.shared?{peer:{text:friday[i][1],shared:true}}:{}}))}
  }
 }catch{}
 return empty
}
function status(s:Slot){
 return s.peer&&s.mine?.shared?'open':s.mine?.private?'private':s.mine?.shared?'waiting':s.mine?.text?'draft':'empty'
}
export function Write({value,change,max=1200,label,placeholder}:{value:string;change:(s:string)=>void;max?:number;label:string;placeholder:string}){
 return <div className="voice-field ft-lines">
  <textarea aria-label={label} maxLength={max} placeholder={placeholder} rows={3} value={value} onChange={e=>change(e.target.value)}/>
  <Voice text={value} write={change} max={max} label={label}/>
 </div>
}
function Sealed({name}:{name:string}){
 return <div className="ft-sealed"><div><PeachBack/></div><span>{name}</span></div>
}
export function Waiting({mine,role,onClose,secret=false}:{mine:Answer;role:Role;onClose:()=>void;secret?:boolean}){
 return <div className="ft-wait">
  <button className="ft-own" onClick={onClose}>
   <img alt="" src={media('./art/'+role+'.webp')}/><strong>{names[role]}</strong>
   {mine.label&&<b>{mine.label}</b>}<span>{mine.text}</span>
   <small>{secret?'只留给自己':'等你有空再翻'}</small>
  </button>
  <Sealed name={names[other(role)]}/>
 </div>
}
const quiet=()=>document.documentElement.dataset.motion==='quiet'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
type Controller={round:Duet;idx:number;role:Role;sample:boolean;send:(act:Action)=>void;close:()=>void;move:(idx:number)=>void;exit:()=>void}
function Light({round,send,role,sample,exit}:Controller){
 const {light,table}=round
 const [stage,set]=useState<'read'|'compose'|'check'|'table'>('read')
 const [draft,edit]=useState('')
 const place=role===round.author?'桥灯':'茶盏'
 const placed=place==='桥灯'?table?.lantern:table?.cup
 if(stage==='table')return <section className="ft-table">
  <h2>灯下小桌</h2>
  <Keepsake lantern={!!table?.lantern} cup={!!table?.cup} time={round.time} promise={light?.accepted?light.text:undefined} mine={place} put={placed?undefined:()=>send({type:'place'})}/>
  <div className="ft-actions">
   {!placed?<button className="btn" onClick={()=>send({type:'place'})}>放好{place}</button>:table?.lantern&&table?.cup?<span>灯亮了，茶也暖了。</span>:<span>等对方来添一件</span>}
   <button className="ft-plain" onClick={exit}>结束这一轮</button>
  </div>
 </section>
 if(!light&&stage==='compose')return <div className="ft-pledge">
  <h2>想一起留哪句话？</h2>
  <div className="ft-actions">{[...(sample?[demoLight]:[]),round.cards[3].mine!.text,round.cards[3].peer!.text].map((s,i)=>
   <button className="ft-suggestion" key={i} onClick={()=>edit(s)}>{s}</button>)}</div>
  <Write value={draft} change={edit} label="桥灯约定" placeholder="一起商量一句，也可以不留。"/>
  <div className="ft-actions"><button className="ft-plain" onClick={()=>set('read')}>先不留</button>
  <button className="btn primary" disabled={!draft.trim()} onClick={()=>set('check')}>预览约定</button></div>
 </div>
 if(!light&&stage==='check')return <div className="ft-pledge">
  <blockquote>{draft}</blockquote><div className="ft-actions">
  <button className="ft-plain" onClick={()=>set('compose')}>修改</button>
  <button className="btn primary" onClick={()=>{send({type:'propose',text:draft});set('read')}}>我同意，邀请确认</button></div></div>
 return <div className="ft-pledge">
  {light&&<><small>{light.accepted?(sample?'示例桥灯':'已一起收藏到桥灯'):'等待共同确认'}</small><blockquote>{light.text}</blockquote></>}
  <div className="ft-actions">
   {!light?<button className="btn primary" onClick={()=>set('compose')}>一起留句话</button>:
    <>{!light.accepted&&light.author!==role&&<button className="btn primary" onClick={()=>send({type:'accept',text:light.text})}>同意收藏</button>}
    <button className="ft-plain" onClick={()=>send({type:'removeLight',text:light.text})}>{light.accepted?'撤回收藏':light.author===role?'收回提议':'先不收藏'}</button></>}
   <button className="btn" onClick={()=>set('table')}>灯下小桌</button>
   <button className="ft-plain" onClick={exit}>结束这一轮</button>
  </div>
 </div>
}
function AnswerFace(c:Controller){
 const {round,role,idx,sample,send,close,move}=c
 const slot=round.cards[idx],mine=slot.mine,me=sample?'小满':names[role],them=sample?'云舟':names[other(role)]
 const [mode,setMode]=useState<'choose'|'write'|'check'|'think'>(mine?.text?'write':'choose')
 const [taking,request]=useState(false)
 const [preview,show]=useState('')
 const [privateEdit,editPrivate]=useState(false)
 const [old]=useState(!!slot.peer&&!slot.unread)
 const answer=mine?.text||''
 const open=!!(mine?.shared&&slot.peer)
 const previewing=mode==='check'
 useEffect(()=>{if(open&&!old)feedback('reveal')},[open])
 function write(text:string){
  send({type:'draft',index:idx,text})
  setMode('write')
 }
 function choose(text:string){
  feedback('paper');write(text)
 }
 const take=taking?<div className="ft-actions"><span>撤回后，两边都将合上这张牌。</span>
  <button className="btn" onClick={()=>request(false)}>取消</button><button className="btn primary" onClick={()=>{
   send({type:'withdraw',index:idx});setMode('write');request(false);show('')
  }}>确认撤回</button></div>:<button className="ft-plain" onClick={()=>request(true)}>撤回我的牌</button>
 if(open)return <article className="ft-reveal">
  <h2>{questions[idx]}</h2>
  <TwinCards me={me} them={them} mine={mine!} peer={slot.peer!} role={role} animate={!old} onClose={close}/>
  {idx===3?<Light {...c}/>:<div className="ft-actions"><button className="btn primary" onClick={()=>move(idx+1)}>下一张 · {cardNames[idx+1]}</button></div>}
  {take}
 </article>
 if(mine?.shared)return <article><h2>{questions[idx]}</h2>
  <Waiting mine={mine} role={role} onClose={close}/>
  <div className="ft-actions">{take}{idx<3&&<button className="btn" onClick={()=>move(idx+1)}>下一张 · {cardNames[idx+1]}</button>}</div>
 </article>
 if(mode==='think')return <ThinkingCard initial={answer} onUse={write} onBack={()=>setMode(answer?'write':'choose')}/>
 const lock=idx===2
 const hidden=mine?.private&&!privateEdit
 return <div className="ft-editor">
  <h2>{questions[idx]}</h2>
  <div className="ft-pair">
   <section className="ft-own">
    <div className="ft-owner"><img src={media('./art/'+role+'.webp')} alt=""/><strong>{me}</strong>
     <small><LockKeyhole size={13}/>{lock?'寻根默认私藏':'只给自己看'}</small></div>
    {hidden?<><blockquote>{answer}</blockquote><button className="ft-plain" onClick={()=>{editPrivate(true);setMode('write')}}>编辑或选一句分享</button></>:
     previewing?<div className="ft-confirm">
      <small>只分享下面这张牌</small><blockquote>{preview}</blockquote>
      <div className="ft-actions"><button className="ft-plain" onClick={()=>setMode('write')}>返回修改</button>
       <button className="btn primary" onClick={()=>{send({type:'share',index:idx,text:preview});show('');setMode('write')}}>确认分享</button>
      </div></div>:
     mode==='choose'?<div className="ft-choices">
      {(sample?[friday[idx][0]]:suggestions[idx]).map((s,i)=><button key={i} className="ft-suggestion" onClick={()=>choose(s)}>
       <img alt="" src={media('./art/'+['guide-solo','guide-daily','guide-profile','guide-lights'][(i+idx)%4]+'.webp')}/><span>{s}</span>
      </button>)}
      <button className="ft-suggestion ft-custom" onClick={()=>setMode('write')}><Feather size={20}/><span>自己写</span></button>
     </div>:<>
      <Write value={answer} change={write} label={cardNames[idx]+'原话'} placeholder="我想说……"/>
      {lock&&answer.trim().split(/[。！？\n]/).filter(s=>s.trim()).length>1&&<div className="ft-quotes">
       {answer.match(/[^。！？\n]+[。！？]?/g)?.map((part,i)=>part.trim()&&<button className="ft-suggestion" key={i} onClick={()=>{show(part.trim());setMode('check')}}>只选「{part.trim()}」</button>)}
      </div>}
      <div className="ft-actions"><button className="ft-plain" onClick={()=>setMode('choose')}>重选</button>
       <button className="btn primary" disabled={!answer.trim()} onClick={()=>{show(answer.trim());setMode('check')}}>预览原话</button></div>
     </>}
    {!hidden&&!previewing&&<button className="ft-plain" onClick={()=>setMode('think')}>先理一理</button>}
   </section>
   <Sealed name={them}/>
  </div>
  {lock&&<div className="ft-actions">
   <button className="btn" onClick={()=>{
    if(!hidden&&answer.trim())send({type:'private',index:idx,text:answer})
    move(3)
   }}>{hidden?'去结灯':answer.trim()?'这次先留给自己':'跳过，去结灯'}</button>
  </div>}
 </div>
}

export function CardRound({p,round,initial}:{p:Props;round?:Duet;initial:number|null}){
 const {act}=useDuets(p.role)
 const {member}=useLive()
 const sample=!round,role=sample?'a':p.role
 const [example,save]=useState(getExample)
 const row=round||example
 const [idx,open]=useState(initial)
 const [scene,play]=useState(false)
 const pane=useRef<HTMLDivElement>(null)
 const origin=useRef<DOMRect|null>(null)
 const closing=useRef(false)
 const [again,reset]=useState(false)
 const states=row.cards.map(status)
 const next=states.findIndex(s=>s==='empty'||s==='draft')
 const end=()=>p.go('home')
 function send(a:Action){
  if(!sample){act(row.id,a);return}
  if(a.type==='seen')return
  const out=nextDuet(row,'a',row.id,a)
  if(a.type==='share')out.cards[a.index].peer={shared:true,text:friday[a.index][1]}
  else if(a.type==='propose')out.light={text:a.text!.trim(),author:'a',accepted:true}
  else if(a.type==='place')out.table={lantern:true,cup:true}
  save(out);try{localStorage.setItem(sampleKey,JSON.stringify(out))}catch{p.toast('示例进度仅保留到刷新前')}
 }
 function remember(i:number|null){
  try{history.replaceState(null,'','#flip/'+row.id+(i===null?'':'~'+i))}catch{}
 }
 function move(i:number,rect?:DOMRect){
  closeVoice()
  origin.current=rect||document.querySelector('.cs-card.j-'+i)?.getBoundingClientRect()||null
  feedback('paper')
  play(states[i]==='empty'&&!quiet());open(i);remember(i)
 }
 function motion(back=false){
  const el=pane.current,from=origin.current
  if(!el?.animate||!from||quiet()||!from.width)return
  const now=el.getBoundingClientRect()
  const transform='translate('+(from.left+from.width/2-now.left-now.width/2)+'px,'+(from.top+from.height/2-now.top-now.height/2)+'px) scale('+(from.width/now.width)+','+(from.height/now.height)+') rotateY(-162deg)'
  const frames=[{transform,opacity:.1},{transform:'none',opacity:1}]
  return el.animate(back?frames.reverse():frames,{duration:back?180:250,easing:'cubic-bezier(.24,.73,.33,1)'})
 }
 function close(){
  if(closing.current)return
  closing.current=true
  closeVoice()
  const finish=()=>{closing.current=false;open(null);play(false);remember(null);requestAnimationFrame(()=>document.querySelector<HTMLElement>('.cs-card.j-'+idx)?.focus({preventScroll:true}))}
  const animation=motion(true)
  if(animation)animation.finished.then(finish,finish);else finish()
 }
 useLayoutEffect(()=>{
  if(idx===null||scene)return
  origin.current??=document.querySelector('.cs-card.j-'+idx)?.getBoundingClientRect()||null
  const animation=motion()
  pane.current?.focus({preventScroll:true})
  return ()=>animation?.cancel()
 },[idx,scene])
 useEffect(()=>{
  if(idx!==null&&!scene&&row.cards[idx]?.unread)send({type:'seen',index:idx})
 },[idx,scene,idx!==null&&row.cards[idx].unread])
 function restart(){
  if(!again){reset(true);return}
  try{localStorage.removeItem(sampleKey)}catch{}
  save(getExample());reset(false)
 }
 const exit=()=>idx!==null?close():end()
 const replay=sample&&next===-1&&idx===null?<button className="ft-plain ft-restart" onClick={restart}>{again?'确认重试':'重试示例'}</button>:undefined
 return <Frame p={p} top={row.title} demo={sample} back={exit} exchange={!sample} variant="ft-round" corner={replay}>
  <div className="ft-spread" inert={idx!==null}>
   <ChapterSpread next={next} states={states} onOpen={move}/>
  </div>
  {idx!==null&&(scene?<ChapterAction index={idx} onDone={()=>play(false)}/>:<div className="ft-shade" onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div key={idx} className="ft-sheet" role="dialog" aria-label={cardNames[idx]} tabIndex={-1} ref={pane}
    onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented)close()}}
    onClick={e=>{if(!(e.target as HTMLElement).closest('input,textarea,button,a,label,select,.speech,.ft-pledge,.ft-table,.ft-think')&&!window.getSelection()?.toString())close()}}>
    <header><strong>{cardNames[idx]}</strong><span>{row.title}</span><button aria-label="收回" onClick={close}><X size={21}/></button></header>
    <AnswerFace round={row} idx={idx} role={role} sample={sample} send={send} close={close} move={move} exit={end}/>
    {!sample&&!member&&<small className="ft-local">本机双角色 · {names[role]}</small>}
   </div>
  </div>)}
 </Frame>
}
