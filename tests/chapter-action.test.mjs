import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {JSDOM,VirtualConsole} from 'jsdom'
import {fireEvent} from '@testing-library/dom'
import {motion} from '../src/scene.ts'
import {listenTime,tideCue} from '../src/tide.ts'

const script=readFileSync('dist/'+readFileSync('dist/index.html','utf8').match(/src="(.+?\.js)"/)[1],'utf8')
const titles=['落子','听潮','寻根','结灯']

test('听潮全程沿用寻根捧信时的留白侧脸、鬓发与耳坠',()=>{
 const dom=new JSDOM('<svg></svg>')
 const svg=dom.window.document.querySelector('svg')
 function portrait(index,t){
  svg.innerHTML=motion(index,t)
  const face=svg.querySelector('[data-scene-face="near"]').parentElement
  // The head turns and the pendants swing independently. Compare all painted marks.
  face.removeAttribute('transform')
  for(const pendant of face.querySelectorAll('g'))pendant.removeAttribute('transform')
  return face.outerHTML
 }
 try{
  const reference=portrait(2,1.2)
  for(const t of [0,.66,1.12,1.72,2.58,3.42])assert.equal(portrait(1,t),reference)
 }finally{dom.window.close()}
})

test('听潮抬手侧耳，近岸有细浪且下巴始终离开水面',()=>{
 const earY=[]
 for(let step=0;step<=60;step++){
  const t=step*listenTime/60
  const art=motion(1,t)
  assert.doesNotMatch(art,/NaN|Infinity|undefined/)
  const actor=art.split('data-listening=""')[1]
  const pos=actor.match(/translate\(([.\d-]+) ([.\d-]+)\)[^"]*"[^>]*><g transform="rotate\([.\d-]+\)"[^>]*><path [^>]+data-scene-face="near"/)
  assert.ok(pos,'未找到近岸侧脸')
  const x=Number(pos[1]),y=Number(pos[2])
  earY.push(y)
  assert.ok(x>0&&x<400)
 }
 const low=Math.max(...earY)
 assert.ok(earY[0]<380 && low>422 && low+24<475 && earY.at(-1)<low-48)
 const crest=motion(1,tideCue+.37)
 assert.match(crest,/data-tide-wave/)
 assert.doesNotMatch(crest,/data-ear=/)
})

async function deck(t,route,reduce=''){
 const errors=[],log=new VirtualConsole()
 log.on('jsdomError',e=>errors.push(e.message))
 log.on('error',e=>errors.push(String(e)))
 const {window:w}=new JSDOM('<!doctype html><div id="root"></div>',{
  url:'https://garden.invalid/#'+route,pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:log,
  beforeParse(win){
   // Provide only the visible SVG bounds missing in jsdom. Keep real frame timing.
   win.SVGSVGElement.prototype.getBoundingClientRect=()=>new win.DOMRect(0,0,844,390)
   win.scrollTo=()=>{}
   win.Image=class{complete=true}
   win.matchMedia=q=>({matches:reduce==='system'&&/prefers-reduced-motion/.test(q)})
   if(reduce==='setting')win.localStorage.setItem('lingyu.motion','quiet')
  }
 })
 t.after(()=>{w.close();assert.deepEqual(errors,[])})
 const d=w.document,q=s=>d.querySelector(s)
 async function until(ready,label){
  for(let i=0;i<150;i++){
   if(ready())return
   await wait(16)
  }
  assert.fail(route+' · '+label+' '+errors.join(','))
 }
 d.documentElement.dataset.edition='visit'
 w.eval(script)
 await until(()=>d.querySelectorAll('.j-card').length===4,'没有四张牌')
 const card=i=>q('.j-card.j-'+i)
 async function read(i){
  await until(()=>q('.j-focus,.chapter-action'),'没有出现画牌')
  assert.equal(q('.chapter-action'),null,'不应重复播放'+titles[i])
  assert.equal(q('.j-focus').getAttribute('aria-label'),titles[i])
  assert.equal(d.activeElement,q('.j-focus'),'打开后焦点应在'+titles[i]+'牌面')
 }
 async function close(i){
  fireEvent.click(q('.j-focus .j-exit'))
  await until(()=>!q('.j-focus,.chapter-action')&&d.activeElement===card(i),'收回后焦点应返回'+titles[i])
 }
 return {d,q,card,read,close,until}
}

test('单卡动作结束的同一帧展开正文，没有连播字幕与切幕按钮',async t=>{
 const {d,q,card,close,until}=await deck(t,'scroll/cards')
 const raf=new Map(),w=d.defaultView
 let now=1000,id=0
 w.requestAnimationFrame=fn=>{raf.set(++id,fn);return id}
 w.cancelAnimationFrame=key=>raf.delete(key)
 function tick(ms){
  now+=ms
  for(const [key,fn] of [...raf])if(raf.delete(key))fn(now)
 }
 for(const [i,duration] of [4850,3500,7200,3150].entries()){
  fireEvent.click(card(i))
  await until(()=>q('.chapter-action'),'单卡开场')
  tick(0)
  tick(duration-10)
  assert.ok(q('.chapter-action'))
  assert.equal(q('.j-focus,.film-deck,.j-track,.j-captions'),null)
  tick(20)
  assert.equal(q('.chapter-action'),null)
  assert.equal(q('.j-focus')?.getAttribute('aria-label'),titles[i])
  assert.ok(q('.j-inside')?.textContent.trim())
  await close(i)
 }
})

for(const route of ['scroll/cards','story/cards']){
 test(route+' 每张牌播放连看四幕的对应场景，跳过与再次播放均保留草稿',async t=>{
  const {d,q,card,read,close,until}=await deck(t,route)
  const scene=()=>q('.is-film .j-screen svg')
  const tab=i=>d.querySelectorAll('.j-track button')[i]
  const first=[]
  fireEvent.click(q('.j-tools .skip'))
  await until(()=>scene(),'没有连看四幕')
  for(const [i,title] of titles.entries()){
   if(i)fireEvent.click(tab(i))
   await until(()=>tab(i).getAttribute('aria-pressed')==='true','连看未切换到'+title)
   first.push(scene().innerHTML)
  }
  fireEvent.click(q('.is-film .j-tool.skip'))
  await until(()=>card(0),'没有回到四牌')
  const drafts=new Map()
  for(const [i,title] of titles.entries()){
   fireEvent.click(card(i))
   await until(()=>q('.chapter-action .j-tool.skip'),'没有打开'+title)
   const skip=q('.chapter-action .j-tool.skip')
   assert.equal(d.activeElement,skip)
   assert.equal(skip.getAttribute('aria-label'),'跳过'+title+'动画')
   assert.equal(q('.j-focus'),null)
   assert.equal(q('.chapter-action').getAttribute('aria-label'),'桃花共读 · '+title)
   assert.equal(q('.film-deck,.j-track,.j-captions'),null)
   fireEvent.keyDown(d.activeElement,{key:'ArrowRight'})
   assert.equal(q('.chapter-action').getAttribute('aria-label'),'桃花共读 · '+title)
   assert.equal(scene().getAttribute('viewBox'),'0 0 1672 941')
   assert.equal(scene().getAttribute('preserveAspectRatio'),'xMidYMid meet')
   assert.ok(scene().innerHTML===first[i],title+' 单卡首帧应与连看完全一致')
   if(i===1)assert.ok(scene().querySelector('[data-listening] [data-scene-face="near"]')&&scene().querySelector('[data-tide-wave]'))
   if(i===2)assert.ok(scene().querySelector('path[d^="M-19 2L22 1L23 -"]'),'寻根捧信')
   await until(()=>scene().innerHTML!==first[i],title+' 应有画面变化')
   assert.equal(scene().getAttribute('viewBox'),'0 0 1672 941')
   if(i===1)fireEvent.keyDown(d.activeElement,{key:'Escape'})
   else fireEvent.click(skip)
   await until(()=>!q('.chapter-action'),'未跳过'+title)
   await read(i)
   const field=q('.j-focus textarea'),draft=title+'，我想再说一句。'
   if(route==='scroll/cards'&&(i===0||i===2))assert.ok(field)
   if(field){
    drafts.set(i,draft)
    fireEvent.input(field,{target:{value:draft}})
   }
   await close(i)
  }
  for(const [i,draft] of drafts){
   fireEvent.click(card(i))
   await until(()=>q('.chapter-action .j-tool.skip'),'没有重看')
   fireEvent.click(q('.chapter-action .j-tool.skip'))
   await until(()=>!q('.chapter-action'),'没有回到画牌')
   await read(i)
   assert.equal(q('.j-focus textarea').value,draft)
   await close(i)
  }
 })
}

for(const [route,reduce] of [['scroll/cards','setting'],['story/cards','system']]){
 test(route+' 开启减少动态效果直接看牌 · '+reduce,async t=>{
  const {card,read,close}=await deck(t,route,reduce)
  for(let i=0;i<titles.length;i++){
   fireEvent.click(card(i))
   await read(i)
   await close(i)
  }
 })
}
