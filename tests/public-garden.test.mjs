import {test} from 'node:test'
import assert from 'node:assert/strict'
import {service,scanInvitation,phase,enterText} from './public-service.mjs'

const latest=s=>s.garden.at(-1)
function noHandoff(s){
 assert.equal(s.q('.give-device,.handoff,.demo-strip .switch'),null)
 assert.doesNotMatch(s.body(),/把手机交给|切换到小满|切换到云舟/)
}
const both=(pair,check,label)=>Promise.all(pair.map(s=>s.until(()=>check(s),label,8500)))
async function reward(t){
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
 await Promise.all(pair.map(s=>s.tap('去游园')))
 await both(pair,s=>s.q('.places')&&latest(s)?.online.a&&latest(s).online.b,'两人进入游园')
 const room=a.seats[0].room
 assert.ok(room)
 for(const [i,s] of pair.entries()){
  assert.deepEqual(s.seats,[{room,role:i?'b':'a'}])
  assert.equal(latest(s).room,room)
  noHandoff(s)
 }
 return pair
}

async function choosePlace(s,name){
 const entry=s.all('.garden-play button,.places button').find(el=>el.querySelector('b')?.textContent===name)
 await s.tap(entry)
}
async function openActivity(pair,name,selector){
 await choosePlace(pair[0],name)
 // No simulated refresh or second click on the partner's device.
 await both(pair,s=>s.q(selector),name+'同步打开')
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
async function sealed(s,kind,from='a'){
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

test('扫码共读后一起玩，选择和猜测在双方确认后同时揭晓，再来一局同步换题',async t=>{
 const pair=await reward(t),[a,b]=pair
 await openActivity(pair,'一起玩','.game .choice-face')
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
 await sealed(a,'game','b')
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
 await openActivity(pair,'围炉','.visiting-hearth')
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
 await openActivity(pair,'桥边抽题','.daily-deck .choice-face')
 assert.equal(a.q('.daily-heading h2').textContent,b.q('.daily-heading h2').textContent)
 await select(a,'沿河走走')
 await a.tap(a.all('.lypair button').find(el=>el.textContent.startsWith('确认并邀请')))
 const story=s=>latest(s)?.stories.find(row=>row.kind==='daily')
 await b.until(()=>story(b)?.turns.a.confirmed&&b.btn('确认我的选择'),'同题邀请送达')
 assert.deepEqual(story(b).turns.a.pieces,[])
 noHandoff(a)
 await select(b,'小店喝茶')
 await b.tap('确认我的选择')
 await both(pair,s=>s.btn('翻开两岸的牌'),'两端都能翻牌')
 assert.deepEqual(story(a).turns.b.pieces,[])
 assert.deepEqual(story(b).turns.a.pieces,[])
 await b.tap('翻开两岸的牌')
 await both(pair,s=>s.all('.lyp-views .lyp-frag p').length===2,'双方同时看到答案')
 for(const s of pair){
  assert.deepEqual(s.all('.lyp-views .lyp-frag p').map(n=>n.textContent),['想和你沿着河边慢慢走。','想找一间小店，坐下喝杯茶。'])
  noHandoff(s)
 }
})

// These places only invite a peer after the author has confirmed the message.
async function sendInvite(pair,kind,choice,note,when){
 const [a,b]=pair
 const name={boat:'归舟',jade:'赠玉',meet:'重逢'}[kind]
 await choosePlace(a,name)
 await select(a,choice)
 if(when)await a.set(when,'.visit input[aria-label="见面时间和地点"]')
 await a.set(note,'.visit textarea')
 await a.tap('看看要送出的话')
 const before=b.garden.length
 await b.until(()=>b.garden.length>before,'对方在预览期间保持在线')
 assert.ok(b.q('.places'))
 assert.equal(latest(b).focus,undefined)
 assert.deepEqual(latest(b).visits,[])
 assert.ok(!b.body().includes(note))
 await a.tap(kind==='jade'?'确认送出小桃':'确认并邀请')
 await both(pair,s=>s.q('.visiting-'+kind)&&latest(s)?.visits[0]?.kind===kind,name+'邀请自动送达')
 const id=latest(a).visits[0].id
 for(const s of pair){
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
