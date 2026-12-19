import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,X} from 'lucide-react'
import {api,publicVisit,refresh,useLive} from './connected'
import {publicCall} from './publicRoom'
import {chapters,quiet,SoundButton,Stage} from './Journey'
import {LeafPainting} from './LeafPainting'
import {media} from './media'
import {names as localNames,other,uid,type Props,type Role} from './shared'
import Voice from './Voice'
import './duo.css'

const names=publicVisit?{a:'小满',b:'云舟'}:localNames
type Answer='event'|'root'|'light'
type Phase=Answer|'tide'|'waiting'|'done'
type Round={
 round:string; phase:Phase
 online:Record<Role,boolean>; submitted:Record<Role,boolean>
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
 useEffect(()=>{
  if(!room||expired)return
  let session=uid(),timer=0,active=true,busy=false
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
    const body={room,session,action,round:snapshot?.round,phase:snapshot?.phase,text}
    const result=token?await publicCall<Round>({...body,token},ctrl.signal):await api<Round>('duo',body,ctrl.signal)
    if(!ctrl.signal.aborted){setState(result);report('')}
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
 return {state,error,sending,expired,send:(snapshot:Round,text?:string)=>send.current(snapshot,text)}
}

function TwoCards({state,role,field}:{state:Round;role:Role;field:Answer}){
 return <div className="duo-pair">
  {([role,other(role)] as const).map(who=><article key={who}>
   <small><img alt="" src={media('./art/'+who+'.webp')}/>{names[who]}{who===role?' · 我':''}</small>
   <p>{(who===role?state.mine:state.peer)[field]}</p>
  </article>)}
 </div>
}

type Live=ReturnType<typeof useRound>
export function Chapter({state,role,go,send,sending,error,newRoom}:{state:Round;newRoom?:()=>void}&Pick<Props,'role'|'go'>&Omit<Live,'state'>){
 const [text,write]=useState('')
 const {phase,online,submitted}=state
 const done=phase==='done',index=phase==='waiting'?0:steps[phase]
 const [playing,play]=useState(()=>!done&&!quiet()&&!submitted[role])
 const focus=useRef<HTMLDivElement>(null)
 const peer=other(role),both=online.a&&online.b&&!error
 const sent=submitted[role]
 const input=phase==='event'||phase==='root'||phase==='light'?phase:null
 const prompt=input&&prompts[input]
 const status=error||(!both?'等'+names[peer]+'回到共读页，进度会保留。':
  sent?'等'+names[peer]+(done?'确认再读一次。':phase==='tide'?'读完。':'写好。'):
  submitted[peer]?names[peer]+(done?'想再读一次。':phase==='tide'?'已读完。':'已写好。'):'')
 const leave=()=>go('home')
 useLayoutEffect(()=>{if(!playing)focus.current?.focus({preventScroll:true})},[playing])
 useEffect(()=>{
  if(playing)return
  const back=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('.speech.expanded'))leave()}
  window.addEventListener('keydown',back)
  return ()=>window.removeEventListener('keydown',back)
 },[playing,go])
 if(playing)return <Stage first={index} complete={()=>play(false)} leave={leave}/>
 const chapter=chapters[index]
 return <main className="journey duo" aria-label="桃花共读" data-phase={phase}>
  <div className="j-shade">
   <div className={'j-focus lypair j-edit j-'+index} ref={focus} tabIndex={-1} role="group" aria-labelledby="duo-title">
    <div className="j-front">
     <LeafPainting name={chapter.name} onReplay={done?undefined:()=>play(true)}/>
     <div className="j-heading">
      <div className="j-name"><h1 id="duo-title">{chapter.name}</h1><span className="j-seal" aria-hidden="true">{'壹贰叁肆'[index]}</span></div>
      <p>{done?'桥灯已亮':chapter.sub}</p>
     </div>
    </div>
    <div className="duo-tools"><SoundButton/><button onClick={leave} aria-label="退出共读"><X size={19}/></button></div>
    <div className="j-inside">
     <div className="duo-progress" role="group" aria-label="共读进度">{chapters.map((c,i)=>
      <span key={c.name} aria-current={i===index?'step':undefined}>{c.name}</span>)}</div>
     <div className="one-thought">
      {done?<><h2>留给彼此的话</h2>
       <TwoCards state={state} role={role} field="light"/>
       <div className="duo-reward"><strong>共读奖励 · 游园</strong><span>围炉、归舟、赠玉、重逢，还有一起玩和桥边抽题。</span></div>
      </>:phase==='tide'?<>
       <h2>同一件事，两个人的记忆</h2>
       <TwoCards state={state} role={role} field="event"/>
      </>:input&&prompt&&<>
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
      {(!done||sent||submitted[peer])&&<div className="duo-status" role="status">{status}</div>}
      <div className="actions">
       {done?<><button className="btn primary" onClick={()=>go('visits','reward')}>去游园<ChevronRight size={18}/></button>
        {both&&!sent&&<button className="btn" disabled={sending} onClick={()=>send(state)}>再读一次</button>}</>:
        !sent&&<button className="btn primary" disabled={!both||sending||!!input&&!text.trim()} onClick={()=>send(state,input?text.trim():undefined)}>
         {sending?'正在同步…':prompt?prompt[3]:'下一步'}<ChevronRight size={18}/>
        </button>}
       {newRoom&&(done||!both)&&<button className="btn ghost" disabled={sending} onClick={newRoom}>另开共读</button>}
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
