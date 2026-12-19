import {apply,garden,id,insist,project} from '../api/room.mjs'

const names={a:'小满',b:'云舟'}
const activities=['hearth','boat','jade','meet','game','game~new']
const operations=['visit','new','change','letter','open','recall','page','remove']
const dailyFields=['pieces','confirmed','reason','done','save','item']
const valid=ok=>insist(ok,'请从游园页面重新操作。',400)
const focus=(page,id,from)=>({page,id,from,stamp:crypto.randomUUID()})

function gather(state,command,role){
 const {page,id,question}=command
 valid(Object.keys(command).every(k=>['op','page','id','question'].includes(k)))
 valid(page==='daily'&&id==='new'||page==='visits'&&activities.includes(id))
 valid(question===undefined||page==='daily'&&Number.isInteger(question)&&question>=0&&question<=99)
 state.focus=focus(page,id,role)
 if(question!==undefined)state.focus.question=question
}

// A late start can be the other half of an already pending activity. Validate
// the original command before translating it into a response to the first ID.
function play(state,command,role,signature){
 if(command?.op==='gather')return gather(state,command,role)
 valid(command?.op==='room'&&Object.keys(command).every(k=>k==='op'||k==='data'))
 const data=command.data
 valid(operations.includes(data?.op))
 const room=state.data
 if(data.op==='change'){
  valid(data.fields&&Object.keys(data.fields).every(k=>dailyFields.includes(k)))
  valid(!['hide','promise','previous'].some(k=>k in data))
  insist(room.stories.some(s=>s.id===data.id&&s.kind==='daily'),'这道题已经结束。')
 }
 if(data.op==='new'){
  valid(data.kind==='daily'&&!data.demo)
  const pending=room.stories.find(s=>s.kind==='daily'&&!s.closed&&!s.revealed&&s.author!==role&&
   !s.turns[role].confirmed&&typeof data.title==='string'&&s.title===data.title.trim())
  if(pending){
   const submitted=apply(garden(),data,role).stories[0]
   insist(!room.stories.some(s=>s!==pending&&s.id===submitted.id))
   insist(submitted.options.every(o=>pending.options.includes(o)),'题目选项已更新，请重新选择。')
   apply(room,{op:'change',id:pending.id,fields:{pieces:submitted.turns[role].pieces,confirmed:true}},role)
   return pending.id
  }
 }
 const event=data.op==='visit'?data.event:null
 if(event?.action==='respond'){
  const v=room.visits.find(v=>v.id===event.id)
  insist((event.kind===undefined||event.kind===v?.kind)&&(event.round===undefined||event.round===v?.round))
 }
 if(event?.action==='start'&&['game','hearth'].includes(event.kind)){
  const pending=room.visits.find(v=>v.from!==role&&v.kind===event.kind&&!v.response&&!v.finished&&
   (v.kind!=='game'||v.round===event.round))
  if(pending){
   apply({...room,visits:[]},data,role)
   insist(!room.visits.some(v=>v!==pending&&v.id===event.id))
   apply(room,{op:'visit',event:{...event,action:'respond',id:pending.id}},role)
   return pending.id
  }
 }
 apply(room,data,role,signature)
 if(data.op==='new')state.focus=focus('daily',data.id,role)
 if(event?.action==='start')state.focus=focus('visits',event.id,role)
 if((event?.action==='cancel'&&state.focus?.page==='visits'&&state.focus.id===event.id)||
    (data.op==='change'&&data.closed&&state.focus?.page==='daily'&&state.focus.id===data.id))delete state.focus
}

function readingStatus(game,role){
 const peer=role==='a'?'b':'a'
 return {round:game.round,phase:game.phase,submitted:!!game.submitted[role],peerSubmitted:!!game.submitted[peer]}
}

// The header only needs flags. Start with the recipient's projection, then
// explicitly select fields so even opened letters and photos stay in the garden.
export function gardenInbox(game,role){
 const {stories,mail,album,visits}=project(game.garden?.data??garden(),role)
 const turn=t=>({confirmed:!!t.confirmed,save:!!t.save,item:!!t.item,done:!!t.done})
 const entry=e=>e&&{updated:e.updated}
 return {
  reading:readingStatus(game,role),
  stories:stories.map(s=>({
   id:s.id,kind:s.kind,author:s.author,time:s.time,demo:!!s.demo,closed:!!s.closed,revealed:!!s.revealed,
   turns:{a:turn(s.turns.a),b:turn(s.turns.b)},
   promise:s.promise&&{author:s.promise.author,accepted:!!s.promise.accepted}
  })),
  mail:mail.map(m=>({id:m.id,from:m.from,sent:m.sent,opened:!!m.opened,openedAt:m.openedAt,reply:!!m.reply,demo:!!m.demo})),
  album:album.map(p=>({id:p.id,author:p.author,entries:{a:entry(p.entries.a),b:entry(p.entries.b)}})),
  visits:visits.map(v=>({id:v.id,kind:v.kind,from:v.from,time:v.time,opened:!!v.opened,finished:!!v.finished,response:!!v.response}))
 }
}

export function updateGarden(game,role,input,now){
 const state=game.garden??={data:garden(),seen:{},tickets:{},version:0}
 const {action,ticket,command,session}=input
 valid(typeof session==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(session))
 if(action==='play'){
  valid(id.safeParse(ticket).success)
  // One receipt per role and ticket, persisted in the same CAS as the move.
  // On retries project the latest state; never cache an old view of recalled data.
  const key=role+':'+ticket
  if(!Object.hasOwn(state.tickets,key)){
   try{state.tickets[key]=play(state,command,role,game.nicknames?.[role]||names[role])??true}
   catch(error){
    if(error?.name==='ZodError')valid(false)
    throw error
   }
   state.version++
  }
 }else valid(command===undefined)
 // Keep garden presence completely separate from the shared reading's tabs.
 if(action==='play'||!state.seen[role]||now-state.seen[role]>=4000)state.seen[role]=now
 const online={a:now-state.seen.a<12000,b:now-state.seen.b<12000}
 const revision=[state.version,+online.a,+online.b].join('.')
 const view={...project(state.data,role),online,revision,focus:state.focus,reading:readingStatus(game,role)}
 const receipt=action==='play'&&state.tickets[role+':'+ticket]
 if(typeof receipt==='string')view.redirectId=receipt
 return view
}
