import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM,VirtualConsole} from 'jsdom'
import {fireEvent} from '@testing-library/dom'

const scenes=[['落子','stone'],['听潮','tide'],['寻根','root'],['结灯','lantern']]

async function openBook(t,file,route){
 const vc=new VirtualConsole(),errors=[]
 vc.on('jsdomError',e=>errors.push(e.message))
 const dom=new JSDOM(readFileSync((process.env.LINGYU_OUTPUT||'release')+'/'+file+'.html','utf8'),{
  url:'file:///book.html#'+route,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   w.scrollTo=()=>{}
   w.matchMedia=()=>({matches:false})
   w.SVGSVGElement.prototype.getBoundingClientRect=()=>new w.DOMRect(0,0,390,844)
  }
 })
 const d=dom.window.document
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[])})
 const until=async ready=>{
  for(let i=0;i<90;i++){
   if(ready())return
   await new Promise(done=>setTimeout(done,20))
  }
  assert.ok(ready(),String(ready))
 }
 await until(()=>d.querySelectorAll('.j-card').length===4)
 return {d,until}
}

for(const [file,route] of [['桃花共读','scroll/cards'],['灵语桥','story/cards']]){
 test(file+'大小牌只显示底图，点牌与重播均为同一幅全景，草稿与焦点保留',async t=>{
  const {d,until}=await openBook(t,file,route)
  for(const [i,[name,effect]] of scenes.entries()){
   const card=d.querySelector('.j-card.j-'+i)
   const small=card.querySelector('.leaf-plate')
   assert.equal(small.dataset.motif,effect)
   const action=async replay=>{
    await until(()=>d.querySelector('.chapter-action.is-film .j-screen svg [data-ink-frame]'))
    const button=d.querySelector('.chapter-action .j-tool.skip')
    const svg=d.querySelector('.chapter-action .j-screen svg')
    assert.equal(button.getAttribute('aria-label'),'跳过'+name+'动画')
    assert.equal(d.querySelector('.chapter-action').getAttribute('aria-label'),'桃花共读 · '+name)
    assert.equal(d.querySelector('.film-deck,.j-track,.j-captions'),null)
    assert.equal(svg.getAttribute('viewBox'),'0 0 1672 941')
    assert.equal(svg.getAttribute('preserveAspectRatio'),'xMidYMid meet')
    assert.ok(d.querySelector('.chapter-action [aria-label="暂停"]'))
    assert.ok(svg.querySelector('[data-scene-face="near"]'))
    if(i===1)assert.ok(svg.querySelector('[data-listening]'))
    if(i===3)assert.ok(svg.querySelector('[data-bridge-pair]'))
    if(replay)assert.ok(d.querySelector('.j-focus').closest('[inert]'))
    else assert.equal(d.querySelector('.j-focus'),null)
    fireEvent.click(button)
    await until(()=>!d.querySelector('.chapter-action')&&d.querySelector('.j-focus')?.getAttribute('aria-label')===name)
   }
   fireEvent.click(card)
   await action(false)
   const dialog=d.querySelector('.j-focus'),large=dialog.querySelector('.leaf-plate')
   for(const plate of [small,large]){
    assert.equal(plate.dataset.motif,effect)
    assert.equal(Number(plate.querySelector('image').getAttribute('x')),0-418*i)
    assert.ok(plate.querySelector('image').getAttribute('href').startsWith('data:image/webp'))
    assert.equal(plate.querySelector('.leaf-accents,[data-cue],animate,path,circle,ellipse'),null)
   }
   const field=dialog.querySelector('textarea')
   if(field)fireEvent.input(field,{target:{value:'重播时要留下这一句'}})
   fireEvent.click(dialog.querySelector('.leaf-replay'))
   await action(true)
   assert.ok(d.querySelector('.j-focus')===dialog)
   assert.equal(dialog.closest('[inert]'),null)
   if(field)assert.equal(dialog.querySelector('textarea').value,'重播时要留下这一句')
   fireEvent.click(dialog.querySelector('.j-exit'))
   await until(()=>!d.querySelector('.j-focus,.chapter-action'))
   assert.ok(d.activeElement===card)
   fireEvent.click(card)
   await action(false)
   if(field)assert.equal(d.querySelector('.j-focus textarea').value,'重播时要留下这一句')
   fireEvent.click(d.querySelector('.j-focus .j-exit'))
   await until(()=>!d.querySelector('.j-focus,.chapter-action')&&d.activeElement===card)
  }
 })
}
