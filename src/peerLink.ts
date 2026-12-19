import Peer,{type DataConnection} from 'peerjs'
import {openRelay} from './duoRelay.mjs'
import type {Seat} from './publicRoom'
type Call=(input:any,signal?:AbortSignal)=>Promise<any>
type Session={code:string;send:Call;close:()=>void}
let live:Session|undefined
function fault(message='暂时连不上对方。请两人保持页面打开，核对同行码后再试。',status=503){
 return Object.assign(new Error(message),{status})
}
async function waitFor<T>(promise:Promise<T>,signal?:AbortSignal,limit=5000):Promise<T>{
 let abort!:()=>void
 const cancelled=new Promise<never>((_,reject)=>{abort=()=>reject(fault())})
 const timer=setTimeout(abort,limit)
 signal?.addEventListener('abort',abort,{once:true})
 if(signal?.aborted)abort()
 try{return await Promise.race([promise,cancelled])}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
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
 // A 1 denotes a host-owned room. Both transports use the same guest claim.
 const code='1'+host.code.slice(1)
 const session=await listen(host,code,run,signal)
 if(signal?.aborted){session.close();throw fault()}
 activate(session)
 return {...host,code,room:'direct:'+code}
}
export async function serveInvitation(host:Seat,run:Call,signal:AbortSignal){
 const session=await listen(host,host.code,run,signal)
 return session.refresh
}
const allowed=new Set(['sync','submit','again','leave','rename','gate','depart','garden','inbox','play'])
async function listen(host:Seat,code:string,run:Call,signal?:AbortSignal){
 const room='direct:'+code
 const ctrl=new AbortController()
 const close=()=>ctrl.abort()
 const send:Call=body=>run({...body,room:host.room})
 let guest=''
 let expiry=host.paired?Date.now()+1800000:host.expires
 let timer:ReturnType<typeof setTimeout>
 function checkExpiry(){
  const ms=expiry-Date.now()
  if(ms<=0)close()
  else timer=setTimeout(checkExpiry,ms)
 }
 async function identify(claim:string){
  if(typeof claim!=='string'||!claim||claim===host.token)throw fault('请使用对方的同行码。',403)
  const seat=await run({action:'join',code:host.code,claim})
  if(seat.room!==host.room||seat.role!=='b'||seat.token!==claim)throw fault('请重新邀请。',410)
  guest=claim
  expiry=seat.expires
  return {...seat,code,room}
 }
 // Accept only guest commands. A reloaded cloud host asks the Worker to
 // verify the existing claim before forwarding anything to that room.
 const handle:Call=async body=>{
  if(ctrl.signal.aborted)throw fault()
  if(body?.action==='join'){
   if(body.code!==code)throw fault('请核对同行码。',410)
   return identify(body.claim)
  }
  if(!allowed.has(body?.action)||body.room!==room||!body.token||body.token===host.token)
   throw fault('请重新加入。',403)
  if(!guest)await identify(body.token)
  if(body.token!==guest)throw fault('请重新加入。',403)
  const result=await send(body)
  expiry=Date.now()+1800000
  return result
 }
 async function listenPeer(){
  const id=await peerId(code)
  if(ctrl.signal.aborted)throw fault()
  const {peer,startup}=setup(id)
  ctrl.signal.addEventListener('abort',()=>peer.destroy(),{once:true})
  peer.on('connection',conn=>{
   conn.on('error',()=>conn.close())
   conn.on('data',async packet=>{
    const {id,body}=packet as any||{}
    if(!Number.isSafeInteger(id)||!body)return
    let reply
    try{reply={id,result:await handle(body)}}
    catch(e){
     const err=e as Error&{status?:number}
     reply={id,status:err.status||503,error:err.status?err.message:'同步中断。'}
    }
    if(conn.open)try{await conn.send(reply)}catch{conn.close()}
   })
  })
  try{await waitFor(startup,ctrl.signal)}
  catch(e){peer.destroy();throw e}
 }
 if(signal?.aborted)throw fault()
 signal?.addEventListener('abort',close,{once:true})
 ctrl.signal.addEventListener('abort',()=>{
  signal?.removeEventListener('abort',close)
  clearTimeout(timer)
 },{once:true})
 checkExpiry()
 // Only a real HTTPS listener or an open Peer can produce an invitation.
 // No dependency on PeerJS registration when the phone blocks WebRTC.
 const https=openRelay(code).then(relay=>{
  if(ctrl.signal.aborted)throw fault()
  relay.serve(handle,ctrl.signal)
 })
 try{
  await waitFor(Promise.any([https,listenPeer()]),ctrl.signal,5500)
  return {code,send,close,refresh(paired:boolean){
   if(ctrl.signal.aborted)return false
   if(paired)expiry=Date.now()+1800000
   return true
  }}
 }catch{close();throw fault()}
}
async function connect(code:string,signal?:AbortSignal):Promise<Session>{
 const {peer,startup}=setup()
 let counter=0
 const pending=new Map<number,{resolve:(value:any)=>void;reject:(e:Error)=>void}>()
 try{
  await waitFor(startup,signal,3000)
  const conn:DataConnection=peer.connect(await peerId(code),{reliable:true})
  const lost=()=>{
   for(const p of pending.values())p.reject(fault())
   pending.clear()
  }
  const send:Call=async (body,stop)=>{
   if(!conn.open)throw fault()
   const id=++counter
   try{
    return await waitFor(new Promise((resolve,reject)=>{
     pending.set(id,{resolve,reject})
     // BinaryPack converts omitted optional values into null. Keep the same
     // JSON contract as the HTTP path, including an unset profile name.
     Promise.resolve(conn.send({id,body:JSON.parse(JSON.stringify(body))})).catch(reject)
    }),stop,4500)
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
// Only join may race. Repeating a claim is idempotent on both backends.
// Replies containing an application error take precedence over a link error.
async function join(code:string,claim:string,signal?:AbortSignal){
 const ctrl=new AbortController()
 const cancel=()=>ctrl.abort()
 if(signal?.aborted)throw fault()
 signal?.addEventListener('abort',cancel,{once:true})
 const body={action:'join',code,claim}
 const relay=openRelay(code)
 let peer:Session|undefined
 const byPeer=async()=>{
  const link=peer=await connect(code,ctrl.signal)
  if(ctrl.signal.aborted){link.close();throw fault()}
  return {seat:await link.send(body,ctrl.signal),link}
 }
 const byHTTPS=async()=>{
  const channel=await relay
  return {seat:await channel.call(body,ctrl.signal),link:undefined}
 }
 try{
  const result=await waitFor(Promise.any([byHTTPS(),byPeer()]),ctrl.signal,8100)
  const {seat}=result
  if(signal?.aborted||seat?.token!==claim||seat?.role!=='b'||seat?.room!=='direct:'+code)throw fault()
  let link=result.link
  const send:Call=async (input,stop)=>{
   if(link){
    const current=link
    try{return await current.send(input,stop)}
    catch(e){
     if(stop?.aborted||(e as any)?.status<500)throw e
     current.close()
     link=undefined
     // Never send a move, card or letter twice on a lost acknowledgement.
     if(!['sync','inbox','garden'].includes(input.action))throw e
    }
   }
   return (await relay).call(input,stop)
  }
  const session={code,send,close:()=>link?.close()}
  activate(session)
  if(peer===link)peer=undefined
  return {seat,session}
 }catch(e){
  const business=(e as AggregateError)?.errors?.find(err=>err?.status&&err.status<500)
  throw business||fault()
 }finally{
  signal?.removeEventListener('abort',cancel)
  cancel()
  peer?.close()
 }
}
export async function directCall(body:any,signal?:AbortSignal,role?:'a'|'b'){
 if(body.action==='join')return (await join(body.code,body.claim,signal)).seat
 const code=body.room.slice(7)
 if(live&&live.code===code)return live.send(body,signal)
 // A guest can restore its seat after reload. An in-memory host cannot.
 if(role!=='b')throw fault('房间已结束，请重新邀请。',410)
 const {session}=await join(code,body.token,signal)
 return session.send(body,signal)
}
