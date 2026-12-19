import {newClaim} from '../cloud/uuid.mjs'
import {localNames,localRole,other,type Role} from './shared'
const site='https://le3334515-tech.github.io/lingyu-bridge/'
const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/duo'
export const publicInvite=(code='')=>site+(code?'?v=1511b#duo/'+encodeURIComponent(code):'#duo')
export function canUseBackup(){
 return !!window.crypto?.subtle&&typeof TextEncoder!=='undefined'&&typeof window.fetch==='function'
}
// Start without an OPTIONS preflight. Retry compatible operations using
// the legacy JSON transport only after a read-only check of the same service.
let preferJSON=false
let viaHost:string|undefined
const pendingJoin='lingyu.join.pending.v1'
let pending:{code:string;claim:string;until:number}|undefined

function claimFor(code:string){
 if(!pending)try{pending=JSON.parse(sessionStorage.getItem(pendingJoin)||'null')}catch{}
 if(!pending||pending.code!==code||pending.until<=Date.now()){
  pending={code,claim:newClaim(),until:Date.now()+30*60*1000}
  try{sessionStorage.setItem(pendingJoin,JSON.stringify(pending))}catch{}
 }
 return pending.claim
}
function forgetClaim(claim?:string){
 if(!claim||pending?.claim!==claim)return
 pending=undefined
 try{sessionStorage.removeItem(pendingJoin)}catch{}
}

type RoomError=Error&{status?:number}
async function send(json:boolean,payload:string|undefined,signal:AbortSignal|undefined,keepalive:boolean,ms:number){
 if(signal?.aborted||ms<=0)throw Error('请求已取消。')
 const ctrl=new AbortController()
 async function request(){
  // Simple cross-origin requests also work on mobile networks that drop OPTIONS.
  const init:RequestInit={credentials:'omit',redirect:'error',signal:ctrl.signal}
  const response=payload===undefined
   ?await fetch(endpoint+'?health=1',{...init,method:'GET',cache:'no-store'})
   :await fetch(endpoint,{...init,method:'POST',headers:{'Content-Type':json?'application/json':'text/plain;charset=UTF-8'},body:payload,keepalive})
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error()
  const data=await response.json()
  if(!response.ok){
   if(response.status>=500||!data?.error)throw Error()
   throw Object.assign(Error(data.error),{status:response.status})
  }
  return data
 }
 // Some mobile WebViews never settle an aborted fetch or response body.
 // Release the UI on cancellation even when the underlying request lingers.
 let abort!:()=>void
 const stopped=new Promise<never>((_,reject)=>{
  abort=()=>{reject(Error('请求已取消。'));ctrl.abort()}
 })
 signal?.addEventListener('abort',abort,{once:true})
 const timer=window.setTimeout(abort,ms)
 try{
  return await Promise.race([request(),stopped])
 }finally{
  window.clearTimeout(timer)
  signal?.removeEventListener('abort',abort)
 }
}

export async function publicCall<T>(body:object,signal?:AbortSignal,keepalive=false):Promise<T>{
 const {action,code,room,token}=body as {action:string;code?:string;room?:string;token?:string}
 const claim=action==='join'&&code?claimFor(code):undefined
 const input=claim?{...body,claim}:body
 const seat=room?publicSeat():undefined
 if(room?.startsWith('direct:')){
  // Never treat a missing host as a guest or send its credential to a relay.
  if(!token||!seat||seat.room!==room||seat.token!==token||!['a','b'].includes(seat.role))
   throw Object.assign(Error('房间已失效，请重新邀请。'),{status:410})
  return (await import('./peerLink')).directCall(input,signal,seat.role)
 }
 if(action==='join'&&code?.startsWith('1')){
  const result=await (await import('./peerLink')).directCall(input,signal)
  if(!signal?.aborted)forgetClaim(claim)
  return result as T
 }
 // A paired host can reload directly into the garden without mounting Lobby.
 if(!keepalive&&seat&&seat.room===room&&seat.token===token)listenForPartner(seat)
 // If only the guest loses access to the cloud, keep its existing seat.
 // Do not forward the host's token or create a second room.
 const guest=seat&&seat.role==='b'&&seat.room===room&&seat.token===token&&canUseBackup()?seat:undefined
 const proxy=async (guest:Seat)=>{
  const {directCall}=await import('./peerLink')
  return directCall({...input,room:'direct:'+guest.code},signal,'b') as Promise<T>
 }
 const poll=['sync','garden','inbox'].includes(action)
 const forwarded=guest&&viaHost===guest.room
 if(guest&&forwarded){
  try{return await proxy(guest)}
  catch(err){
   if(signal?.aborted||!poll||keepalive||((err as RoomError).status??503)<500)throw err
   viaHost=undefined
  }
 }
 const payload=JSON.stringify(input)
 const primary=preferJSON
 const other=!primary
 const repeatable=['create','join','sync','inbox','garden'].includes(action)
 const inviting=action==='create'||action==='join'
 const deadline=Date.now()+(inviting?5000:7000)
 const submit=async(json:boolean,ms:number)=>{
  const result=await send(json,payload,signal,keepalive,ms)
  if(signal?.aborted)throw Error('请求已取消。')
  forgetClaim(claim)
  return result as T
 }
 try{
  return await submit(primary,inviting?2800:repeatable?4000:12000)
 }catch(error){
  if(signal?.aborted||(error as RoomError).status||keepalive)throw error
  try{
   // Check the alternate without disclosing a room, code or message.
   const health=await send(other,undefined,signal,false,Math.min(1000,deadline-Date.now()))
   if(signal?.aborted||health?.ok!==true||health?.service!=='lingyu-duo'||health?.version!==2)throw Error()
   preferJSON=other
   // Never replay a game move, letter or other non-idempotent write.
   if(repeatable)return await submit(other,deadline-Date.now())
  }catch(retry){
   if(signal?.aborted||(retry as RoomError).status)throw retry
  }
  if(!signal?.aborted&&canUseBackup()&&action==='join'&&claim){
   const result=await (await import('./peerLink')).directCall(input,signal)
   if(!signal?.aborted)forgetClaim(claim)
   return result as T
  }
  if(!signal?.aborted&&guest&&poll&&!forwarded){
   const result=await proxy(guest)
   if(!signal?.aborted&&publicSeat()?.room===guest.room)viaHost=guest.room
   return result
  }
  throw Error('共读连接中断，请稍后重试。')
 }
}
export type Seat={room:string;token:string;role:Role;code:string;expires:number;paired?:boolean;device?:Role}
// A visitor can be seat B while using local profile A. Old two-name presets
// were explicitly local-only. Never send them without a new save by the owner.
export function sharedNickname(){
 const owner=publicSeat()?.device??localRole(),name=localNames()[owner]
 try{if(localStorage.getItem('lingyu.sharedName.v1.'+owner)===name)return name}catch{}
}
const storage='lingyu.publicDuo.v1'
// Keep the original session key for its owner. A local role is independent
// of the seat assigned by an invitation (both visitors can be local A).
const second=storage+'.second'
const firstDevice:Role=(()=>{
 try{
  const first=JSON.parse(sessionStorage.getItem(storage)||'null')
  if(first?.device)return first.device
  const alternate=JSON.parse(sessionStorage.getItem(second)||'null')
  if(alternate?.device)return other(alternate.device)
 }catch{}
 return localRole()
})()
const seatKey=(device:Role)=>device===firstDevice?storage:second
let volatile:Seat|undefined
let listener:{room:string;ctrl:AbortController;refresh?:(paired:boolean)=>boolean}|undefined
export function listenForPartner(seat?:Seat){
 if(!canUseBackup()||!seat||seat.role!=='a'||seat.room.startsWith('direct:')||
    (!seat.paired&&seat.expires<=Date.now()))return
 if(listener?.room===seat.room&&listener.refresh?.(!!seat.paired)!==false)return
 listener?.ctrl.abort()
 const ctrl=new AbortController()
 listener={room:seat.room,ctrl}
 // Never pass the host's token to the visitor. The Worker enforces one
 // guest, validates each command, and controls which cards are revealed.
 void import('./peerLink').then(m=>m.serveInvitation(seat,async body=>{
  const payload=JSON.stringify(body)
  if(payload.length>225000)throw Object.assign(Error('内容过长。'),{status:413})
  return send(preferJSON,payload,ctrl.signal,false,5000)
 },ctrl.signal)).then(refresh=>{
  if(listener?.ctrl===ctrl)listener.refresh=refresh
 }).catch(()=>{if(listener?.ctrl===ctrl)listener=undefined})
}
export function rememberSeat(value?:Seat){
 if(listener&&listener.room!==value?.room){listener.ctrl.abort();listener=undefined}
 if(volatile&&volatile.room!==value?.room){
  if((viaHost||volatile.room.startsWith('direct:'))&&!value?.room.startsWith('direct:'))void import('./peerLink').then(m=>m.endDirect())
  viaHost=undefined
 }
 if(value&&!value.device)value={...value,device:localRole()}
 volatile=value
 try{
  const key=seatKey(value?.device??localRole())
  // The host's in-memory room survives navigation, but not a document reload.
  if(value&&!(value.role==='a'&&value.room.startsWith('direct:')))sessionStorage.setItem(key,JSON.stringify(value))
  else sessionStorage.removeItem(key)
 }catch{}
}
export function publicSeat():Seat|undefined{
 const device=localRole()
 if(volatile?.device===device)return volatile
 try{
  const key=seatKey(device)
  const seat=JSON.parse(sessionStorage.getItem(key)||'null')
  if(seat?.device&&seat.device!==device)return
  if(seat?.role==='a'&&seat.room?.startsWith('direct:')){
   sessionStorage.removeItem(key)
   return
  }
  if(seat?.room&&seat.token&&['a','b'].includes(seat.role)&&/^[A-Z0-9]{10}$/.test(seat.code)){
   volatile={...seat,device}
   return volatile
  }
 }catch{}
}
