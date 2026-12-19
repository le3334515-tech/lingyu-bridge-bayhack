import test from 'node:test'
import assert from 'node:assert/strict'
import {service,scanInvitation,phase,enterText} from './public-service.mjs'

const lamp=s=>s.q('.duo .leaf-plate[data-motif="lantern"] [data-lantern]')
// Skip the four chapter films, then enable motion before the last submission.
function enableMotion(s){
 s.w.document.documentElement.dataset.motion='normal'
 s.w.matchMedia=query=>({matches:query.includes('max-width')})
}

test('结灯等到两份留言才在两端点亮，保存和同步不会重播，重新进入结果时灯仍亮着',async t=>{
 const visit=service(t),a=await visit()
 await a.until(()=>a.q('.duo-invite img'),'邀请')
 const b=await visit(await scanInvitation(a))
 const both=key=>Promise.all([phase(a,key),phase(b,key)])
 for(const key of ['event','tide','root']){
  await both(key)
  assert.equal(lamp(a),null)
  if(key==='tide'){
   await a.tap('下一步')
   await b.tap('下一步')
  }else{
   await enterText(a,'我在亭子等。')
   await enterText(b,'我在桥上等。')
  }
  a.signal()
 }
 await both('light')
 for(const s of [a,b]){
  assert.equal(lamp(s).dataset.lantern,'waiting')
  enableMotion(s)
 }
 await enterText(a,'下次先约好地点。','点亮桥灯')
 b.signal()
 await b.until(()=>b.q('.duo-status')?.textContent.includes('已写好'),'看见同伴的状态')
 assert.equal(lamp(a).dataset.lantern,'waiting')
 assert.equal(lamp(b).dataset.lantern,'waiting')
 await enterText(b,'好，约在亭子。','点亮桥灯')
 a.signal()
 await both('done')
 const original=lamp(a)
 for(const s of [a,b]){
  assert.equal(lamp(s).dataset.lantern,'kindle')
  for(const layer of ['.lamp-silk','.lamp-wick','.lamp-halo','.lamp-river'])
   assert.ok(lamp(s).querySelector(layer))
  assert.ok(s.btn('去游园'))
 }
 await a.tap('存入我的自卷')
 await b.tap('另开共读')
 a.signal()
 await a.until(()=>a.q('.duo-status')?.textContent.includes('对方已选'),'刷新对方去向')
 assert.equal(lamp(a),original)
 assert.equal(lamp(a).dataset.lantern,'kindle')
 await a.go('home')
 await a.go('duo')
 await phase(a,'done')
 assert.equal(lamp(a).dataset.lantern,'lit')
})

test('同机点灯直接展示留言，按动效偏好亮起或静止，示例封面不受影响',async t=>{
 for(const mode of ['kindle','lit']){
  const s=await service(t)('scroll')
  await s.until(()=>s.q('.j-card.j-0'),'四幕牌面')
  assert.equal(s.q('.j-card [data-lantern]'),null)
  await s.tap(s.q('.j-card.j-0'))
  await s.set('我在桥东。')
  await s.tap('选择分享片段')
  await s.tap(s.q('.part'))
  await s.tap('确认分享，交给云舟')
  await s.tap('我是云舟，接过来')
  await s.tap(s.q('.j-card.j-1'))
  await s.set('我在桥西。')
  await s.tap('选择分享片段')
  await s.tap(s.q('.part'))
  await s.tap('确认分享并揭晓')
  await s.tap('一起结灯')
  assert.equal(s.q('.j-focus [data-lantern]').dataset.lantern,'waiting')
  await s.set('下次一起到桥头。')
  if(mode==='kindle')enableMotion(s)
  await s.tap('点亮桥灯')
  assert.equal(s.q('.j-finale').dataset.lantern,mode)
  assert.ok(s.q('.j-finale [href="#ly-fire-lit"]'))
  assert.ok(s.q('.j-finale [data-lamp-reflection]'))
  assert.equal(s.q('.j-finale .inscription').textContent,'下次一起到桥头。')
 }
})
