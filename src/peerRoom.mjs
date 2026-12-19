import {roomWorker as worker} from '../cloud/worker.mjs'

const failure=(message,status)=>Object.assign(new Error(message),{status})
const result=changes=>({meta:{changes}})

// One in-memory row per host. Only the worker constructs statements. All
// writes replace the row synchronously so concurrent readers keep a snapshot.
function roomDB(){
 let row=null
 function first(sql,args){
  if(sql==='SELECT * FROM reading_rooms WHERE room=?')return row?.room===args[0]?{...row}:null
  if(sql.startsWith('UPDATE reading_rooms SET second_key=')){
   const [key,expires,code,now,excluded]=args
   if(!row||row.code!==code||row.expires<=now||row.second_key!==null||row.first_key===excluded)return null
   row={...row,second_key:key,expires,revision:row.revision+1}
   return {room:row.room,expires}
  }
  if(sql.startsWith('SELECT room,expires FROM reading_rooms WHERE code=')){
   const [code,key,now]=args
   if(!row||row.code!==code||row.second_key!==key||row.expires<=now)return null
   return {room:row.room,expires:row.expires}
  }
  throw Error('Unsupported room query')
 }
 function run(sql,args){
  if(sql.startsWith('DELETE FROM reading_rooms WHERE room IN')||sql==='DELETE FROM reading_rooms WHERE room=? AND expires<=?'){
   const [id,now]=args.length===1?[row?.room,args[0]]:args
   if(!row||row.room!==id||row.expires>now)return result(0)
   row=null
  }else if(sql.startsWith('INSERT INTO reading_rooms(')){
   if(row)throw failure('直连房间已创建。',409)
   const [room,code,first_key,expires,game]=args
   row={room,code,first_key,second_key:null,expires,game,revision:0}
  }else if(sql.startsWith('UPDATE reading_rooms SET game=')){
   const [game,expires,room,revision]=args
   if(!row||row.room!==room||row.revision!==revision)return result(0)
   row={...row,game,expires,revision:revision+1}
  }else throw Error('Unsupported room update')
  return result(1)
 }
 return {
  prepare(sql){
   return {bind:(...args)=>({first:()=>first(sql,args),run:()=>run(sql,args)})}
  },
  batch(statements){
   const previous=row
   try{return statements.map(statement=>statement.run())}
   catch(error){row=previous;throw error}
  }
 }
}

export function createPeerRoom(){
 const DB=roomDB()
 return async body=>{
  let payload
  try{payload=JSON.stringify(body)}catch{throw failure('输入无效。',400)}
  // Pass the request directly to the worker. No network or persistent storage.
  const request=new Request('https://peer.invalid/api/duo',{
   method:'POST',headers:{'Content-Type':'application/json'},body:payload
  })
  const response=await worker.fetch(request,{DB})
  const value=await response.json()
  if(!response.ok)throw failure(value.error||'请稍后重试。',response.status)
  return value
 }
}
