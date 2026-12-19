import Peer,{type DataConnection} from 'peerjs'
import type {Seat} from './publicRoom'
type Call=(input:any)=>Promise<any>
type Session={code:string;send:Call;close:()=>void}
let live:Session|undefined
function fault(message='直连中断，请两人保持页面打开后重试。',status=503){
 return Object.assign(new Error(message),{status})
}
function waitFor<T>(promise:Promise<T>,signal?:AbortSignal,limit=12000):Promise<T>{
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(fault())
  const timer=setTimeout(()=>reject(fault('直连超时，请双方用系统浏览器打开，重新邀请。')),limit)
  if(signal?.aborted)abort()
  signal?.addEventListener('abort',abort,{once:true})
  promise.then(resolve,reject).finally(()=>{
   clearTimeout(timer)
   signal?.removeEventListener('abort',abort)
  })
 })
}
async function peerId(code:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lingyu-bridge-1/'+code))
 return 'lyq-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
const unsupported='当前浏览器不支持直连，请在系统浏览器打开。'
function setup(id?:string){
 if(!window.RTCPeerConnection)throw fault(unsupported)
 const peer=id?new Peer(id):new Peer()
 const startup=new Promise<void>((resolve,reject)=>{
  peer.once('open',()=>resolve())
  peer.on('error',()=>reject(fault('直连服务暂时不可用，请稍后再试。')))
 })
 return {peer,startup}
}
function activate(next:Session){
 endDirect()
 live=next
}
export function endDirect(){
 const old=live
 live=undefined
 old?.close()
}
export async function createDirect(signal?:AbortSignal){
 const {createPeerRoom}=await import('./peerRoom.mjs')
 const run=createPeerRoom()
 const host:Seat=await run({action:'create'})
 // Cloud invitations never contain 1. A leading 1 uses an in-memory room.
 const code='1'+host.code.slice(1)
 const {peer,send}=await listen(host,code,run,signal)
 activate({code,send,close:()=>peer.destroy()})
 return {...host,code,room:'direct:'+code}
}
// The guest can reach a cloud room through its host when the guest network
// cannot reach the Worker. Only the guest's seat is accepted by this channel.
export async function serveInvitation(host:Seat,run:Call,signal:AbortSignal){
 const {peer}=await listen(host,host.code,run,signal)
 const timer=setTimeout(()=>{if(!peer.destroyed&&!peer.disconnected)peer.disconnect()},Math.max(1,host.expires-Date.now()))
 signal.addEventListener('abort',()=>{clearTimeout(timer);peer.destroy()},{once:true})
}
async function listen(host:Seat,code:string,run:Call,signal?:AbortSignal){
 const room='direct:'+code
 const {peer,startup}=setup(await peerId(code))
 const send:Call=body=>run({...body,room:host.room})
 let guest=''
 peer.on('connection',conn=>{
  conn.on('error',()=>conn.close())
  conn.on('data',async data=>{
   const {id,body}=data as any||{}
   if(!Number.isSafeInteger(id)||!body||!['join','sync','submit','again','leave','rename','gate','depart','garden','inbox','play'].includes(body.action))return
   try{
    let result
    if(body.action==='join'){
     if(body.code!==code||!body.claim)throw fault('直连邀请不匹配。',410)
     const seat=await run({action:'join',code:host.code,claim:body.claim})
     if(seat.room!==host.room||seat.role!=='b')throw fault('请重新邀请。',410)
     guest=seat.token
     result={...seat,code,room}
    }else{
     if(!guest||body.token!==guest||body.room!==room)throw fault('请重新加入直连。',403)
     result=await send(body)
    }
    if(conn.open)await conn.send({id,result})
   }catch(e){
    const err=e as Error&{status?:number}
    if(conn.open)void conn.send({id,status:err.status||503,error:err.status?err.message:'直连中断。'})
   }
  })
 })
 try{
  await waitFor(startup,signal)
  if(signal?.aborted)throw fault()
  return {peer,send}
 }catch(e){peer.destroy();throw e}
}
async function connect(code:string,signal?:AbortSignal):Promise<Session>{
 const {peer,startup}=setup()
 let counter=0
 const pending=new Map<number,{resolve:(value:any)=>void;reject:(e:Error)=>void}>()
 try{
  await waitFor(startup,signal,7000)
  const conn:DataConnection=peer.connect(await peerId(code),{reliable:true})
  const lost=()=>{
   for(const p of pending.values())p.reject(fault())
   pending.clear()
   if(live?.send===send)endDirect()
  }
  const send:Call=async body=>{
   if(!conn.open)throw fault()
   const id=++counter
   try{
    return await waitFor(new Promise((resolve,reject)=>{
     pending.set(id,{resolve,reject})
     // BinaryPack converts omitted optional values into null. Keep the same
     // JSON contract as the HTTP path, including an unset profile name.
     Promise.resolve(conn.send({id,body:JSON.parse(JSON.stringify(body))})).catch(reject)
    }),undefined,9000)
   }finally{pending.delete(id)}
  }
  conn.on('data',packet=>{
   const {id,error,status,result}=packet as any||{}
   if(error)pending.get(id)?.reject(fault(error,status))
   else pending.get(id)?.resolve(result)
  })
  conn.on('close',lost)
  conn.on('error',lost)
  await waitFor(new Promise<void>((resolve,reject)=>{
   conn.once('open',()=>resolve())
   conn.once('error',()=>reject(fault()))
   peer.on('error',()=>reject(fault('未找到直连房间，请检查码并让对方保持页面打开。')))
  }),signal)
  return {code,send,close:()=>peer.destroy()}
 }catch(e){peer.destroy();throw e}
}
export async function directCall(body:any,signal?:AbortSignal){
 const code=body.action==='join'?body.code:body.room.slice(7)
 if(!live||live.code!==code){
  if(body.action!=='join')throw fault('直连已结束，请重新邀请。',410)
  const next=await connect(code,signal)
  if(signal?.aborted){next.close();throw fault()}
  try{
   const seat=await next.send(body)
   if(signal?.aborted)throw fault()
   activate(next)
   return seat
  }catch(e){next.close();throw e}
 }
 return live.send(body)
}
