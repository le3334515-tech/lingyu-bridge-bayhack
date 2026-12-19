import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import {insist} from './room.mjs'
import {gate,leaveOuting,outingView} from './outing.mjs'

const next={event:'tide',tide:'root',root:'light',light:'done'}
const request=z.object({
 action:z.enum(['sync','leave','submit','again','gate','depart']),
 room:z.string().min(1).max(64),
 session:z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
 round:z.string().min(1).max(64).optional(),
 phase:z.enum(['waiting','event','tide','root','light','done']).optional(),
 writing:z.boolean().optional(),
 choice:z.string().max(16).optional(),
 stamp:z.string().max(64).optional(),
 text:z.string().trim().max(500).optional()
}).strict()
const timeout=10000
const empty=()=>({a:false,b:false})
const fresh=()=>({round:randomUUID(),phase:'waiting',submitted:empty(),answers:{a:{},b:{}}})

function presence(game,now){
 const online=empty()
 for(const [key,tab] of game.tabs){
  if(now-tab.seen>=timeout)game.tabs.delete(key)
  else online[tab.role]=true
 }
 if(game.phase==='done')for(const role of ['a','b'])if(!online[role])game.submitted[role]=false
 return online
}
function view(game,role,online){
 const {round,phase,submitted,answers}=game
 const writing=empty()
 // A second tab may be reading while the first one has an open editor.
 if(phase==='event')for(const tab of game.tabs.values()){
  if(tab.writing===round&&!submitted[tab.role])writing[tab.role]=true
 }
 const mine=answers[role],other=answers[role==='a'?'b':'a']
 // A field is public only after both sides have sealed it.
 const peer={}
 for(const key of Object.keys(mine))if(other[key])peer[key]=other[key]
 return {round,phase,online,writing,submitted:{...submitted},mine:{...mine},peer,
  ...(phase==='done'?{outing:outingView(game,role,Date.now())}:{})}
}
function submit(game,role,input){
 const {phase,submitted,answers}=game
 insist(next[phase]&&input.phase===phase,'已经进入下一步，请先同步。')
 const mine=answers[role]
 if(phase==='tide')insist(!input.text,'听潮只需确认读完。',400)
 else{
  insist(input.text,'请写下想说的话。',400)
  insist(!submitted[role]||mine[phase]===input.text,'这一步已经提交，请等待对方。')
  mine[phase]=input.text
 }
 submitted[role]=true
 if(submitted.a&&submitted.b){
  game.phase=next[phase]
  game.submitted=empty()
 }
}

// One instance per library, shared by its local and remote HTTP listeners.
export function createDuos(){
 const rooms=new Map()
 const timer=setInterval(()=>{
  const now=Date.now()
  for(const [room,game] of rooms){
   presence(game,now)
   if(!game.tabs.size&&!game.answers.a.event&&!game.answers.b.event)rooms.delete(room)
  }
 },timeout)
 timer.unref()
 function handle(member,raw){
  const {room,role,uid,login}=member
  insist(room&&role&&room===raw.room,'请先确认你们仍在同一个园子。')
  const input=request.parse(raw)
  const {action,session}=input
  insist(action==='sync'?input.text===undefined:input.writing===undefined,'同步状态无需正文。',400)
  const key=login+':'+session
  const now=Date.now()
  let game=rooms.get(room)
  if(action==='gate'||action==='depart'){
   if(game)presence(game,now)
   return gate(game||{round:'',phase:'waiting',submitted:empty()},role,input,now,login)
  }
  insist(input.stamp===undefined&&input.choice===undefined,'请在游园大厅选择去处。',400)
  if(!game){
   insist(action==='sync'||action==='leave','请重新进入共读。')
   game={...fresh(),tabs:new Map()}
   if(action==='sync')rooms.set(room,game)
  }
  const online=presence(game,now)
  if(action==='leave'){
   game.tabs.delete(key)
   return view(game,role,presence(game,now))
  }
  if(action==='sync'){
   if(input.writing!==undefined&&(input.round!==game.round||input.phase!=='event'||game.phase!=='event'))return view(game,role,online)
   insist(game.tabs.has(key)||game.tabs.size<64,'请关闭多余的共读页面。',429)
   const writing=input.writing&&!game.submitted[role]?game.round:undefined
   game.tabs.set(key,{role,uid,login,seen:now,writing})
   online[role]=true
   if(game.phase==='waiting'&&online.a&&online.b)game.phase='event'
  }else{
   const tab=game.tabs.get(key)
   insist(tab&&(action==='again'||online.a&&online.b),'请等两人都回到共读后再继续。')
   insist(input.round===game.round,'本轮共读已更新，请先同步。')
   if(action==='submit')submit(game,role,input)
   else{
    insist(game.phase==='done'&&(!input.phase||input.phase==='done'),'请先完成本轮共读。')
    leaveOuting(game,role,now)
    game.submitted[role]=true
    if(game.submitted.a&&game.submitted.b){
     delete game.outing
     Object.assign(game,fresh(),{phase:'event'})
    }
   }
   tab.seen=now
  }
  return view(game,role,online)
 }
 function disconnect(member){
  const game=rooms.get(member?.room)
  if(!game)return
  leaveOuting(game,member.role,Date.now(),member.login)
  for(const [key,tab] of game.tabs){
   if(tab.uid===member.uid&&(!member.login||tab.login===member.login))game.tabs.delete(key)
  }
  presence(game,Date.now())
 }
 return {handle,disconnect,forget:room=>rooms.delete(room),close(){clearInterval(timer);rooms.clear()}}
}
