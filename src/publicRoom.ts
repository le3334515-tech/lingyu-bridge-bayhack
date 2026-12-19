import {localNames,localRole,type Role} from './shared'
const site='https://le3334515-tech.github.io/lingyu-bridge/'
const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/duo'
export const publicInvite=(code='')=>site+'#duo'+(code?'/'+encodeURIComponent(code):'')
export async function publicCall<T>(body:object,signal?:AbortSignal,keepalive=false):Promise<T>{
 const ctrl=new AbortController()
 const abort=()=>ctrl.abort()
 if(signal?.aborted)abort()
 signal?.addEventListener('abort',abort,{once:true})
 const timer=window.setTimeout(abort,12000)
 try{
  const response=await fetch(endpoint,{method:'POST',credentials:'omit',keepalive,
   headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify(body)})
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error()
  const data=await response.json()
  if(!response.ok)throw Object.assign(Error(data.error||'请稍后重试。'),{status:response.status})
  return data as T
 }catch(err){
  if(signal?.aborted||(err as {status?:number})?.status)throw err
  throw Error('暂时连不上公网共读，请检查网络后重试。')
 }finally{
  window.clearTimeout(timer)
  signal?.removeEventListener('abort',abort)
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
export function rememberSeat(value?:Seat){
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
