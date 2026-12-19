import assert from 'node:assert/strict'
import {libraryServer} from '../api/server.mjs'
import {randomUUID} from 'node:crypto'
export const eventId=()=>randomUUID()
export function client(which){
 let cookie='',state
 const base='http://127.0.0.1:'+which.address().port
 async function send(path,init={}){
  const res=await fetch(base+path,{...init,headers:{...init.headers,cookie}})
  const header=res.headers.get('set-cookie')
  if(header)cookie=header.split(';')[0]
  return res
 }
 async function call(path,input,status=200){
  const resp=await send('/api/'+path,input===undefined?{}:{
   method:'POST',headers:{'content-type':'application/json','x-lingyu':'garden',origin:base},body:JSON.stringify(input)})
  const data=resp.status===204?null:await resp.json()
  assert.equal(resp.status,status,path+' '+(data?.error||resp.status))
  if(data&&'member' in data)state=data
  return data
 }
 const sync=()=>call('state')
 const auth=(name,mode='signup')=>call(mode,{account:'海棠'+name,name,password:'test-quiet-garden'})
 const update=(command,status=200,ticket=eventId())=>call('change',{ticket,account:state.member.uid,room:state.member.room,command},status)
 const change=(data,status,ticket)=>update({op:'room',data},status,ticket)
 const edit=(id,fields={},extra={},status)=>change({op:'change',id,fields,...extra},status)
 return {base,send,call,auth,update,change,edit,sync,get cookie(){return cookie},get state(){return state}}
}
export async function runServer(t,opts={}){
 const site=libraryServer({path:':memory:',model:false,...opts})
 const server=await site.listen()
 let closed=false
 const close=()=>{if(closed)return;closed=true;server.close();server.closeAllConnections();site.close()}
 t.after(close)
 return {server,site,close,a:client(server),b:client(server),c:client(server)}
}
export async function room(t,opts){
 const result=await runServer(t,opts)
 const {a,b}=result
 await Promise.all([a.auth('满'),b.auth('舟')])
 const inv=await a.call('invite',{})
 await b.call('join',{code:inv.code})
 await a.sync()
 return {...result,inv}
}
export const word=(text,shared=true)=>({id:eventId(),label:'刚才的理解',time:Date.now(),shared,text})
export const cannotRead=(data,pattern)=>assert.doesNotMatch(JSON.stringify(data),pattern)

