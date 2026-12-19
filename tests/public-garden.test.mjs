import {test} from 'node:test'
import assert from 'node:assert/strict'
import {service,scanInvitation,phase,enterText} from './public-service.mjs'

const latest=s=>s.garden.at(-1)
function noHandoff(s){
 assert.equal(s.q('.give-device,.handoff,.demo-strip .switch'),null)
 assert.doesNotMatch(s.body(),/把手机交给|切换到小满|切换到云舟/)
}
const both=(pair,check,label)=>Promise.all(pair.map(s=>s.until(()=>check(s),label,8500)))
const die=s=>Number(s.q('.garden-die')?.dataset.die)
const tiles=s=>s.all('.garden-tiles .garden-tile')
const role=s=>s.seats[0].role
const destinations=['daily','hearth','boat','jade','meet','letters','album','lights']
async function finish(t){
 const visit=service(t)
 const a=await visit()
 await a.until(()=>a.q('.duo-invite img'),'公网邀请二维码')
 const b=await visit(await scanInvitation(a))
 const pair=[a,b]
 await phase(b,'event')
 a.signal()
 await phase(a,'event')
 for(const [next,words,label] of [
  ['tide',['我在桥上。','我在桥下。']],
  ['root',null],
  ['light',['我走错了路。','我没听见。']],
  ['done',['下次在桥头见。','好，我会等你。'],'点亮桥灯']
 ]){
  for(const [i,s] of pair.entries()){
   if(words)await enterText(s,words[i],label)
   else await s.tap('下一步')
  }
  await phase(b,next)
  a.signal()
  await phase(a,next)
 }
 return pair
}

// Keep the real roll. The first client returned from this helper is the
// chooser for this outing, which may be either side of the reading.
async function ordered(pair){
 await both(pair,s=>die(s)>=1&&die(s)<=6&&tiles(s).length===8,'两台设备显示骰子和八个入口')
 const n=die(pair[0])
 assert.equal(n,die(pair[1]))
 const chooser=n%2?'a':'b'
 for(const s of pair){
  assert.deepEqual(tiles(s).map(el=>el.dataset.place).sort(),[...destinations].sort())
  assert.equal(s.q('.garden-play,.garden-tile[data-place=game]'),null)
  assert.ok(tiles(s).every(el=>el.disabled===(role(s)!==chooser)),'仅掷中的一方可以选择')
  noHandoff(s)
 }
 return role(pair[0])===chooser?pair:[pair[1],pair[0]]
}
async function reward(t){
 const pair=await finish(t),[a]=pair
 await Promise.all(pair.map(s=>s.tap('去游园')))
 await both(pair,s=>s.q('.garden-tiles')&&latest(s)?.online?.a&&latest(s)?.online?.b,'两人进入游园')
 const room=a.seats[0].room
 assert.ok(room)
 for(const [i,s] of pair.entries()){
  assert.equal(s.w.location.hash,'#visits/reward')
  assert.deepEqual(s.seats,[{room,role:i?'b':'a'}])
  assert.equal(latest(s).room,room)
  noHandoff(s)
 }
 return ordered(pair)
}

async function choosePlace(pair,kind){
 const [chooser,peer]=pair
 const tile=s=>s.q('.garden-tile[data-place="'+kind+'"]')
 assert.ok(tile(peer).disabled)
 await chooser.tap(tile(chooser))
 const route=kind==='daily'?'daily/new':['letters','album','lights'].includes(kind)?kind:'visits/'+kind
 // No simulated refresh or second click on the partner's device.
 await both(pair,s=>s.w.location.hash==='#'+route,kind+'同步选择')
}
async function openActivity(pair,kind,selector){
 await choosePlace(pair,kind)
 await both(pair,s=>s.q(selector),kind+'同步打开')
 pair.forEach(noHandoff)
}
async function select(s,title){
 await s.tap(s.q('.choice-face[aria-label="'+title+'"]'))
 await s.tap('选这张')
}
async function play(s,choice,guess){
 await select(s,choice)
 await s.tap('猜对方的心意')
 await select(s,guess)
 await s.tap('看看两张牌')
 assert.equal(s.q('.game-finish'),null)
}
async function sealed(s,kind){
 const from=role(s)==='a'?'b':'a'
 const pending=()=>latest(s)?.visits.find(v=>v.kind===kind&&v.from===from&&!v.response)
 await s.until(pending,kind+'邀请送达')
 const id=pending().id
 for(const view of s.garden){
  for(const item of view.visits.filter(v=>v.id===id)){
   assert.equal(item.from,from)
   for(const field of ['option','guess','tea','note','response']){
    assert.ok(!(field in item),'确认前收到对方的 '+field)
   }
  }
 }
 assert.equal(s.q('.visit-replies,.game-finish'),null)
}

test('传笺、拾景、桥灯同步到达，返回游园待两人到齐再掷骰，另开共读沿用同一房间',async t=>{
 let pair=await reward(t)
 const room=pair[0].seats[0].room
 for(const place of ['letters','album','lights']){
  if(place!=='letters'){
   const [first,second]=pair
   const count=first.calls.filter(c=>c==='gate').length
   await first.go('visits')
   await first.until(()=>first.q('.garden-tiles')&&first.calls.filter(c=>c==='gate').length>count,'先回到游园')
   // The new result may legally have the same number as the previous die.
   assert.ok(!die(first))
   assert.ok(tiles(first).every(el=>el.disabled))
   await second.go('visits')
   pair=await ordered(pair)
  }
  await choosePlace(pair,place)
  for(const s of pair)assert.equal(latest(s).room,room)
 }
 const [first,second]=pair
 await Promise.all(pair.map(s=>s.go('duo')))
 await Promise.all(pair.map(s=>phase(s,'done')))
 await first.tap('另开共读')
 await first.until(()=>first.body().includes('已选「另开共读」，等对方加入。'),'第一次选择后等待同伴')
 await second.until(()=>second.body().includes('对方已选「另开共读」，正在等你。'),'同伴看到重新共读的意愿')
 await second.tap('另开共读')
 await Promise.all(pair.map(s=>phase(s,'event')))
 for(const s of pair){
  assert.equal(s.seats.length,1)
  assert.equal(s.seats[0].room,room)
  assert.equal(s.calls.filter(c=>c==='again').length,1)
  assert.equal(s.q('.duo-invite,.duo-written'),null)
  assert.equal(s.q('.duo-card.peer').dataset.face,'back')
  assert.doesNotMatch(s.body(),/下次在桥头见|好，我会等你/)
 }
})

test('已有一起玩链接仍能进入同一局，选择和猜测在双方确认后揭晓，再来一局同步换题',async t=>{
 const pair=await finish(t),[a,b]=pair
 await Promise.all(pair.map(s=>s.go('visits/game')))
 await both(pair,s=>s.q('.game .choice-face'),'旧链接打开猜牌')
 await play(a,'小店喝茶','窝着听歌')
 await a.tap('确认并邀请')
 await sealed(b,'game')
 noHandoff(a)
 assert.equal(b.q('.guess-deck [aria-pressed=true]'),null)
 await play(b,'窝着听歌','小店喝茶')
 await b.tap('确认我的选择')
 await both(pair,s=>s.q('.game-finish'),'两端同步揭晓')
 for(const s of pair){
  assert.deepEqual(s.all('.game-finish .visit-reply strong').map(n=>n.textContent),['小店喝茶','窝着听歌'])
  assert.deepEqual(s.all('.game-finish .visit-reply em').map(n=>n.textContent),['猜中了','猜中了'])
  noHandoff(s)
 }
 await a.tap('再来一局')
 await both(pair,s=>s.q('.game .choice-face')&&s.q('.game h3')?.textContent.includes('回家路上'),'下一局同步换题')
 for(const s of pair)assert.equal(s.q('.guess-deck [aria-pressed=true],.game-finish'),null)
 // Reverse the submission order while A is already reviewing their own picks.
 await Promise.all([play(a,'逛逛花市','桥头看月'),play(b,'巷口吃面','逛逛花市')])
 await b.tap('确认并邀请')
 await sealed(a,'game')
 await a.until(()=>a.btn('确认我的选择'),'保留先选好的两张牌')
 assert.match(a.q('.visit-preview').textContent,/逛逛花市.*桥头看月/)
 await a.tap('确认我的选择')
 await both(pair,s=>s.q('.game-finish'),'第二局揭晓')
 for(const s of pair){
  assert.deepEqual(s.all('.game-finish .visit-reply strong').map(n=>n.textContent),['巷口吃面','逛逛花市'])
  assert.deepEqual(s.all('.game-finish .visit-reply em').map(n=>n.textContent),['猜中了','原来你喜欢另一张'])
  assert.equal(latest(s).visits.filter(v=>v.kind==='game').length,2)
  noHandoff(s)
 }
})

test('公网围炉中两人各自挑茶和心情，另一人确认前收不到留言',async t=>{
 const pair=await reward(t),[a,b]=pair
 await openActivity(pair,'hearth','.visiting-hearth')
 async function prepare(s,tea,mood,note){
  await select(s,tea)
  await select(s,mood)
  await s.set(note,'.visit textarea')
  await s.tap('看看要送出的话')
 }
 await prepare(a,'桂花乌龙','想说说','想说说今天的雨。')
 await a.tap('确认并邀请')
 await sealed(b,'hearth')
 assert.doesNotMatch(b.body(),/想说说今天的雨/)
 noHandoff(a)
 await prepare(b,'茉莉清茶','想听你讲','慢慢说，我在听。')
 await b.tap('确认我的选择')
 await both(pair,s=>s.all('.visit-replies .visit-reply').length===2,'两端同步围炉回应')
 for(const s of pair){
  const [first,second]=s.all('.visit-replies .visit-reply')
  assert.match(first.textContent,/想说说.*桂花乌龙.*想说说今天的雨/)
  assert.match(second.textContent,/想听你讲.*茉莉清茶.*慢慢说，我在听/)
  noHandoff(s)
 }
})

test('公网桥边抽题共享同一题，双方提交后翻牌才会收到对方答案',async t=>{
 const pair=await reward(t),[a,b]=pair
 await openActivity(pair,'daily','.daily-deck .choice-face')
 assert.equal(a.q('.daily-heading h2').textContent,b.q('.daily-heading h2').textContent)
 await select(a,'沿河走走')
 await a.tap(a.all('.lypair button').find(el=>el.textContent.startsWith('确认并邀请')))
 const story=s=>latest(s)?.stories.find(row=>row.kind==='daily')
 await b.until(()=>story(b)?.turns[role(a)].confirmed&&b.btn('确认我的选择'),'同题邀请送达')
 assert.deepEqual(story(b).turns[role(a)].pieces,[])
 noHandoff(a)
 await select(b,'小店喝茶')
 await b.tap('确认我的选择')
 await both(pair,s=>s.btn('翻开两岸的牌'),'两端都能翻牌')
 assert.deepEqual(story(a).turns[role(b)].pieces,[])
 assert.deepEqual(story(b).turns[role(a)].pieces,[])
 await b.tap('翻开两岸的牌')
 await both(pair,s=>s.all('.lyp-views .lyp-frag p').length===2,'双方同时看到答案')
 for(const s of pair){
  assert.deepEqual(s.all('.lyp-views .lyp-frag p').map(n=>n.textContent),['想和你沿着河边慢慢走。','想找一间小店，坐下喝杯茶。'])
  noHandoff(s)
 }
})

// Both enter the scene, but only the chooser composes the original invitation.
async function sendInvite(pair,kind,choice,note,when){
 const [a,b]=pair
 const name={boat:'归舟',jade:'赠玉',meet:'重逢'}[kind]
 await choosePlace(pair,kind)
 await a.until(()=>a.q('.visit .choice-face'),name+'由选择者先写')
 await b.until(()=>b.q('.outing-wait'),name+'等待对方发出邀请')
 assert.equal(b.q('.visit textarea,.visit .choice-face'),null)
 await select(a,choice)
 if(when)await a.set(when,'.visit input[aria-label="见面时间和地点"]')
 await a.set(note,'.visit textarea')
 await a.tap('看看要送出的话')
 const before=b.garden.length
 await b.until(()=>b.garden.length>before,'对方在预览期间保持在线')
 assert.ok(b.q('.outing-wait'))
 assert.deepEqual(latest(b).visits,[])
 assert.ok(!b.body().includes(note))
 await a.tap(kind==='jade'?'确认送出小桃':'确认并邀请')
 // The waiting page shares the scene artwork. The hash can change before
 // React has replaced that page with the invitation or the sealed gift.
 await both(pair,s=>{
  const invite=latest(s)?.visits[0]
  if(invite?.kind!==kind||s.w.location.hash!=='#visits/'+invite.id||!s.q('.visiting-'+kind))return false
  return kind==='jade'&&s===b?s.btn('解开绳结，看看心意'):s.q('.visit-replies')?.textContent.includes(note)
 },name+'邀请自动送达')
 const id=latest(a).visits[0].id
 for(const s of pair){
  assert.equal(s.q('.outing-wait'),null)
  assert.equal(latest(s).visits[0].from,role(a))
  assert.equal(s.w.location.hash,'#visits/'+id)
  assert.equal(latest(s).visits[0].id,id)
  noHandoff(s)
 }
}
async function reply(pair,button,message){
 const b=pair[1]
 await b.set(message,'.visit textarea')
 await b.tap('看看要送出的话')
 await b.tap(button)
 await both(pair,s=>s.all('.visit-replies .visit-reply')[1]?.textContent.includes(message),'双方看到回应')
 pair.forEach(noHandoff)
}

test('公网归舟发送后同伴可回应，两边都能看到归来状态',async t=>{
 const pair=await reward(t),[a,b]=pair
 await sendInvite(pair,'boat','半小时后','我想先散散步。')
 assert.match(b.q('.visit-replies').textContent,/半小时后.*我想先散散步/)
 await reply(pair,'我愿意等你','我在桥边等你。')
 await a.tap('我回来了')
 await both(pair,s=>s.btn('接着读')&&latest(s)?.visits[0]?.finished,'归来状态同步')
})

test('公网赠玉拆开前不显示内容，收下后可以回赠',async t=>{
 const pair=await reward(t),b=pair[1]
 await sendInvite(pair,'jade','一束花','谢谢你照顾我。')
 await sealed(b,'jade')
 assert.doesNotMatch(b.body(),/谢谢你照顾我/)
 await b.tap('解开绳结，看看心意')
 assert.match(b.q('.visit-replies').textContent,/一束花[\s\S]*谢谢你照顾我/)
 await b.tap('回赠一枚小玉')
 await reply(pair,'确认回赠小玉','愿你一路平安。')
})

test('公网重逢在送出后同步见面地点与时间，两人都能看到确认',async t=>{
 const pair=await reward(t),b=pair[1]
 const when='明晚七点，桥头见'
 await sendInvite(pair,'meet','散一小段路','等天凉一点。',when)
 assert.match(b.q('.visit-replies').textContent,/散一小段路.*等天凉一点/)
 assert.ok(b.q('.visit-echo').textContent.includes(when))
 await reply(pair,'好，就这么约','我会准时到。')
 for(const s of pair){
  assert.ok(s.q('.visit-echo').textContent.includes('已约好'))
  assert.equal(latest(s).visits[0].when,when)
 }
})
