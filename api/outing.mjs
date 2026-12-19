// Lobby tabs are distinct from the reader, the garden and the inbox. Only a
// gate heartbeat can place a person here. A role may have several open tabs.
const choices=['daily','hearth','boat','jade','meet','letters','album','lights']
const lifetime=12000
const none=()=>({a:false,b:false})
function check(ok,message,status=409){
 if(!ok)throw Object.assign(new Error(message),{status})
}
function rollDie(){
 const byte=new Uint8Array(1)
 do{crypto.getRandomValues(byte)}while(byte[0]>=252)
 return byte[0]%6+1
}
function present(state,now){
 const at=none()
 for(const tab of state?.tabs||[])if(!tab.left&&now-tab.seen<lifetime)at[tab.role]=true
 return at
}
export function outingView(game,role,now){
 const state=game.outing,at=present(state,now)
 const roll=state?.roll
 if(!roll)return {at}
 // Someone who has already entered the selected place can come back early.
 // Don't send them there again while the other browser is still collecting it.
 if(roll.delivered[role])return {at:{...at,[role==='a'?'b':'a']:false}}
 const {die,chooser,stamp,choice}=roll
 return {at,die,chooser,stamp,...(choice?{choice}:{})}
}
function view(game,role,now){
 const {round,phase,submitted}=game
 return {round,phase,submitted:{...submitted},outing:outingView(game,role,now)}
}
function retire(tab,now){
 tab.left=true
 tab.seen=now
}
export function leaveOuting(game,role,now,login){
 for(const tab of game.outing?.tabs||[]){
  if(!tab.left&&tab.role===role&&(!login||tab.login===login))retire(tab,now)
 }
}
export function gate(game,role,input,now,login){
 const {session,round,action,choice,stamp}=input
 const leaving=action==='depart'
 check(typeof session==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(session),'请重新进入游园。',400)
 check(input.text===undefined&&input.writing===undefined&&input.command===undefined,'请从游园大厅重新进入。',400)
 check(choice===undefined||!leaving&&choices.includes(choice),'请从大厅选择一处去处。',400)
 check(round===undefined||game.round===round,'本轮共读已更新，请重新进入游园。')
 check(choice===undefined&&stamp===undefined||round===game.round&&game.phase==='done','请先完成本轮共读。')
 // An older bookmark may lead directly to the garden before any reading.
 if(game.phase!=='done')return view(game,role,now)
 const state=game.outing||{tabs:[]}
 const roll=state.roll
 const tab=state.tabs.find(t=>t.role===role&&t.session===session&&t.login===login)
 if(leaving&&tab?.left&&(!stamp||stamp!==roll?.stamp||roll.delivered[role]))return view(game,role,now)
 if(!leaving)check(!tab?.left,'已离开本次游园，请重新进入。')
 if(stamp!==undefined||choice!==undefined)check(stamp&&stamp===roll?.stamp,'掷骰结果已更新，请重新查看。')
 if(choice!==undefined){
  check(roll.chooser===role,'请等对方选择。',403)
  check(roll.choice===undefined||roll.choice===choice,'去处已选定。')
  const at=present(state,now)
  check(tab&&(roll.choice||at.a&&at.b&&!tab.left&&now-tab.seen<lifetime),'等两人都在大厅时再选。')
 }
 if(leaving&&stamp!==undefined)check(tab&&roll.choice,'尚未选定去处。')
 // Keep short-lived departure receipts, including when a delayed first
 // heartbeat races with pagehide. Never let it put a departed tab back.
 state.tabs=state.tabs.filter(t=>t===tab||now-t.seen<120000)
 check(tab||state.tabs.length<128,'请关闭多余的游园页面。',429)
 const seat=tab||{role,session,login,seen:now}
 if(!tab)state.tabs.push(seat)
 game.outing=state
 if(leaving){
  retire(seat,now)
  if(stamp!==undefined&&!roll.delivered[role]){
   roll.delivered[role]=true
   leaveOuting(game,role,now)
   if(roll.delivered.a&&roll.delivered.b)delete state.roll
  }
 }else{
  if(now-seat.seen>=4000)seat.seen=now
  game.submitted[role]=false
  const at=present(state,now)
  if(!roll&&at.a&&at.b){
   const die=rollDie()
   state.roll={die,chooser:die%2?'a':'b',stamp:crypto.randomUUID(),delivered:none()}
  }
  if(choice!==undefined&&!roll.choice){
   roll.choice=choice
   // A previous invitation must not redirect either player on entry. Retrying
   // a committed choice, however, must leave the new activity intact.
   if(game.garden?.focus){
    delete game.garden.focus
    game.garden.version++
   }
  }
 }
 return view(game,role,now)
}
