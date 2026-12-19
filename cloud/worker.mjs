import {newClaim} from './uuid.mjs'
// Anonymous rooms share a seat for reading and garden activities.
import {portraitRequest} from './portrait.mjs'
import {gardenInbox,updateGarden} from './garden.mjs'
import {gate,leaveOuting,outingView} from '../api/outing.mjs'

const encoder=new TextEncoder()
// Leave space in the row for future reading rounds, presence and D1 metadata.
const maxPlayBytes=225000,maxRoomBytes=1750000
const web='https://le3334515-tech.github.io/lingyu-bridge/'
const webOrigin=new URL(web).origin
const claimPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>letters[n%32]).join('')
const digest=async value=>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
const idle=30*60*1000,invite=10*60*1000,lapse=12000
const next={event:'tide',tide:'root',root:'light',light:'done'}
const empty=()=>({a:false,b:false})
const fresh=()=>({round:newClaim(),phase:'waiting',submitted:empty(),answers:{a:{},b:{}},tabs:{}})
function check(ok,message='请先同步后重试。',status=409){
 if(!ok)throw Object.assign(new Error(message),{status})
}
function update(game,role,input,now){
 const {action,session}=input,peer=role==='a'?'b':'a'
 if(action==='gate'||action==='depart')return gate(game,role,input,now)
 check(typeof session==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(session),'请重新进入共读。',400)
 const tab=game.tabs[role]
 const signal=input.writing!==undefined
 check(!signal||action==='sync'&&typeof input.writing==='boolean','书写状态无效。',400)
 if(action==='sync'){
  check(input.text===undefined&&input.draft===undefined,'同步状态无需正文。',400)
  if(!signal||input.round===game.round&&input.phase==='event'&&game.phase==='event'){
   // Persist changes immediately, but keep throttling unchanged heartbeats.
   const writing=input.writing&&!game.submitted[role]?game.round:undefined
   if(!tab||tab.id!==session||tab.writing!==writing||now-tab.at>=4000)game.tabs[role]={id:session,at:now,writing}
  }
 }
 if(action==='leave'&&tab?.id===session){
  delete game.tabs[role]
  if(game.phase==='done')game.submitted[role]=false
 }
 const online=empty()
 for(const who of ['a','b'])online[who]=now-game.tabs[who]?.at<lapse
 if(action==='sync'&&online.a&&online.b&&game.phase==='waiting')game.phase='event'
 if(action==='submit'||action==='again'){
  check(tab?.id===session&&online[role]&&(action==='again'||online.a&&online.b),'请等两人回到共读页。')
  check(input.round===game.round&&(input.phase===game.phase||action==='again'&&input.phase===undefined))
  const {phase,answers,submitted}=game
  if(action==='again'){
   check(phase==='done')
   leaveOuting(game,role,now)
  }
  else{
   check(next[phase])
   if(phase==='tide')check(!input.text,'听潮只需确认读完。',400)
   else{
    const text=typeof input.text==='string'&&input.text.trim()
    check(text&&text.length<=500,'请写下 1 至 500 个字。',400)
    check(!submitted[role]||answers[role][phase]===text,'已提交，请等待对方。')
    answers[role][phase]=text
   }
  }
  tab.at=now
  delete tab.writing
  submitted[role]=true
  if(submitted.a&&submitted.b){
   if(action==='again'){
    delete game.outing
    Object.assign(game,fresh(),{tabs:game.tabs,phase:'event'})
   }
   else{game.phase=next[phase];game.submitted=empty()}
  }
 }
 const writing=empty()
 if(game.phase==='event')for(const who of ['a','b']){
  writing[who]=online[who]&&!game.submitted[who]&&game.tabs[who].writing===game.round
 }
 const mine=game.answers[role],revealed={}
 for(const key of Object.keys(mine))if(game.answers[peer][key])revealed[key]=game.answers[peer][key]
 return {phase:game.phase,round:game.round,submitted:game.submitted,online,writing,mine,peer:revealed,
  ...(game.phase==='done'?{outing:outingView(game,role,now)}:{})}
}
async function run(db,input){
 const now=Date.now(),action=input?.action
 const sql=(s,...args)=>db.prepare(s).bind(...args)
 check(input?.claim===undefined||action==='join'&&typeof input.claim==='string'&&claimPattern.test(input.claim),'加入凭据无效，请重新加入。',400)
 if(action==='create'){
  const room=newClaim(),token=newClaim(),key=await digest(token),pin=code(),expires=now+invite
  await db.batch([
   sql('DELETE FROM reading_rooms WHERE room IN (SELECT room FROM reading_rooms WHERE expires<=? LIMIT 100)',now),
   sql('INSERT INTO reading_rooms(room,code,first_key,expires,game) VALUES(?,?,?,?,?)',room,pin,key,expires,JSON.stringify(fresh()))
  ])
  return {room,code:pin,token,expires,role:'a'}
 }
 if(action==='join'){
  const pin=input.code,token=input.claim??newClaim()
  check(typeof pin==='string'&&/^[A-Z0-9]{10}$/.test(pin),'请输入十位同行码。',400)
  const key=await digest(token)
  let row=await sql('UPDATE reading_rooms SET second_key=?,expires=?,revision=revision+1 WHERE code=? AND expires>? AND second_key IS NULL AND first_key<>? RETURNING room,expires',key,now+idle,pin,now,key).first()
  // A lost reply can be recovered only with the original seat secret. A retry
  // never replaces the other reader or extends the lifetime of an idle room.
  if(!row&&input.claim)row=await sql('SELECT room,expires FROM reading_rooms WHERE code=? AND second_key=? AND expires>?',pin,key,now).first()
  check(row,'同行码已使用或已过期，请对方重新邀请。',410)
  return {room:row.room,code:pin,token,expires:row.expires,role:'b'}
 }
 const inbox=action==='inbox'
 const inGarden=inbox||action==='garden'||action==='play'
 check(inGarden||['sync','submit','again','leave','gate','depart','rename'].includes(action),'操作无效。',400)
 const {room,token}=input
 check(typeof room==='string'&&room.length===36&&typeof token==='string'&&token.length===36,'请重新加入。',401)
 const key=await digest(token)
 // Compare-and-swap keeps simultaneous arrivals and submissions from losing a side.
 for(let retry=0;retry<5;retry++){
  const row=await sql('SELECT * FROM reading_rooms WHERE room=?',room).first()
  check(row,'本次共读已结束，请重新邀请。',410)
  const role=row.first_key===key?'a':row.second_key===key?'b':null
  check(role,'请重新加入。',403)
  if(row.expires<=now){
   if(!inbox)await sql('DELETE FROM reading_rooms WHERE room=? AND expires<=?',room,now).run()
   check(false,'本次共读已过期，请重新邀请。',410)
  }
  if(inGarden||action==='gate'||action==='depart')check(row.second_key,'请先邀请另一人加入。',409)
  const game=JSON.parse(row.game)
  // Seat ownership comes from the room token. A late heartbeat can only
  // introduce a name once, never undo a newer explicit rename.
  if(action==='rename'||action==='sync'&&input.name!==undefined&&!game.nicknames?.[role]){
   const name=typeof input.name==='string'?input.name.trim():''
   check(/^[\p{L}\p{N}·_-]{1,8}$/u.test(name),'昵称请用 1 至 8 个字，不含空格。',400)
   game.nicknames??={}
   game.nicknames[role]=name
  }
  const identity=game.nicknames?{names:{a:'小满',b:'云舟',...game.nicknames}}:{}
  // Expire consent before a returning tab refreshes its heartbeat. Only a
  // reader still waiting at the end of this round may start the next one.
  if(game.phase==='done')for(const who of ['a','b']){
   const tab=game.tabs[who]
   if(!tab||now-tab.at>=lapse)game.submitted[who]=false
  }
  // Polling the bell does not count as entering either activity or renew a room.
  if(inbox){
   check(input.command===undefined,'查看回音不能提交操作。',400)
   return {...gardenInbox(game,role),...identity}
  }
  const view=action==='rename'?identity:{...(inGarden?updateGarden(game,role,input,now):update(game,role,input,now)),...identity}
  const value=JSON.stringify(game)
  if(value===row.game)return view
  if(action==='play'){
   const bytes=encoder.encode(value).length
   check(bytes<=maxRoomBytes||bytes<encoder.encode(row.game).length,'园中空间已满，请先移除一些照片。',413)
  }
  const saved=await sql('UPDATE reading_rooms SET game=?,expires=?,revision=revision+1 WHERE room=? AND revision=?',
   value,row.second_key?now+idle:row.expires,room,row.revision).run()
  if(saved.meta.changes===1)return view
 }
 check(false,'正在同步，请稍后重试。')
}
export const roomWorker={
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname==='/')return Response.redirect(web+'#duo',302)
  const origin=request.headers.get('Origin')
  const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':webOrigin,'Vary':'Origin',
   'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'3600'}
  const json=(data,status=200)=>Response.json(data,{status,headers})
  if(url.pathname!=='/api/duo')return json({error:'页面不存在。'},404)
  if(origin!==null&&origin!==webOrigin)return json({error:'请从灵语桥网页进入。'},403)
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(url.searchParams.has('health')){
   if(request.method==='GET'&&url.searchParams.get('health')==='1')return json({ok:true,service:'lingyu-duo',version:2})
   return json({error:'请求无效。'},400)
  }
  const type=request.headers.get('Content-Type')?.split(';',1)[0].trim().toLowerCase()
  if(type==='text/plain'&&origin!==webOrigin)return json({error:'请从灵语桥网页进入。'},403)
  if(request.method!=='POST'||type!=='application/json'&&type!=='text/plain')return json({error:'请通过共读页面进入。'},400)
  try{
   check(+request.headers.get('Content-Length')<=maxPlayBytes,'内容过大，请压缩照片后重试。',413)
   const bytes=await request.arrayBuffer()
   check(bytes.byteLength<=maxPlayBytes,'内容过大，请压缩照片后重试。',413)
   let body,input
   try{body=new TextDecoder('utf-8',{fatal:true}).decode(bytes);input=JSON.parse(body)}catch{return json({error:'输入无效。'},400)}
   check(input?.action==='play'||bytes.byteLength<=8192&&body.length<=4096,'输入过长。',413)
   return json(await run(env.DB,input))
  }catch(e){
   return e.status?json({error:e.message},e.status):json({error:'服务暂时繁忙，请重试。'},503)
  }
 }
}

export default {
 fetch(request,env){
  if(new URL(request.url).pathname==='/api/portrait')return portraitRequest(request,env)
  return roomWorker.fetch(request,env)
 }
}
