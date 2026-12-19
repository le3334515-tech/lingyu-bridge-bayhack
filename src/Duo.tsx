import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,X} from 'lucide-react'
import {api,publicVisit,refresh,useLive} from './connected'
import {publicCall,sharedNickname} from './publicRoom'
import {chapters,quiet,SoundButton,Stage} from './Journey'
import {LeafPainting} from './LeafPainting'
import {media} from './media'
import {defaultNames,names as localNames,other,uid,type Props,type Role} from './shared'
import Voice from './Voice'
import './duo.css'
import {ReadingCards} from './ReadingCards'
import {useDuoHistory} from './duoHistory'

const names=publicVisit?defaultNames:localNames
type Answer='event'|'root'|'light'
type Phase=Answer|'tide'|'waiting'|'done'
type Round={
 names?:Record<Role,string>
 kindle?:boolean
 round:string; phase:Phase
 outing?:{at:Record<Role,boolean>}
 online:Record<Role,boolean>; submitted:Record<Role,boolean>; writing?:Record<Role,boolean>
 mine:Partial<Record<Answer,string>>; peer:Partial<Record<Answer,string>>
}
const steps={event:0,tide:1,root:2,light:3,done:3}
const prompts={
 event:['当时发生了什么？','写下你记得的经过。','听潮时，对方会看到这张牌。','写好了'],
 root:['是什么让你当时那样做？','那时我在意的是……','结灯时，对方会看到你的原因。','写好了'],
 light:['想给对方留一句什么话？','也可以说说，下次你会怎么做。','两人都写好后，一起看留言。','点亮桥灯']
}

// Only this page counts as present. A normal account heartbeat must never start a round.
export function useRound(room:string,token?:string){
 const [state,setState]=useState<Round>()
 const [error,report]=useState('')
 const [sending,setSending]=useState(false)
 const [expired,expire]=useState(false)
 const send=useRef<(snapshot:Round,text?:string)=>void>(()=>{})
 const signal=useRef<(round:string,writing:boolean)=>void>(()=>{})
 useEffect(()=>{
  if(!room||expired)return
  let session=uid(),timer=0,active=true,busy=false
  let editor:{round:string;phase:'event';writing:boolean}|undefined
  let pending:AbortController|undefined
  async function request(snapshot?:Round,text?:string){
   if(!active||document.hidden||busy)return
   window.clearTimeout(timer)
   // A late poll must not roll back the answer just acknowledged by the server.
   pending?.abort()
   const ctrl=pending=new AbortController()
   const action=!snapshot?'sync':snapshot.phase==='done'?'again':'submit'
   if(snapshot){busy=true;setSending(true)}
   try{
    const body={room,session,action,...(snapshot?{round:snapshot.round,phase:snapshot.phase,text}:editor)}
    const result=token?await publicCall<Round>({...body,token,name:action==='sync'?sharedNickname():undefined},ctrl.signal):await api<Round>('duo',body,ctrl.signal)
    if(!ctrl.signal.aborted){
     if(result.phase!=='event'||editor?.round!==result.round||snapshot)editor=undefined
     // Only a transition witnessed on this device lights the lantern.
     // Polls preserve the animation, while reopening a finished round starts lit.
     setState(previous=>result.phase==='done'?{...result,kindle:previous?.round===result.round&&
      (previous.phase==='light'||previous.kindle)}:result)
     report('')
    }
   }catch(err){
    if(!ctrl.signal.aborted){
     report((err as Error).message)
     const status=(err as {status:number}).status
     if(token&&[401,403,404,410].includes(status))expire(true)
     if(!token&&[401,409].includes(status))void refresh(true)
    }
   }finally{
    if(!ctrl.signal.aborted){
     busy=false;setSending(false)
     timer=window.setTimeout(()=>void request(),1500)
    }
   }
  }
  function leave(){
   if(!active)return
   active=false;pending?.abort();window.clearTimeout(timer)
   if(token){
    void publicCall({action:'leave',room,session,token},undefined,true).catch(()=>{})
    return
   }
   void fetch('/api/duo',{method:'POST',credentials:'same-origin',keepalive:true,
    headers:{'content-type':'application/json','x-lingyu':'garden'},
    body:JSON.stringify({action:'leave',room,session})}).catch(()=>{})
  }
  function resume(){
   if(document.hidden){leave();return}
   if(!active){
    session=uid();active=true;busy=false;setSending(false)
   }
   void request()
  }
  send.current=request
  // Send only a flag when the card opens or closes. The next heartbeat renews it.
  signal.current=(round,writing)=>{
   editor={round,phase:'event',writing}
   void request()
  }
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('pagehide',leave)
  window.addEventListener('pageshow',resume)
  window.addEventListener('online',resume)
  void request()
  return ()=>{
   document.removeEventListener('visibilitychange',resume)
   window.removeEventListener('pagehide',leave)
   window.removeEventListener('pageshow',resume)
   window.removeEventListener('online',resume)
   leave()
  }
 },[room,token,expired])
 return {state,error,sending,expired,signal:signal.current,send:(snapshot:Round,text?:string)=>send.current(snapshot,text)}
}

function TwoCards({state,role,field}:{state:Round;role:Role;field:Answer}){
 return <div className="duo-pair">
  {([role,other(role)] as const).map(who=><article key={who}>
   <small><img alt="" src={media('./art/'+who+'.webp')}/>{(state.names??names)[who]}{who===role?' · 我':''}</small>
   <p>{(who===role?state.mine:state.peer)[field]}</p>
  </article>)}
 </div>
}

function KeepReading({state,role,go}:{state:Round}&Pick<Props,'role'|'go'>){
 // Invitation seats are independent of the profile selected on this device.
 let owner=role
 if(publicVisit){
  try{owner=sessionStorage.getItem('lingyu.role')==='b'?'b':'a'}catch{owner='a'}
 }
 const {records,save}=useDuoHistory(owner)
 const [failed,fail]=useState(false)
 const saved=records.some(r=>r.id===state.round)
 const {event,root,light}=state.mine
 if(state.phase!=='done'||!event||!root||!light)return null
 const keep=()=>fail(!save({id:state.round,time:Date.now(),event,root,light}))
 return <div className="duo-keep">
  <span role="status">{saved?'已存入本机「'+localNames[owner]+'」的自卷。':
   '仅把我写的经过、原因和留言保存在本机「'+localNames[owner]+'」的自卷里。'}</span>
  <button className="btn small" onClick={saved?()=>go('profile'):keep}>{saved?'查看自卷':'存入我的自卷'}</button>
  {failed&&!saved&&<small role="alert">本机保存失败，请检查浏览器存储空间和权限。</small>}
 </div>
}

type Live=ReturnType<typeof useRound>
export function Chapter({state,role,go,send,sending,error,newRoom,signal}:{state:Round;newRoom?:()=>void}&Pick<Props,'role'|'go'>&Omit<Live,'state'>){
 const [text,write]=useState('')
 const {phase,online,submitted}=state
 const done=phase==='done',index=phase==='waiting'?0:steps[phase]
 const [playing,play]=useState(()=>!done&&!quiet()&&!submitted[role])
 const focus=useRef<HTMLDivElement>(null)
 const peer=other(role),both=online.a&&online.b&&!error
 const sent=submitted[role]
 const cards=phase==='event'||phase==='tide'
 const [open,expand]=useState<Role|'draft'>()
 const editing=open==='draft'&&!sent
 const opened=open==='draft'?(editing?role:undefined):open
 const previous=useRef<Role>(undefined)
 function showCard(who?:Role){
  if(sending)return
  expand(phase==='event'&&!sent&&who===role?'draft':who)
  if(phase==='event'&&!sent)signal(state.round,who===role)
 }
 const input=phase==='event'||phase==='root'||phase==='light'?phase:null
 const prompt=input&&prompts[input]
 const inGarden=state.outing?.at[peer]
 const peerName=(state.names??names)[peer]
 const status=error||(done?
  inGarden?'对方已去游园，正在等你。':
  submitted[peer]?'对方已选「另开共读」，正在等你。':
  !online[peer]?'对方暂时离开了，留言仍在这里。':
  sent?'已选「另开共读」，等对方加入。':'对方还在看留言。':
  !both?'等'+peerName+'回到共读页，进度会保留。':
  sent?'等'+peerName+(phase==='tide'?'读完。':'写好。'):
  submitted[peer]?peerName+(phase==='tide'?'已读完。':'已写好。'):'')
 const leave=()=>go('home')
 useLayoutEffect(()=>{if(!playing)focus.current?.focus({preventScroll:true})},[playing])
 useLayoutEffect(()=>{
  const el=focus.current
  if(!el||!cards)return
  if(opened||previous.current){
   const target=opened?(editing?'.duo-editor textarea':'.card-fold'):
    (previous.current===role?'.mine .card-open':'.peer .card-open')
   const inside=el.querySelector('.j-inside')
   if(inside)inside.scrollTop=0
   el.querySelector<HTMLElement>(target)?.focus({preventScroll:true})
  }
  previous.current=opened
 },[opened,editing,role,cards])
 useEffect(()=>{
  if(playing)return
  const back=(e:KeyboardEvent)=>{
   if(e.key!=='Escape'||e.isComposing||document.querySelector('.speech.expanded'))return
   if(opened)showCard()
   else leave()
  }
  window.addEventListener('keydown',back)
  return ()=>window.removeEventListener('keydown',back)
 },[playing,go,opened,sending,signal,sent])
 if(playing)return <Stage first={index} complete={()=>play(false)} leave={leave}/>
 const chapter=chapters[index]
 const seal=<span className="j-seal" aria-hidden="true">{'壹贰叁肆'[index]}</span>
 const peerStatus=error?'连接中':!online[peer]?'暂时离开':submitted[peer]?'已完成':state.writing?.[peer]?'书写中':'待书写'
 return <main className="journey duo" aria-label="桃花共读" data-phase={phase}>
  <div className="j-shade">
   <div className={'j-focus lypair j-edit j-'+index} ref={focus} tabIndex={-1} role="group" aria-labelledby="duo-title">
    <div className="j-front">
     <LeafPainting name={chapter.name} light={!done?'waiting':state.kindle&&!quiet()?'kindle':'lit'}
      onReplay={done?undefined:()=>{if(opened)showCard();play(true)}}/>
     <div className="j-heading">
      <div className="j-name"><h1 id="duo-title">{chapter.name}</h1>{!cards&&seal}</div>
      {!cards&&<p>{done?'桥灯已亮':chapter.sub}</p>}
     </div>
     {cards&&seal}
    </div>
    <div className="duo-tools"><SoundButton/><button onClick={leave} aria-label="退出共读"><X size={19}/></button></div>
    <div className="j-inside">
     <div className="duo-progress" role="group" aria-label="共读进度">{chapters.map((c,i)=>
      <span key={c.name} aria-current={i===index?'step':undefined}>{c.name}</span>)}</div>
     <div className={'one-thought'+(cards?' card-stage':'')+(editing?' card-writing':'')}>
      {done?<><h2>留给彼此的话</h2>
       <TwoCards state={state} role={role} field="light"/>
       <KeepReading state={state} role={role} go={go}/>
       <div className="duo-reward"><strong>共读奖励 · 游园</strong><span>两人到齐，掷骰决定谁来选去处。</span></div>
      </>:cards?<ReadingCards role={role} names={state.names??names} tide={phase==='tide'} sent={sent} sending={sending}
        mine={state.mine.event??text} theirs={phase==='tide'?state.peer.event:undefined} peerStatus={peerStatus}
        opened={opened} showCard={showCard} write={write} prompt={prompts.event} animate={!quiet()&&!sent}/>
      :input&&prompt&&<>
       {phase==='light'&&<><h2>当时，我们各自在意什么</h2><TwoCards state={state} role={role} field="root"/></>}
       <h2>{prompt[0]}</h2>
       {sent?<p className="duo-written">{state.mine[input]}</p>:<>
        <div className="voice-field">
         <textarea className="field" rows={phase==='light'?2:4} maxLength={500} placeholder={prompt[1]} aria-label={prompt[0]}
          aria-describedby="duo-note" value={text} readOnly={sending} onChange={e=>write(e.target.value)}/>
         <Voice text={text} write={write} label={chapter.name} max={500}/>
        </div>
        <small id="duo-note">{prompt[2]}</small>
       </>}
      </>}
      <div className={'duo-status'+(done?' duo-direction':'')} hidden={phase==='event'&&both&&!sent} role="status">{status}</div>
      <div className="actions">
       {done?<><button className={'btn'+(submitted[peer]?'':' primary')} disabled={sending} onClick={()=>go('visits','reward')}>去游园<ChevronRight size={18}/></button>
        <button className={'btn'+(submitted[peer]?' primary':'')} disabled={sending||sent} onClick={()=>send(state)}>{sent?'已选另开共读':'另开共读'}</button></>:
        !sent&&(phase!=='event'||editing)&&<button className="btn primary" disabled={!both||sending||!!input&&!text.trim()} onClick={()=>send(state,input?text.trim():undefined)}>
         {sending?'正在同步…':prompt?prompt[3]:'下一步'}<ChevronRight size={18}/>
        </button>}
       {newRoom&&!both&&<button className="btn ghost" disabled={sending} onClick={newRoom}>{done?'更换邀请':'另开共读'}</button>}
      </div>
     </div>
    </div>
   </div>
  </div>
 </main>
}

export default function Duo({go,role}:Props){
 const {member}=useLive()
 const live=useRound(member!.room!)
 const {state,error}=live
 if(state&&state.phase!=='waiting')return <Chapter {...live} state={state} key={state.round+state.phase} role={role} go={go}/>
 return <main className="duo-wait" aria-label="双人灵语">
  <div className="j-tools"><button className="j-tool" onClick={()=>go('home')} aria-label="回到园子"><ChevronLeft/></button><SoundButton/></div>
  <section>
   <h1>桃花共读</h1>
   <div className="duo-seats">{[role,other(role)].map(who=><div key={who}>
    <img width="64" height="64" src={media('./art/'+who+'.webp')} alt=""/>
    <b>{names[who]}</b><small>{!state||error?'连接中':state.online[who]?'已加入':'尚未加入'}</small>
   </div>)}</div>
   <p role="status">{error||(!state?'正在连接…':'等待'+names[other(role)]+'加入。两人到齐后自动开始。')}</p>
   <small>请对方也打开「双人灵语」</small>
  </section>
 </main>
}
