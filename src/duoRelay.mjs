import {newClaim} from '../cloud/uuid.mjs'
// A rendezvous on ordinary HTTPS. Piping pairs one POST with one GET.
// The broker only sees opaque paths and authenticated ciphertext. The
// invitation, seat tokens and plaintext are never sent in URLs or headers.
const base='https://ppng.io/'
const text=new TextEncoder()
const decode=new TextDecoder('utf-8',{fatal:true})
const unavailable=()=>Object.assign(Error('备用线路暂时中断，请保持两边的页面打开。'),{status:503})
const closed=()=>new DOMException('已取消','AbortError')
function check(signal){
 if(signal?.aborted)throw closed()
}
function sleep(ms,signal){
 return new Promise(resolve=>{
  const done=()=>{clearTimeout(id);signal?.removeEventListener('abort',done);resolve()}
  const id=setTimeout(done,ms)
  signal?.addEventListener('abort',done,{once:true})
 })
}
// A browser can stop delivering fetch events when the phone changes networks.
// Release the queue even if aborting the request itself does not settle fetch.
async function timed(parent,limit,run){
 check(parent)
 const ctrl=new AbortController()
 let interrupt
 const cutoff=new Promise((_,reject)=>{interrupt=reject})
 const cancel=()=>{ctrl.abort();interrupt(parent?.aborted?closed():unavailable())}
 const id=setTimeout(cancel,limit)
 parent?.addEventListener('abort',cancel,{once:true})
 try{return await Promise.race([run(ctrl.signal),cutoff])}
 finally{clearTimeout(id);parent?.removeEventListener('abort',cancel);ctrl.abort()}
}
async function read(response,limit){
 if(!response.ok||Number(response.headers.get('content-length'))>limit)throw unavailable()
 if(!response.body?.getReader){
  const bytes=new Uint8Array(await response.arrayBuffer())
  if(bytes.length>limit)throw unavailable()
  return bytes
 }
 const reader=response.body.getReader()
 let size=0
 const parts=[]
 try{
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   if((size+=value.byteLength)>limit)throw unavailable()
   parts.push(value)
  }
 }finally{void reader.cancel().catch(()=>{})}
 const data=new Uint8Array(size)
 let offset=0
 for(const part of parts){data.set(part,offset);offset+=part.length}
 return data
}

export async function openRelay(code,transport=(url,init)=>fetch(url,init)){
 if(!/^[A-Z0-9]{10}$/.test(code))throw unavailable()
 const kdf=await crypto.subtle.importKey('raw',text.encode(code),'PBKDF2',false,['deriveBits'])
 const material=new Uint8Array(await crypto.subtle.deriveBits({
  name:'PBKDF2',hash:'SHA-256',salt:text.encode('lingyu/duo/relay/v1'),iterations:210000
 },kdf,512))
 const path=Array.from(material.slice(0,32),v=>v.toString(16).padStart(2,'0')).join('')
 const key=await crypto.subtle.importKey('raw',material.slice(32),'AES-GCM',false,['encrypt','decrypt'])
 material.fill(0)
 function params(iv,route){return {name:'AES-GCM',iv,additionalData:text.encode(route)}}
 const init={credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'}
 async function send(route,data,signal){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=new Uint8Array(await crypto.subtle.encrypt(params(iv,route),key,text.encode(JSON.stringify(data))))
  const body=new Uint8Array(12+cipher.length)
  body.set(iv);body.set(cipher,12)
  check(signal)
  const reply=await transport(base+route,{...init,method:'POST',signal,body})
  await read(reply,4096)
 }
 async function receive(route,signal,limit){
  const response=await transport(base+route,{...init,method:'GET',signal})
  const bytes=await read(response,limit)
  if(bytes.length<29)throw unavailable()
  const plain=await crypto.subtle.decrypt(params(bytes.slice(0,12),route),key,bytes.slice(12))
  check(signal)
  return JSON.parse(decode.decode(plain))
 }
 // Keep only a short replay window. An old upload must never replay a
 // move, create a second letter, or take over a new guest's seat.
 function serve(handler,signal){
  const seen=new Set()
  let inFlight=0
  async function respond({id,body},stop){
   if(!/^[a-f0-9-]{36}$/.test(id)||seen.has(id)||!body||inFlight>=6)return
   seen.add(id)
   if(seen.size>2048)seen.delete(seen.values().next().value)
   inFlight++
   try{
    let data
    try{data={id,result:await handler(body)}}
    catch(e){data={id,status:e?.status||503,error:e?.status?e.message:'同步中断。'}}
    await timed(stop,6500,s=>send(id,data,s))
   }finally{inFlight--}
  }
  // Reopen only the idle receive slot on a network change. Never cancel a
  // handler or a reply that may already have committed a card or a move.
  let pending
  function resume(){
   if(!globalThis.document?.hidden)pending?.abort()
  }
  globalThis.addEventListener?.('online',resume,{signal})
  globalThis.addEventListener?.('pageshow',resume,{signal})
  globalThis.document?.addEventListener('visibilitychange',resume,{signal})
  async function listen(){
   let backoff=180
   while(!signal.aborted){
    try{
     const ctrl=pending=new AbortController()
     const cancel=()=>ctrl.abort()
     signal.addEventListener('abort',cancel,{once:true})
     let request
     try{request=await timed(ctrl.signal,29000,s=>receive(path,s,240000))}
     finally{signal.removeEventListener('abort',cancel);pending=undefined}
     check(signal)
     if(!request||typeof request.id!=='string')throw unavailable()
     void respond(request,signal).catch(()=>{})
     backoff=180
    }catch{
     if(signal.aborted)return
     await sleep(backoff,signal)
     backoff=Math.min(2400,backoff*2)
    }
   }
  }
  void listen()
 }
 // Serialize outgoing packets so they can't compete for the same receive slot.
 let queue=Promise.resolve()
 function call(body,signal){
  return timed(signal,body.action==='join'?6800:8200,async stop=>{
   const id=newClaim()
   const transmit=queue.then(()=>timed(stop,8100,s=>send(path,{id,body},s)))
   queue=transmit.catch(()=>{})
   let answer
   try{
    await transmit
    const data=await receive(id,stop,2400000)
    if(data?.id!==id)throw unavailable()
    answer=data
   }catch{throw stop.aborted?closed():unavailable()}
   if(answer.error)throw Object.assign(Error(answer.error),{status:answer.status})
   return answer.result
  })
 }
 return {serve,call}
}
