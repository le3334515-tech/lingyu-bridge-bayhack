import {localNames,localRole,type Role} from './shared'
const site='https://le3334515-tech.github.io/lingyu-bridge/'
const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/duo'
export const publicInvite=(code='')=>site+'#duo'+(code?'/'+encodeURIComponent(code):'')
// Start without an OPTIONS preflight. Retry compatible operations using
// the legacy JSON transport only after a read-only check of the same service.
let preferJSON=false
const pendingJoin='lingyu.join.pending.v1'
let pending:{code:string;claim:string;until:number}|undefined

function newClaim(){
 if(crypto.randomUUID)return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=bytes[6]&15|64
 bytes[8]=bytes[8]&63|128
 return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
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
 const ctrl=new AbortController()
 const abort=()=>ctrl.abort()
 if(signal?.aborted)throw Error('请求已取消。')
 signal?.addEventListener('abort',abort,{once:true})
 const timer=window.setTimeout(abort,ms)
 try{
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
 }finally{
  window.clearTimeout(timer)
  signal?.removeEventListener('abort',abort)
 }
}

export async function publicCall<T>(body:object,signal?:AbortSignal,keepalive=false):Promise<T>{
 const {action,code}=body as {action:string;code?:string}
 const claim=action==='join'&&code?claimFor(code):undefined
 const input=claim?{...body,claim}:body
 if(action==='join'&&code?.startsWith('1')||(body as {room?:string}).room?.startsWith('direct:')){
  const result=await (await import('./peerLink')).directCall(input,signal)
  if(!signal?.aborted)forgetClaim(claim)
  return result as T
 }
 const payload=JSON.stringify(input)
 const primary=preferJSON
 const other=!primary
 const repeatable=['create','join','sync','inbox','garden'].includes(action)
 const submit=async(json:boolean,ms:number)=>{
  const result=await send(json,payload,signal,keepalive,ms)
  if(signal?.aborted)throw Error('请求已取消。')
  forgetClaim(claim)
  return result as T
 }
 try{
  return await submit(primary,repeatable?4500:12000)
 }catch(error){
  if(signal?.aborted||(error as RoomError).status||keepalive)throw error
  try{
   // Check the alternate without disclosing a room, code or message.
   const health=await send(other,undefined,signal,false,1700)
   if(signal?.aborted||health?.ok!==true||health?.service!=='lingyu-duo'||health?.version!==2)throw Error()
   preferJSON=other
   // Never replay a game move, letter or other non-idempotent write.
   if(repeatable)return await submit(other,7000)
  }catch(retry){
   if(signal?.aborted||(retry as RoomError).status)throw retry
  }
  if(!signal?.aborted&&window.RTCPeerConnection&&action==='join'&&claim){
   const result=await (await import('./peerLink')).directCall(input,signal)
   if(!signal?.aborted)forgetClaim(claim)
   return result as T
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
let volatile:Seat|undefined
let listener:{room:string;ctrl:AbortController}|undefined
export function listenForPartner(seat?:Seat){
 if(!window.RTCPeerConnection||!seat||seat.role!=='a'||seat.room.startsWith('direct:')||seat.paired||
    seat.expires<=Date.now()||listener?.room===seat.room)return
 listener?.ctrl.abort()
 const ctrl=new AbortController()
 listener={room:seat.room,ctrl}
 // Never pass the host's token to the visitor. The Worker enforces one
 // guest, validates each command, and controls which cards are revealed.
 void import('./peerLink').then(m=>m.serveInvitation(seat,async body=>{
  const payload=JSON.stringify(body)
  if(payload.length>225000)throw Object.assign(Error('内容过长。'),{status:413})
  return send(preferJSON,payload,ctrl.signal,false,8000)
 },ctrl.signal)).catch(()=>{if(listener?.ctrl===ctrl)listener=undefined})
}
export function rememberSeat(value?:Seat){
 if(listener&&listener.room!==value?.room){listener.ctrl.abort();listener=undefined}
 if(volatile?.room.startsWith('direct:')&&value?.room!==volatile.room&&!value?.room.startsWith('direct:'))void import('./peerLink').then(m=>m.endDirect())
 if(value&&!value.device)value={...value,device:localRole()}
 volatile=value
 try{
  if(value)sessionStorage.setItem(storage,JSON.stringify(value))
  else sessionStorage.removeItem(storage)
 }catch{}
}
export function publicSeat():Seat|undefined{
 if(volatile)return volatile
 try{
  const seat=JSON.parse(sessionStorage.getItem(storage)||'null')
  if(seat?.room&&seat.token&&['a','b'].includes(seat.role)&&/^[A-Z0-9]{10}$/.test(seat.code))return seat
 }catch{}
}
