import {test} from 'node:test'
import assert from 'node:assert/strict'
import {eventId,room} from './http-client.mjs'
import {screen} from './screen.mjs'

test('两人到齐自动开场，四幕按顺序播放动画，展示牌面前无法输入或跳到下一步',async t=>{
 const {a,b}=await room(t)
 const frames=new Map()
 let next=0,now=1000
 const tick=ms=>{
  now+=ms
  for(const [id,f] of [...frames])if(frames.delete(id))f(now)
 }
 const session=eventId()
 const peer=(action='sync',detail={})=>b.call('duo',{action,session,room:b.state.member.room,...detail})
 const s=await screen(t,a,'duo',{motion:true,configure(w){
  w.SVGSVGElement.prototype.getBoundingClientRect=()=>new w.DOMRect(0,0,844,390)
  w.Image=class{complete=true}
  w.requestAnimationFrame=f=>{frames.set(++next,f);return next}
  w.cancelAnimationFrame=id=>frames.delete(id)
 }})
 await s.until(()=>s.body().includes('已加入'),'等待对方')
 assert.equal(s.q('.chapter-action,textarea'),null)
 const {round}=await peer()
 s.signal()
 for(const [phase,name,duration] of [['event','落子',4850],['tide','听潮',3500],['root','寻根',7200],['light','结灯',3150]]){
  await s.until(()=>s.q('.chapter-action')?.getAttribute('aria-label')==='桃花共读 · '+name,name+'动画')
  tick(0);tick(duration-10)
  assert.ok(s.q('.chapter-action [data-ink-frame]'))
  assert.equal(s.q('.duo,textarea'),null)
  tick(25)
  assert.equal(s.q('.duo').dataset.phase,phase)
  assert.equal(s.q('.duo-progress [aria-current]').textContent,name)
  if(phase==='event'||phase==='tide'){
   assert.equal(s.q('.duo textarea,.j-heading p,.j-heading .j-seal'),null)
   assert.equal(s.q('.j-front > .j-seal').textContent,phase==='event'?'壹':'贰')
   assert.equal(s.q('.duo-card.peer').dataset.face,phase==='event'?'back':'front')
   if(phase==='tide'){
    assert.ok(s.q('.duo-card.peer .card-turn.reveal .card-before[aria-hidden=true]'))
    assert.deepEqual(s.all('.duo-hand article p').map(p=>p.textContent),['我写下落子','对方写下落子'])
   }
  }
  await peer('submit',{round,phase,text:phase==='tide'?undefined:'对方写下'+name})
  if(phase==='event')await s.tap(s.q('.duo-card.mine .card-open'))
  if(phase!=='tide')await s.set('我写下'+name)
  await s.tap(phase==='tide'?'下一步':phase==='light'?'点亮桥灯':'写好了')
 }
 await s.until(()=>s.q('.duo[data-phase=done]'),'共同留言')
 assert.deepEqual(s.all('.duo-pair p').map(node=>node.textContent),['我写下结灯','对方写下结灯'])
 assert.ok(s.btn('去游园'))
})
