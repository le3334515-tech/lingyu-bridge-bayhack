import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screen,wait} from './screen.mjs'
import {canvasForTests} from './canvas.mjs'

const base='https://le3334515-tech.github.io/lingyu-bridge'
const storage='lingyu.publicDuo.v1'
const code='QRSTU23456'
const seat=(role,code)=>({role,code,room:'room-'+role,token:'test-'+role,expires:Date.now()+600000})
const host=seat('a','ABCDE78923'),guest=seat('b',code)
const field=s=>s.q('.duo-public .join-code')
const submit=s=>s.q('.duo-public form button[type=submit],.duo-public form button:not([type])')
const current=s=>JSON.parse(s.w.sessionStorage.getItem(storage)||'null')
const offline=()=>{throw Error('test network unavailable')}

// A request can finish after the user has already chosen another invitation.
// Deliberately let delayed replies reach the client even if it cancelled fetch.
async function lobby(t,{create=()=>host,join=()=>guest,scan,previous}={}){
 const calls=[]
 const s=await screen(t,{base,async send(_,init){
  const body=JSON.parse(init.body)
  calls.push(body)
  if(body.action==='create')return Response.json(await create())
  if(body.action==='join')return Response.json(await join())
  return Response.json({phase:'waiting',online:{a:true,b:false},submitted:{a:false,b:false}})
 }},scan?'duo/'+scan:'duo',{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.TextEncoder=TextEncoder
  canvasForTests(w)
  if(previous)w.sessionStorage.setItem(storage,JSON.stringify(previous))
 }})
 await s.until(()=>field(s)&&calls.length,'邀请页发起请求')
 return {...s,calls,joinedCodes:()=>calls.filter(c=>c.action==='join').map(c=>c.code)}
}

test('自动建房慢于输入时保留原输入框、未输完的文字和焦点',async t=>{
 const create=Promise.withResolvers()
 const s=await lobby(t,{create:()=>create.promise})
 const input=field(s),raw='qRstu 2'
 input.focus()
 await s.set(raw,'.join-code')
 create.resolve(host)
 await s.until(()=>current(s)?.room===host.room,'收到建房结果')
 await wait()
 assert.ok(field(s)===input,'建房完成不应卸载同行码输入框')
 assert.equal(input.value,raw)
 assert.ok(s.w.document.activeElement===input,'输入期间应保留焦点')
})

test('自动建房尚未返回也可立即加入对方，迟到的建房响应不会覆盖已加入的房间',async t=>{
 const create=Promise.withResolvers()
 const s=await lobby(t,{create:()=>create.promise})
 try{
  await s.set('qrstu 23456','.join-code')
  assert.ok(!submit(s).disabled,'输入完整同行码即可加入')
  await s.tap(submit(s))
  await s.until(()=>current(s)?.room===guest.room,'加入优先')
 }finally{create.resolve(host)}
 await wait()
 assert.deepEqual(s.joinedCodes(),[code])
 assert.equal(current(s)?.room,guest.room)
 assert.ok(!s.calls.some(c=>c.action==='sync'&&c.room===host.room))
})

for(const [kind,raw] of [
 ['手输分组码','qrstu 23456'],
 ['全角字母数字','ＱＲＳＴＵ２３４５６'],
 ['零宽字符','QR\u200bSTU\u200d23\u2060456'],
 ['带标签的同行码','同行码：qrstu 23456'],
 ['完整邀请链接',base+'/#duo/'+code],
 ['带版本的邀请链接',base+'/?v=1511b#duo/'+code]
]){
 test('自动建房失败后仍可用'+kind+'加入，提交大写的十位码',async t=>{
  const s=await lobby(t,{create:offline})
  await s.set(raw,'.join-code')
  assert.ok(!submit(s).disabled,'合法同行码应可提交')
  await s.tap(submit(s))
  assert.deepEqual(s.joinedCodes(),[code])
  await s.until(()=>current(s)?.room===guest.room,'手动加入房间')
 })
}

test('加入时网络中断，保留原文，可直接点加入重试',async t=>{
 let first=true
 const s=await lobby(t,{join:()=>{
  if(first){first=false;return offline()}
  return guest
 }})
 await s.until(()=>current(s)?.room===host.room,'已生成本机邀请')
 const raw='qrsTu-23456'
 await s.set(raw,'.join-code')
 await s.tap(submit(s))
 assert.deepEqual(s.joinedCodes(),[code])
 assert.equal(field(s).value,raw)
 assert.equal(current(s)?.room,host.room)
 await s.tap(submit(s))
 await s.until(()=>current(s)?.room===guest.room,'重试后加入')
 assert.deepEqual(s.joinedCodes(),[code,code])
})

test('扫码加入失败保留扫描的码和原房间，不自动另建房间',async t=>{
 const s=await lobby(t,{scan:code,previous:host,join:offline})
 await s.until(()=>s.joinedCodes().length===1,'自动尝试扫码加入')
 await wait()
 assert.equal(field(s).value,code)
 assert.ok(!submit(s).disabled,'扫码失败可手动重试')
 assert.equal(current(s)?.room,host.room)
 assert.ok(!s.calls.some(c=>c.action==='create'))
})


test('内置小键盘可清空、退格、切回原输入框并加入，最多十位',async t=>{
 const s=await lobby(t,{create:offline})
 const press=async key=>s.tap(s.all('#code-keys button').find(b=>b.textContent===key))
 await s.tap(s.q('.code-toggle'))
 await press('K')
 await press('清空')
 assert.equal(field(s).value,'')
 await press('Z')
 await press('退格')
 for(const key of code)await press(key)
 await press('X')
 assert.equal(field(s).value,code)
 assert.equal(submit(s).disabled,false)
 await s.tap(s.q('.code-toggle'))
 assert.equal(field(s).readOnly,false)
 assert.equal(field(s).value,code)
 await s.tap(submit(s))
 assert.deepEqual(s.joinedCodes(),[code])
})

test('输入法正在选词时不吞字也不提交，粘贴邀请后可替换已有草稿',async t=>{
 const s=await lobby(t,{create:offline})
 const input=field(s)
 input.focus()
 const event=name=>new s.w.Event(name,{bubbles:true,cancelable:true})
 input.dispatchEvent(event('compositionstart'))
 await s.set('qy中文','.join-code')
 assert.equal(input.value,'qy中文')
 assert.ok(submit(s).disabled)
 await s.set('abcde56789','.join-code')
 input.form.dispatchEvent(event('submit'))
 assert.deepEqual(s.joinedCodes(),[])
 input.dispatchEvent(event('compositionend'))
 const pasted=event('paste')
 Object.defineProperty(pasted,'clipboardData',{value:{getData:()=>base+'/#duo/'+code}})
 input.dispatchEvent(pasted)
 await wait()
 assert.ok(pasted.defaultPrevented)
 assert.equal(input.value,code)
 await s.tap(submit(s))
 assert.deepEqual(s.joinedCodes(),[code])
})
