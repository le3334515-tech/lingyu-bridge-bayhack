import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screen} from './screen.mjs'

// Recreate the document on refresh. Only the URL and the two browser stores survive.
async function open(t,previous){
 const route=previous?.w.location.hash.slice(1)||'home'
 const requests=[]
 const app=await screen(t,{base:'https://garden.invalid',send:path=>requests.push(path)},route,{
  configure(w){
   w.document.documentElement.dataset.edition='visit'
   if(previous)for(const key of ['localStorage','sessionStorage']){
    for(const [k,v] of Object.entries(previous.w[key]))w[key].setItem(k,v)
   }
  }
 })
 if(previous)previous.close()
 t.after(()=>assert.deepEqual(requests,[],'同机体验不应提交资料'))
 return app
}
function hidden(a,...words){
 const html=a.w.document.body.innerHTML
 for(const word of words)assert.ok(!html.includes(word),'页面仍含上一人的文字')
}
async function pass(a,name,...words){
 await a.tap(a.q('.ft-give'))
 assert.ok(a.q('.handoff'))
 assert.equal(a.all('input,textarea,.ft-frame,.tc-twins,.ft-own').length,0)
 hidden(a,...words)
 await a.tap('我是'+name+'，接过来')
}
async function visit(a,label){
 const row=a.all('.ft-picture').find(el=>el.querySelector('strong').textContent===label)
 assert.ok(row,label)
 await a.tap(row)
}
const title='下雨那天错过了末班车'
async function create(t){
 const a=await open(t)
 await a.tap(a.q('.ft-first .ft-menu'))
 await visit(a,'桃花共读')
 assert.ok(a.btn('开启同机共读').disabled)
 await a.set(title)
 await a.tap('开启同机共读')
 await a.until(()=>a.all('.cs-card').length===4,'桃花共读牌组')
 return a
}
const card=(a,i)=>a.tap(a.q('.cs-card.j-'+i))
const close=a=>a.tap(a.q('.ft-sheet header button[aria-label="收回"]'))
async function write(a,text){
 await a.tap('自己写')
 await a.set(text,'.ft-own textarea')
}
async function share(a,text){
 if(text)await write(a,text)
 await a.tap('预览原话')
 assert.ok(!a.q('.tc-twins'),'预览未确认时不显示对方原话')
 await a.tap('确认分享')
}
const sayings=a=>a.all('.tc-saying').map(el=>el.textContent)
const states=a=>a.all('.cs-card').map(el=>el.dataset.state)

test('三种首次体验都只需三次点击，对岸固定选小店喝茶，揭晓前没有对方原话',async t=>{
 const peer='今天有点累，想挨着你坐一会儿，不说话也好。'
 for(const [label,answer] of [
  ['沿河走走','我想牵着你的手，沿河慢慢走到日落。'],
  ['小店喝茶','我想找个安静的地方，跟你聊聊最近的事。'],
  ['窝着听歌','我想和你窝在一起，轮流放最近喜欢的歌。']
 ]){
  const a=await open(t)
  await a.tap(a.q('.ft-entry'))
  await a.tap(label)
  assert.equal(a.q('.tc-preview p').textContent,answer)
  hidden(a,peer)
  await a.tap('一起翻开')
  assert.deepEqual(a.all('.tc-title').map(el=>el.textContent),[label,'小店喝茶'])
  assert.deepEqual(sayings(a),[answer,peer])
  await a.tap(a.q('.tc-pair'))
  assert.equal(a.all('.tc-option').length,3)
  hidden(a,answer,peer)
 }
})

test('示例预览可重选，同机抽题需两人分别确认',async t=>{
 const a=await open(t)
 await a.tap(a.q('.ft-entry'))
 assert.match(a.body(),/体验示例，对方为预设回答/)
 assert.deepEqual(a.all('.tc-option').map(el=>el.textContent),['沿河走走','小店喝茶','窝着听歌'])
 await a.tap('沿河走走')
 await a.tap(a.q('.tc-dismiss'))
 assert.equal(a.w.localStorage.getItem('lingyu.sample.daily.v1'),null)
 await a.tap('小店喝茶')
 await a.tap('一起翻开')
 assert.deepEqual(sayings(a),['我想找个安静的地方，跟你聊聊最近的事。','今天有点累，想挨着你坐一会儿，不说话也好。'])
 assert.equal(a.w.localStorage.getItem('lingyu.duets.v1'),null)
 await a.tap('结束体验')
 await a.tap(a.q('.ft-menu'))
 await visit(a,'桥边抽题')
 await a.tap('窝着听歌')
 const first=a.q('.tc-preview p').textContent
 await a.tap('确认分享')
 assert.ok(a.q('.ft-wait .ft-sealed'))
 await pass(a,'云舟',first)
 hidden(a,first)
 await a.tap('沿河走走')
 const second=a.q('.tc-preview p').textContent
 hidden(a,first)
 await a.tap('确认分享')
 assert.deepEqual(sayings(a),[second,first])
 await a.tap('撤回我的牌')
 assert.equal(a.q('.tc-twins'),null)
 await pass(a,'小满',second)
 assert.ok(a.q('.ft-wait'))
 hidden(a,second)
})

test('周五改约的八句示例逐张揭晓，重试只重置这次示例',async t=>{
 const a=await open(t)
 const lines=[
  ['我已经换好衣服了。看到你说改天，我回了句「都行」。','我一听说要加班，就问你能不能改到周日。'],
  ['我其实盼了一整周。你那么快就说改天，我以为你没那么想见我。','我也很想见你。那晚只剩半小时，我想把整个周日都留给你。'],
  ['以前说过几次失望，被人说太敏感。后来我就习惯说「没事」。','以前我一着急就乱答应，后来又做不到。我怕再让人白等。'],
  ['我会告诉你「我有点失落，但我还是想见你」。','我会先告诉你我也很期待，再跟你一起商量改到哪天。']
 ]
 await a.tap(a.q('.ft-entry'))
 await a.tap('小店喝茶')
 await a.tap('一起翻开')
 await a.tap('试读周五改约')
 assert.match(a.body(),/体验示例，对方为预设回答/)
 for(const [i,[mine,peer]] of lines.entries()){
  await card(a,i)
  const others=lines.filter((_,j)=>j!==i).flat()
  hidden(a,peer,...others)
  await a.tap(mine)
  await a.tap('预览原话')
  assert.equal(a.q('.ft-confirm blockquote').textContent,mine)
  hidden(a,peer,...others)
  await a.tap('确认分享')
  assert.deepEqual(sayings(a),[mine,peer])
  hidden(a,...others)
  await a.tap(a.q('.tc-pair'))
  hidden(a,...lines.flat())
 }
 assert.deepEqual(states(a),Array(4).fill('open'))
 await a.tap('重试示例')
 await a.tap('确认重试')
 assert.deepEqual(states(a),Array(4).fill('empty'))
 assert.equal(a.w.localStorage.getItem('lingyu.sample.daily.v1'),'1')
 assert.equal(a.w.localStorage.getItem('lingyu.duets.v1'),null)
})

test('同一轮八次独立作答，只揭晓当前牌。单张撤回、重写不影响其余三张',async t=>{
 const a=await create(t)
 const left=['我没赶上最后一趟车。','我很怕让你白等。','上次也让朋友多等了一会。','我想早点告诉你我在哪里。']
 const right=['我在路口看见了你。','那时我有点担心你。','我也遇到过下大雨的夜晚。','我愿意在路口等你。']
 const all=[...left,...right]
 const others=i=>all.filter((_,j)=>j%4!==i)
 const round=()=>a.w.location.hash.split('~')[0]
 const id=round()
 await card(a,0)
 for(const [i,line] of left.entries()){
  assert.equal(round(),id)
  await share(a,line)
  assert.ok(a.q('.ft-wait .ft-sealed'))
  hidden(a,...others(i))
  if(i<3)await a.tap('下一张 · '+['听潮','寻根','结灯'][i])
 }
 assert.deepEqual(states(a),Array(4).fill('waiting'))
 await pass(a,'云舟',...all)
 assert.deepEqual(states(a),Array(4).fill('empty'))
 await close(a)
 for(const [i,line] of right.entries()){
  await card(a,i)
  assert.equal(round(),id)
  hidden(a,...all)
  await write(a,line)
  await a.tap('预览原话')
  hidden(a,...left)
  await a.tap('确认分享')
  const pair=[line,left[i]]
  assert.deepEqual(sayings(a),pair)
  hidden(a,...others(i))
  await a.tap(a.q('.tc-pair'))
  hidden(a,...all)
  assert.deepEqual(states(a),right.map((_,j)=>j<=i?'open':'empty'))
  await card(a,i)
  assert.deepEqual(sayings(a),pair)
  hidden(a,...others(i))
  await close(a)
 }
 await card(a,1)
 await pass(a,'小满',...all)
 assert.deepEqual(sayings(a),[left[1],right[1]])
 await a.tap('撤回我的牌')
 await a.tap('确认撤回')
 assert.deepEqual(states(a),['open','draft','open','open'])
 hidden(a,...right)
 await pass(a,'云舟',...all)
 assert.deepEqual(states(a),['open','waiting','open','open'])
 assert.ok(a.q('.ft-wait'))
 hidden(a,...left)
 await close(a)
 for(const i of [3,0,2]){
  await card(a,i)
  assert.deepEqual(sayings(a),[right[i],left[i]])
  hidden(a,...others(i))
  await close(a)
 }
 await card(a,1)
 await pass(a,'小满',...all)
 assert.equal(a.q('.ft-own textarea').value,left[1])
 const revised='我想让你知道，我也很期待见面。'
 await a.set(revised,'.ft-own textarea')
 await share(a)
 await pass(a,'云舟',...all,revised)
 assert.deepEqual(sayings(a),[right[1],revised])
 assert.deepEqual(states(a),Array(4).fill('open'))
 hidden(a,left[1],...others(1))
 assert.equal(JSON.parse(a.w.localStorage.getItem('lingyu.duets.v1')).length,1)
})

test('四张题各自保存进度，观心只回填草稿，交接与刷新均遮住上一人的内容',async t=>{
 let a=await create(t)
 const questions=['你记得哪一刻？','那时你没说出口的是什么？','以前也有过这种感觉吗？','下次，你愿意试试什么？']
 for(const [i,name] of ['落子','听潮','寻根','结灯'].entries()){
  await card(a,i)
  assert.equal(a.q('.ft-sheet').getAttribute('aria-label'),name)
  assert.equal(a.q('.ft-editor h2').textContent,questions[i])
  await close(a)
 }
 await card(a,0)
 const fact='你跑过来把伞递给了我。',feeling='我当时很感动。'
 await write(a,fact)
 await a.tap('先理一理')
 assert.equal(a.q('.thinking-card textarea').value,fact)
 await a.tap('我感到')
 await a.set(feeling,'.thinking-card textarea')
 await a.tap('预览')
 assert.ok(!a.w.localStorage.getItem('lingyu.duets.v1').includes(feeling))
 await a.tap('带回我的牌')
 assert.equal(a.q('.ft-own textarea').value,fact+'\n'+feeling)
 assert.equal(a.q('.j-0').dataset.state,'draft')
 await share(a)
 assert.equal(a.q('.j-0').dataset.state,'waiting')
 assert.ok(a.q('.ft-wait .ft-sealed'))
 await a.tap('下一张 · 听潮')
 const note='我还没想清楚的心事。'
 await write(a,note)
 a=await open(t,a)
 assert.equal(a.q('.ft-own textarea').value,note)
 await a.tap(a.q('.ft-give'))
 a=await open(t,a)
 assert.ok(a.q('.handoff'),'交接途中刷新仍应保留遮挡')
 hidden(a,note,feeling,fact,title)
 await a.tap('我是云舟，接过来')
 hidden(a,note,feeling,fact)
 await close(a)
 await card(a,0)
 hidden(a,note,feeling,fact)
 const answer='我担心你在站台等很久。'
 await share(a,answer)
 assert.deepEqual(sayings(a),[answer,fact+'\n'+feeling])
 hidden(a,note)
 await a.tap('撤回我的牌')
 await a.tap('确认撤回')
 hidden(a,fact,feeling)
 await pass(a,'小满',answer)
 assert.ok(a.q('.ft-wait'))
 hidden(a,answer)
})

test('寻根可私藏，重新进入后只公开本人选中的一句',async t=>{
 let a=await create(t)
 const secret='我藏着一本红色日记。',line='我想起以前也淋过一场雨。'
 await card(a,2)
 await write(a,secret+line)
 await a.tap('这次先留给自己')
 assert.equal(a.q('.j-2').dataset.state,'private')
 await close(a)
 await card(a,2)
 a=await open(t,a)
 assert.equal(a.q('.ft-own blockquote').textContent,secret+line)
 await pass(a,'云舟',secret,line)
 hidden(a,secret,line)
 const peer='我也想起了一个老朋友。'
 await share(a,peer)
 assert.ok(a.q('.ft-wait'))
 hidden(a,secret,line)
 await pass(a,'小满',peer)
 hidden(a,peer)
 await a.tap('编辑或选一句分享')
 await a.tap('只选「'+line+'」')
 assert.equal(a.q('.ft-confirm blockquote').textContent,line)
 hidden(a,secret,peer)
 await a.tap('确认分享')
 assert.deepEqual(sayings(a),[line,peer])
 await pass(a,'云舟',secret)
 assert.deepEqual(sayings(a),[peer,line])
 hidden(a,secret)
})

test('两人错时交牌，首页优先续读未读原话，读完后消除提醒',async t=>{
 let a=await create(t)
 const first='其实我怕你在雨中白等。',second='原来我们想到一起了。'
 await card(a,1)
 await share(a,first)
 await close(a)
 await a.tap(a.q('.ft-back'))
 await a.tap(a.q('.ft-menu'))
 await pass(a,'云舟',first)
 await a.tap('回到桥边')
 a=await open(t,a)
 assert.ok(a.q('.ft-entry i'))
 await a.tap(a.q('.ft-entry'))
 assert.equal(a.q('.ft-sheet').getAttribute('aria-label'),'听潮')
 hidden(a,first)
 await share(a,second)
 assert.deepEqual(sayings(a),[second,first])
 await close(a)
 await a.tap(a.q('.ft-back'))
 await a.tap(a.q('.ft-menu'))
 await pass(a,'小满',second)
 await a.tap('回到桥边')
 a=await open(t,a)
 assert.ok(a.q('.ft-entry i'))
 await a.tap(a.q('.ft-entry'))
 assert.deepEqual(sayings(a),[first,second])
 await close(a)
 await a.tap(a.q('.ft-back'))
 assert.ok(a.q('.ft-entry'))
 assert.equal(a.q('.ft-entry i'),null)
})

test('结灯由另一人确认，两人分次添灯和茶，刷新后可从园中旧物重访并撤回收藏',async t=>{
 let a=await create(t)
 const first='我想早点出门。',second='我愿意提前查车次。',pledge='一起留出十分钟走到车站。'
 await card(a,3)
 await share(a,first)
 assert.ok(!a.btn('一起留句话'))
 await pass(a,'云舟',first)
 hidden(a,first)
 await share(a,second)
 await a.tap('一起留句话')
 await a.set(pledge,'textarea[aria-label="桥灯约定"]')
 await a.tap('预览约定')
 await a.tap('我同意，邀请确认')
 assert.match(a.body(),/等待共同确认/)
 assert.equal(a.btn('同意收藏'),undefined)
 await pass(a,'小满',pledge,first,second)
 await a.tap('同意收藏')
 assert.match(a.body(),/已一起收藏到桥灯/)
 await a.tap('灯下小桌')
 await a.tap('放好桥灯')
 assert.ok(a.q('.night-window.phase-1'))
 await pass(a,'云舟',pledge,first,second)
 await a.tap('灯下小桌')
 await a.tap('放好茶盏')
 assert.ok(a.q('.night-window.phase-3'))
 await a.tap('结束这一轮')
 a=await open(t,a)
 await a.tap(a.q('.ft-menu'))
 await visit(a,'园中旧物')
 await visit(a,pledge)
 assert.deepEqual(sayings(a),[second,first])
 await a.tap('灯下小桌')
 assert.ok(a.q('.night-window.phase-3'))
 a=await open(t,a)
 await a.tap('撤回收藏')
 hidden(a,pledge)
 await pass(a,'小满',pledge)
 hidden(a,pledge)
 assert.deepEqual(sayings(a),[first,second])
})
