import {test} from 'node:test'
import assert from 'node:assert/strict'
import {room,runServer} from './http-client.mjs'
import {screen} from './screen.mjs'
import {phase,scanInvitation,service} from './public-service.mjs'

const key='lingyu.names.v1'
const local=s=>JSON.parse(s.w.localStorage.getItem(key))
const avatar=s=>s.q('.mast button:is(.switch,.account)')
const field='.profile-menu input[aria-label=我的昵称]'
async function edit(s,previous,next,save=true){
 if(!s.q('.profile-menu'))await s.tap(avatar(s))
 assert.equal(s.q('.handoff'),null)
 await s.tap('修改昵称')
 assert.equal(s.all('.profile-menu input').length,1)
 assert.equal(s.q(field).value,previous)
 await s.set(next,field)
 await s.tap(save?'保存':'取消')
 await s.until(()=>!s.q(field)&&avatar(s)?.textContent===(save?next:previous),'头像更新')
}

test('头像仅编辑当前本机角色，取消不写入，切换后另一人的昵称独立保存',async t=>{
 const {a}=await runServer(t)
 const initial={a:'南枝',b:'北辰'}
 const s=await screen(t,a,'home',{configure(w){w.localStorage.setItem(key,JSON.stringify(initial))}})
 assert.doesNotMatch(s.q('.garden-foot').textContent,/改名|修改昵称/)
 await edit(s,'南枝','不保存',false)
 assert.deepEqual(local(s),initial)
 await edit(s,'南枝','青禾')
 assert.deepEqual(local(s),{a:'青禾',b:'北辰'})
 if(!s.q('.profile-menu'))await s.tap(avatar(s))
 await s.tap('切换角色')
 const roles=s.all('.profile-role')
 assert.equal(roles.length,2)
 assert.match(roles[0].textContent,/青禾/)
 assert.match(roles[1].textContent,/北辰/)
 assert.equal(roles[0].getAttribute('aria-current'),'true')
 await s.tap(roles[1])
 assert.equal(avatar(s).textContent,'北辰')
 assert.equal(s.q('.profile-menu,.handoff'),null)
 await edit(s,'北辰','秋月')
 assert.deepEqual(local(s),{a:'青禾',b:'秋月'})
 assert.equal(s.changes,0)
})

test('公网头像列表展示当前角色和两个头像，返回或关闭不换人，直接选中后记录本次选择',async t=>{
 const visit=service(t)
 const s=await visit('single',{'lingyu.role':'b'},{[key]:JSON.stringify({a:'青禾',b:'秋月'})})
 const open=async()=>{
  await s.tap(avatar(s))
  await s.tap('切换角色')
  assert.ok(s.q('.profile-switcher'))
  assert.equal(s.q('.handoff'),null)
  assert.equal(s.all('.profile-role[aria-current="true"]').length,1)
  const current=s.q('.profile-role[aria-current="true"]')
  assert.ok(current.textContent.includes(avatar(s).textContent))
  assert.equal(current.querySelector('img').src,avatar(s).querySelector('img').src)
  assert.equal(new Set(s.all('.profile-role img').map(img=>img.src)).size,2)
 }
 assert.equal(avatar(s).textContent,'秋月')
 await open()
 await s.tap(s.q('.profile-back'))
 assert.equal(s.q('.profile-switcher'),null)
 assert.ok(s.btn('修改昵称'))
 await s.tap('切换角色')
 await s.tap(s.q('.profile-close'))
 assert.equal(s.q('.profile-menu'),null)
 assert.equal(avatar(s).textContent,'秋月')
 assert.equal(s.w.sessionStorage.getItem('lingyu.role'),'b')
 await open()
 await s.tap(s.q('.profile-role:not([aria-current="true"])'))
 assert.equal(s.q('.profile-menu,.handoff'),null)
 assert.equal(s.w.location.hash,'#single')
 assert.equal(avatar(s).textContent,'青禾')
 assert.equal(s.w.sessionStorage.getItem('lingyu.role'),'a')
 await open()
 assert.deepEqual(local(s),{a:'青禾',b:'秋月'})
 assert.deepEqual(s.calls,[])
})

test('自建账号从头像更名，同行人同步新昵称，指定其他用户也只能修改本人',async t=>{
 const {a,b,c}=await room(t)
 const s=await screen(t,b)
 await edit(s,'舟','小舟')
 assert.equal((await a.sync()).member.peer,'小舟')
 assert.equal((await b.sync()).member.name,'小舟')
 await c.call('rename',{name:'春风'},401)
 await b.call('rename',{uid:a.state.member.uid,role:'a',name:'轻舟'})
 const {member}=await a.sync()
 assert.equal(member.name,'满')
 assert.equal(member.peer,'轻舟')
 assert.equal((await b.sync()).member.peer,'满')
})

test('公网设备不会自动上报旧版保存在本机的两个人的昵称',async t=>{
 const visit=service(t)
 const old={[key]:JSON.stringify({a:'旧昵称',b:'旧称呼'})}
 const a=await visit('home',{},old)
 await edit(a,'旧昵称','未确认',false)
 await a.tap(a.q('.gate-chao'))
 await a.until(()=>a.q('.duo-invite img'),'专属邀请二维码')
 const b=await visit(await scanInvitation(a),{},old)
 await Promise.all([phase(a,'event'),phase(b,'event')])
 for(const s of [a,b]){
  assert.deepEqual(s.profileUpdates,[])
  assert.doesNotMatch(JSON.stringify(s.syncs),/旧昵称|旧称呼|未确认/)
 }
})

test('两台设备都用本机角色 a 改名，扫码后各自的昵称归入正确的房间席位',async t=>{
 const visit=service(t)
 const a=await visit('home'),b=await visit('home')
 await edit(a,'小满','临溪')
 await edit(b,'小满','听雨')
 for(const [s,name] of [[a,'临溪'],[b,'听雨']]){
  assert.deepEqual(local(s),{a:name,b:'云舟'})
  assert.deepEqual(s.calls,[])
 }
 await a.tap(a.q('.gate-chao'))
 await a.until(()=>a.q('.duo-invite img'),'专属邀请二维码')
 await b.go(await scanInvitation(a))
 await Promise.all([phase(a,'event'),phase(b,'event')])
 assert.deepEqual([a.seats[0].role,b.seats[0].role],['a','b'])
 for(const [s,mine,peer] of [[a,'临溪','听雨'],[b,'听雨','临溪']]){
  s.signal()
  await s.until(()=>s.q('.duo-card.peer .card-owner')?.textContent===peer,'对方的牌显示对方昵称',8500)
  assert.equal(s.q('.duo-card.mine .card-owner').textContent,mine+' · 我')
  assert.ok(s.syncs.some(sync=>sync.name===mine))
  assert.ok(s.profileUpdates.every(update=>update.name===mine&&update.names===undefined))
 }
})
