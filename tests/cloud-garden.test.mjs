import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../cloud/worker.mjs'

// The worker, POST handler and migration are real. Use an isolated SQLite D1
// binding and, for races, force two writers to read the very same revision.
function service(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('../cloud/drizzle/0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 let barrier,conflicts=0
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql)
   return {bind:(...args)=>({
    async first(){
     const row=stmt.get(...args)
     if(barrier&&sql.startsWith('SELECT * FROM reading_rooms'))await barrier()
     return row??null
    },
    run(){
     const meta=stmt.run(...args)
     if(sql.startsWith('UPDATE reading_rooms SET game=')&&!meta.changes)conflicts++
     return {meta}
    }
   })}
  },
  batch(statements){
   db.exec('BEGIN')
   try{const out=statements.map(s=>s.run());db.exec('COMMIT');return out}
   catch(err){db.exec('ROLLBACK');throw err}
  }
 }
 const send=async(body,status=200)=>{
  const req=new Request('https://example.invalid/api/duo',{method:'POST',body:JSON.stringify(body),
   headers:{origin:'https://le3334515-tech.github.io','Content-Type':'application/json'}})
  const res=await worker.fetch(req,{DB})
  const value=await res.json()
  assert.equal(res.status,status,value.error||body.action)
  return value
 }
 const user=({room,token,code,role})=>{
  const seat={room,token,session:crypto.randomUUID()}
  const call=(action,body={},status)=>send({...seat,action,...body},status)
  const play=(command,ticket=crypto.randomUUID(),status)=>call('play',{command,ticket},status)
  const write=(data,ticket,status)=>play({op:'room',data},ticket,status)
  const visit=(event,ticket,status)=>write({op:'visit',event},ticket,status)
  return {role,code,play,write,visit,call,poll:()=>call('garden'),inbox:()=>call('inbox',{session:undefined})}
 }
 const create=async()=>user(await send({action:'create'}))
 const join=async a=>user(await send({action:'join',code:a.code}))
 async function pair(){const a=await create();return [a,await join(a)]}
 async function race(first,second){
  const before=conflicts
  let ready=false
  const {promise,resolve}=Promise.withResolvers()
  barrier=()=>{
   if(ready){barrier=null;resolve()}
   ready=true
   return promise
  }
  const both=await Promise.all([first(),second()])
  assert.ok(conflicts>before,'expected one stale revision and a retry')
  return both
 }
 const snapshot=()=>db.prepare('SELECT game,revision,expires FROM reading_rooms').all()
 return {create,join,pair,race,snapshot}
}

test('公网昵称按实际席位更新，另一席与游园、收件箱看到同一份名字',async t=>{
 const [a,b]=await service(t).pair()
 assert.equal((await a.call('sync')).names,undefined)
 assert.deepEqual((await b.call('sync',{name:'望舒'})).names,{a:'小满',b:'望舒'})
 const names={a:'春晓',b:'望舒'}
 const renamed=await a.call('rename',{name:names.a,role:'b',names:{b:'不生效'},session:undefined})
 assert.deepEqual(renamed.names,names)
 await b.call('rename',{name:'不生效',token:crypto.randomUUID()},403)
 for(const seat of [a,b]){
  assert.deepEqual((await seat.call('sync')).names,names)
  assert.deepEqual((await seat.poll()).names,names)
  assert.deepEqual((await seat.inbox()).names,names)
 }
})

test('两个席位同时改名时，冲突重试保留彼此的昵称',async t=>{
 const {pair,race}=service(t)
 const [a,b]=await pair()
 await race(()=>a.call('rename',{name:'行云'}),()=>b.call('rename',{name:'流水'}))
 assert.deepEqual((await a.inbox()).names,{a:'行云',b:'流水'})
})

test('铃铛只允许已结伴的席位查询，不加入共读或游园，不续期也不改动房间',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const {create,join,snapshot}=service(t)
 const a=await create()
 await a.call('inbox',{},409)
 const b=await join(a)
 const initial=snapshot()
 await b.call('inbox',{token:undefined},401)
 await b.call('inbox',{token:crypto.randomUUID()},403)
 await b.call('inbox',{room:crypto.randomUUID()},410)
 await b.call('inbox',{command:{op:'gather',page:'daily',id:'new'}},400)
 const {round}=JSON.parse(initial[0].game)
 assert.deepEqual(await b.inbox(),{stories:[],mail:[],album:[],visits:[],
  reading:{round,phase:'waiting',submitted:false,peerSubmitted:false}})
 assert.deepEqual(snapshot(),initial)
 assert.deepEqual((await a.poll()).online,{a:true,b:false})
 assert.equal((await a.call('sync')).phase,'waiting')
 await a.write({op:'letter',id:'letter01',note:'你好'})
 const before=snapshot()
 now+=30*60*1000-1
 assert.equal((await b.inbox()).mail[0].opened,false)
 assert.deepEqual(snapshot(),before)
 now+=2
 await b.call('inbox',{},410)
 assert.deepEqual(snapshot(),before)
})

test('铃铛只返回状态，已拆信、回赠、相片、题目和揭晓的牌面均不带正文',async t=>{
 const time=Date.now()
 t.mock.method(Date,'now',()=>time)
 const {pair,snapshot}=service(t)
 const [a,b]=await pair()
 const piece=(id,text)=>({id,text,label:'选择',shared:true,time})
 const fields={op:'new',kind:'daily',title:'桥上听见了什么？',options:['风声','雨声','鸟鸣']}
 await a.write({...fields,id:'daily001',pieces:[piece('piece001','风声')]})
 await b.write({...fields,id:'daily002',pieces:[piece('piece002','雨声')]})
 await b.write({op:'change',id:'daily001',fields:{},reveal:true})
 await a.write({op:'change',id:'daily001',fields:{reason:piece('reason01','树叶在动。'),done:true,save:true}})
 await b.write({op:'change',id:'daily001',fields:{done:true}})
 await a.write({op:'change',id:'daily001',fields:{item:'桥灯'}})
 await a.write({op:'letter',id:'letter01',note:'原信'})
 await b.write({op:'open',id:'letter01'})
 await b.write({op:'letter',id:'letter02',note:'回信',reply:'letter01'})
 await a.write({op:'page',id:'album001',date:'2026-12-20',title:'花影',create:true,
  caption:'两人的合照',image:'data:image/jpeg;base64,/9j/AAAA'})
 await a.visit({action:'start',id:'jade_001',kind:'jade',option:0,note:'感谢'})
 await b.visit({action:'open',id:'jade_001'})
 await b.visit({action:'respond',id:'jade_001',note:'回赠'})
 await a.visit({action:'start',id:'meet_001',kind:'meet',option:0,when:'今晚到桥头见面'})
 const before=snapshot()
 for(const user of [a,b])assert.deepEqual(await user.inbox(),{
  reading:{round:JSON.parse(before[0].game).round,phase:'waiting',submitted:false,peerSubmitted:false},
  stories:[{id:'daily001',kind:'daily',author:'a',time,demo:false,closed:false,revealed:true,turns:{
   a:{confirmed:true,save:true,item:true,done:true},b:{confirmed:true,save:false,item:false,done:true}
  }}],
  mail:[
   {id:'letter02',from:'b',sent:time,opened:false,reply:true,demo:false},
   {id:'letter01',from:'a',sent:time,opened:true,openedAt:time,reply:false,demo:false}
  ],
  album:[{id:'album001',author:'a',entries:{a:{updated:time}}}],
  visits:[
   {id:'meet_001',kind:'meet',from:'a',time,opened:false,finished:false,response:false},
   {id:'jade_001',kind:'jade',from:'a',time,opened:true,finished:false,response:true}
  ]
 })
 assert.deepEqual(snapshot(),before)
})

test('铃铛与游园只提供当前共读阶段和双方进度，双方留言仍须进入共读查看',async t=>{
 const [a,b]=await service(t).pair()
 const {round}=await a.call('sync')
 await b.call('sync')
 const progress=(phase,submitted=false,peerSubmitted=false)=>({round,phase,submitted,peerSubmitted})
 for(const phase of ['event','tide','root','light']){
  const step={round,phase,text:phase==='tide'?undefined:'仅在共读中可见'}
  await a.call('submit',step)
  assert.deepEqual((await a.inbox()).reading,progress(phase,true,false))
  const pending=await b.inbox()
  assert.deepEqual(pending.reading,progress(phase,false,true))
  assert.deepEqual((await b.poll()).reading,pending.reading)
  assert.doesNotMatch(JSON.stringify(pending),/仅在共读中可见/)
  await b.call('submit',step)
 }
 const done=await a.inbox()
 assert.deepEqual(done.reading,progress('done'))
 assert.deepEqual((await a.play({op:'gather',page:'visits',id:'game'})).reading,done.reading)
 assert.doesNotMatch(JSON.stringify(done),/仅在共读中可见/)
})

test('仅已结伴的匿名席位可访问游园，在线标记独立于共读，过期后不能续用',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const {create,join}=service(t)
 const a=await create()
 await a.call('garden',{},409)
 await a.play({op:'gather',page:'daily',id:'new'},undefined,409)
 const b=await join(a)
 await a.call('garden',{token:crypto.randomUUID()},403)
 await b.call('garden',{session:''},400)
 assert.deepEqual((await a.poll()).online,{a:true,b:false})
 const view=await b.poll()
 for(const k of ['visits','mail','stories','album','excerpts'])assert.deepEqual(view[k],[])
 for(const k of ['room','token','book','drafts','answers','tickets','tabs'])assert.ok(!(k in view))
 assert.deepEqual(view.online,{a:true,b:true})
 assert.equal(typeof view.revision,'string')
 const first=await a.call('sync')
 assert.equal(first.phase,'waiting')
 assert.deepEqual(first.online,{a:true,b:false})
 now+=12000
 assert.deepEqual((await a.poll()).online,{a:true,b:false})
 assert.equal((await b.call('sync')).phase,'waiting')
 assert.equal((await a.call('sync')).phase,'event')
 now+=30*60*1000+1
 await a.call('garden',{},410)
 await b.call('sync',{},410)
})

test('游园相邀同步题号和发起者，拒绝草稿、私册及无关操作',async t=>{
 const [a,b]=await service(t).pair()
 const command={op:'gather',page:'daily',id:'new',question:0}
 const start=await a.play(command,'launch01')
 assert.match(start.focus.stamp,/^[0-9a-f-]{36}$/)
 assert.deepEqual(start.focus,{page:'daily',id:'new',question:0,from:'a',stamp:start.focus.stamp})
 assert.deepEqual((await b.poll()).focus,start.focus)
 const next=await b.play({...command,question:99},'launch01')
 assert.equal(next.focus.from,'b')
 assert.equal(next.focus.question,99)
 assert.notEqual(next.focus.stamp,start.focus.stamp)
 assert.deepEqual((await a.play(command,'launch01')).focus,next.focus)
 for(const id of ['hearth','boat','jade','meet','game','game~new']){
  const {focus}=await a.play({op:'gather',page:'visits',id})
  assert.equal(focus.id,id)
  assert.ok(!('question' in focus))
 }
 for(const invalid of [{...command,question:100},{...command,question:-1},{...command,question:.5},
  {...command,id:'game'},{op:'gather',page:'visits',id:'new'},{op:'gather',page:'visits',id:'game',question:1},
  {op:'book',book:{}},{op:'draft',value:'私人草稿'},{op:'room',data:{op:'excerpt',id:'sample01',text:'私人片段'}},
  {op:'room',data:{op:'new',kind:'read'}},{op:'room',data:{op:'change',fields:{reasonDraft:'草稿'}}},
  {op:'room',data:{op:'letter',id:'sample02',note:'一封信',from:'b'}}])await a.play(invalid,undefined,400)
 await a.play(command,'bad',400)
 assert.equal((await b.poll()).mail.length,0)
})

test('两端同时围炉只开启一局，重试返回原始 ID，收回后重试不会重发',async t=>{
 const {pair,race}=service(t)
 const [a,b]=await pair()
 const send=(user,id,option,tea)=>()=>user.visit({id,action:'start',kind:'hearth',option,tea},'same-ticket')
 const left=send(a,'hearth01',0,1),right=send(b,'hearth02',2,0)
 const [one,two]=await race(left,right)
 const result=await a.poll()
 assert.equal(result.visits.length,1)
 const v=result.visits[0],owner=v.from==='a'?a:b,peer=owner===a?b:a
 const duplicate=owner===a?right:left
 assert.equal((owner===a?two:one).redirectId,v.id)
 assert.deepEqual([v.option,v.tea,v.other,v.otherTea],owner===a?[0,1,2,0]:[2,0,0,1])
 assert.deepEqual([result.focus.page,result.focus.from,result.focus.id],['visits',owner.role,v.id])
 assert.equal((await duplicate()).redirectId,v.id)
 assert.equal((await b.poll()).revision,result.revision)
 await peer.visit({id:v.id,action:'unreply'})
 assert.equal((await peer.poll()).visits[0].option,undefined)
 assert.equal((await duplicate()).visits[0].response,undefined)
 await owner.visit({id:v.id,action:'cancel'})
 const empty=await duplicate()
 assert.deepEqual(empty.visits,[])
 assert.equal(empty.focus,undefined)
})

test('一起玩只合并同一题，猜测和答案均在双方出牌后揭晓',async t=>{
 const [a,b]=await service(t).pair()
 const game=(id,round,option,guess)=>({action:'start',kind:'game',id,round,option,guess})
 await a.visit(game('round001',0,1,2))
 const hidden=(await b.poll()).visits[0]
 assert.equal(hidden.round,0)
 assert.ok(!('option' in hidden)&&!('guess' in hidden))
 const separate=await b.visit(game('round002',1,0,1))
 assert.equal(separate.visits.length,2)
 assert.equal(separate.redirectId,undefined)
 const joined=await b.visit(game('round003',0,2,1))
 assert.equal(joined.redirectId,'round001')
 const v=(await a.poll()).visits.find(v=>v.id==='round001')
 assert.deepEqual([v.option,v.guess,v.other,v.otherGuess],[1,2,2,1])
})

test('每日同题并发提交合并，双方揭晓、撤回、收藏与桥灯标记遵守原有权限',async t=>{
 const {pair,race}=service(t)
 const [a,b]=await pair()
 const options=['看花','听雨','赏月']
 const piece=(id,text)=>({id,text,label:'我的选择',shared:true,time:1})
 const start=(id,n)=>({op:'new',id,title:'今晚去做什么？',options,kind:'daily',pieces:[piece(id+'-piece',options[n])]})
 await race(()=>a.write(start('daily001',0)),()=>b.write(start('daily002',1)))
 const view=await a.poll()
 assert.equal(view.stories.length,1)
 const s=view.stories[0],id=s.id
 assert.equal(view.focus.id,id)
 assert.equal(view.focus.from,s.author)
 assert.equal(view.focus.page,'daily')
 assert.deepEqual(s.turns.b.pieces,[])
 assert.deepEqual((await b.poll()).stories[0].turns.a.pieces,[])
 const change=(fields,patch)=>({op:'change',id,fields,...patch})
 const shown=(await a.write(change({},{reveal:true}))).stories[0]
 assert.equal(shown.turns.b.pieces[0].text,options[1])
 assert.equal((await b.poll()).stories[0].turns.a.pieces[0].text,options[0])
 await b.write(change({reason:piece('reason01','我喜欢听雨。')}))
 assert.equal((await a.poll()).stories[0].turns.b.reason.text,'我喜欢听雨。')
 await b.write(change({pieces:[{...shown.turns.b.pieces[0],shared:false}]}))
 assert.deepEqual((await a.poll()).stories[0].turns.b.pieces,[])
 await a.write(change({done:true,save:true}))
 await b.write(change({done:true,save:true}))
 const author=s.author==='a'?a:b,peer=author===a?b:a
 await peer.write(change({item:'桥灯'}),undefined,409)
 await author.write(change({item:'桥灯'}))
 assert.equal((await peer.poll()).stories[0].turns[s.author].item,'桥灯')
})

test('共读与游园并发不丢数据，信件和赠玉分别按打开状态可见',async t=>{
 const {pair,race}=service(t)
 const [a,b]=await pair()
 await a.call('sync')
 const {round}=await b.call('sync')
 const letter={op:'letter',id:'letter01',note:'今晚等你。'}
 await race(()=>a.call('submit',{round,phase:'event',text:'桥边见。'}),()=>a.write(letter,'mail-ticket'))
 assert.equal((await a.call('sync')).mine.event,'桥边见。')
 const hidden=(await b.poll()).mail[0]
 assert.equal(hidden.note,'')
 const opened=(await b.write({op:'open',id:letter.id})).mail[0]
 assert.equal(opened.note,letter.note)
 assert.equal(opened.signedBy,'小满')
 await a.write({op:'recall',id:letter.id})
 assert.deepEqual((await a.write(letter,'mail-ticket')).mail,[])
 const gift={id:'jade_001',action:'start',kind:'jade',option:0,note:'谢谢你。'}
 await a.visit(gift)
 assert.equal((await b.poll()).visits[0].note,undefined)
 await b.visit({action:'respond',id:gift.id},undefined,409)
 assert.equal((await b.visit({action:'open',id:gift.id})).visits[0].note,gift.note)
 await b.visit({action:'respond',id:gift.id,note:'也谢谢你。'})
 assert.equal((await a.poll()).visits[0].response,'也谢谢你。')
})

test('相册接受压缩照片，容量不足不写半页，清理后允许同一请求重试',async t=>{
 const [a,b]=await service(t).pair()
 const page=(index,n=205000)=>({op:'page',id:'album00'+index,date:'2026-12-20',title:'桥边',create:true,
  caption:'花影',image:'data:image/jpeg;base64,/9j/'+('A'.repeat(n))})
 await a.write(page(0,230000),undefined,413)
 for(let i=0;i<8;i++)await a.write(page(i))
 await a.write(page(8),'photo-retry',413)
 const full=await b.poll()
 assert.equal(full.album.length,8)
 assert.equal(full.album[0].entries.a.image,page(7).image)
 await b.write({op:'remove',id:'album000'},undefined,409)
 await a.write({op:'remove',id:'album000'})
 assert.equal((await a.write(page(8),'photo-retry')).album[0].id,'album008')
})

test('公网落子即时同步双方书写状态，离开或超时后清除，听潮才公开牌面',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const {pair,race}=service(t)
 const [a,b]=await pair()
 const none={a:false,b:false},onlyA={a:true,b:false},both={a:true,b:true}
 const {round}=await a.call('sync')
 assert.deepEqual((await b.call('sync')).writing,none)
 const event={round,phase:'event'},open={...event,writing:true},close={...event,writing:false}
 await a.call('sync',{...open,text:'未提交的文字'},400)
 await a.call('sync',{...open,writing:'未提交的文字'},400)
 await race(()=>a.call('sync',open),()=>b.call('sync',open))
 assert.deepEqual((await b.call('sync',open)).writing,both)
 assert.deepEqual((await b.call('sync',close)).writing,onlyA)
 assert.deepEqual((await a.call('sync',{...close,round:crypto.randomUUID()})).writing,onlyA)
 assert.deepEqual((await a.call('leave',{session:'other'})).writing,onlyA)
 assert.deepEqual((await a.call('leave')).writing,none)
 await a.call('sync',open)
 now+=12001
 assert.deepEqual((await b.call('sync')).writing,none)
 await a.call('sync',open)
 assert.deepEqual((await a.call('submit',{...event,text:'我等在桥头'})).writing,none)
 assert.deepEqual((await a.call('sync',open)).writing,none)
 const before=await b.call('sync',open)
 assert.deepEqual(before.submitted,onlyA)
 assert.doesNotMatch(JSON.stringify(before),/我等在桥头/)
 const tide=await b.call('submit',{...event,text:'我等在桥尾'})
 assert.equal(tide.phase,'tide')
 assert.equal(tide.peer.event,'我等在桥头')
 assert.deepEqual(tide.writing,none)
 assert.deepEqual((await a.call('sync',open)).writing,none)
})
