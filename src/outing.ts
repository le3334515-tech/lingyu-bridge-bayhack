import {useEffect,useRef,useState} from 'react'
import {api,live,publicVisit} from './connected'
import {publicCall,publicSeat} from './publicRoom'
import {uid,type Role} from './shared'

export type Destination='daily'|'hearth'|'boat'|'jade'|'meet'|'letters'|'album'|'lights'
type Outing={
 at:Record<Role,boolean>; stamp?:string; die?:number; chooser?:Role; choice?:Destination
}
type Gate={round:string;phase:string;submitted:Record<Role,boolean>;outing:Outing}
const route=(place:Destination)=>place==='daily'?'daily/new':
 ['letters','album','lights'].includes(place)?place:'visits/'+place

// Track only navigation metadata. A letter, an album or a draft must never
// be sent to the other device merely because the pair went there together.
const tripKey='lingyu.outing.v1'
type Trip={place:Destination;room:string;chooser:Role;before:string[]}
function remember(value?:Trip){
 try{
  if(value)sessionStorage.setItem(tripKey,JSON.stringify(value))
  else sessionStorage.removeItem(tripKey)
 }catch{}
 trip=value
}
let trip:Trip|undefined
try{trip=JSON.parse(sessionStorage.getItem(tripKey)||'null')||undefined}catch{}
export function lastTrip(place?:string){
 if(trip?.room&&live().member?.room===trip.room&&trip.place===place&&Array.isArray(trip.before))return trip
}
export function useOuting(room:string|undefined,reduced:boolean){
 const [gate,set]=useState<Gate>()
 const [pending,busy]=useState(false)
 const [error,report]=useState('')
 const [shown,reveal]=useState('')
 const send=useRef<(choice?:Destination)=>void>(()=>{})
 const token=publicVisit?publicSeat()?.token:undefined
 useEffect(()=>{
  remember()
  if(!room)return
  const home=room
  const initial=live().visits
  let session=uid(),round:string|undefined,active=false,sending=false
  let timer=0,animation=0,stamp='',readyAt=0,ack=false
  let controller:AbortController|undefined
  function depart(receipt?:string){
   const body={action:'depart',room,session,round,stamp:receipt}
   if(token)return publicCall({...body,token},undefined,true)
   return fetch('/api/duo',{method:'POST',credentials:'same-origin',keepalive:true,
    headers:{'content-type':'application/json','x-lingyu':'garden'},
    body:JSON.stringify(body)}).then(r=>{if(!r.ok)throw Error('正在重新同步…')})
  }
  async function poll(choice?:Destination){
   if(!active||sending)return
   clearTimeout(timer)
   controller?.abort()
   const ctrl=controller=new AbortController()
   if(choice){sending=true;busy(true)}
   let again=true
   try{
    const body={action:'gate',room,session,round,...(choice?{choice,stamp}:{})}
    const data=token?await publicCall<Gate>({...body,token},ctrl.signal):await api<Gate>('duo',body,ctrl.signal)
    if(!active||ctrl.signal.aborted)return
    round=data.round
    set(data);report('')
    if(data.phase!=='done'){again=false;return}
    const out=data.outing
    if(out.stamp&&stamp!==out.stamp){
     stamp=out.stamp
     clearTimeout(animation)
     readyAt=Date.now()+(reduced?0:1250)
     if(reduced)reveal(stamp)
     else animation=window.setTimeout(()=>reveal(stamp),1000)
    }
    if(out.choice&&out.chooser&&out.stamp){
     sending=true;busy(true)
     // The slower browser may receive the result and the choice in one poll.
     if(Date.now()<readyAt){
      again=false;sending=false
      timer=window.setTimeout(()=>void poll(),readyAt-Date.now())
      return
     }
     try{await depart(out.stamp)}
     catch(e){
      if(ctrl.signal.aborted)return
      // The receipt may already have reached the server. Repeat the same
      // acknowledgement instead of taking a new seat in the next roll.
      await depart(out.stamp)
     }
     if(!active||ctrl.signal.aborted)return
     ack=true;again=false
     const before=out.choice==='daily'?live().stories.map(s=>s.id):initial.filter(v=>v.kind===out.choice).map(v=>v.id)
     remember({room:home,place:out.choice,chooser:out.chooser,before})
     location.hash=route(out.choice)
    }
   }catch(e){
    if(ctrl.signal.aborted)return
    if((e as {status?:number}).status===409){round=undefined;session=uid()}
    report((e as Error).message||'正在重新同步…')
   }finally{
    if(active&&!ctrl.signal.aborted&&again){
     sending=false;busy(false)
     timer=window.setTimeout(()=>void poll(),1250)
    }
   }
  }
  function leave(){
   if(!active)return
   active=false;controller?.abort();clearTimeout(timer);clearTimeout(animation)
   if(!ack)void depart().catch(()=>{})
  }
  function resume(){
   if(document.hidden){leave();return}
   if(!active){
    active=true;session=uid();sending=false;stamp='';ack=false
    set(undefined);busy(false);reveal('')
   }
   void poll()
  }
  send.current=poll
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('online',resume)
  window.addEventListener('pageshow',resume)
  window.addEventListener('pagehide',leave)
  resume()
  return ()=>{
   document.removeEventListener('visibilitychange',resume)
   window.removeEventListener('online',resume)
   window.removeEventListener('pageshow',resume)
   window.removeEventListener('pagehide',leave)
   leave()
  }
 },[room,token,reduced])
 const roll=gate?.phase==='done'?gate.outing:undefined
 return {gate,roll,free:!room||!!gate&&!roll,rolling:!!roll?.stamp&&roll.stamp!==shown&&!reduced,
  pending,error,choose:(d:Destination)=>send.current(d)}
}
