import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {JSDOM,VirtualConsole} from 'jsdom'
import {fireEvent} from '@testing-library/dom'
import {motion} from '../src/scene.ts'
import {listenTime,listeningView,tideCue} from '../src/tide.ts'

const script=readFileSync('dist/'+readFileSync('dist/index.html','utf8').match(/src="(.+?\.js)"/)[1],'utf8')
const titles=['落子','听潮','寻根','结灯']

test('听潮抬手侧耳，横竖屏能看清近岸细浪且下巴始终离开水面',()=>{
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
  for(const aspect of [320/568,390/844,844/390,1440/900,21/9]){
   const [l,top,w,h]=listeningView(t,aspect).split(' ').map(Number)
   assert.ok(l<=x-30&&x+30<=l+w&&top<=y-45&&y+24<=top+h)
   if(t>.86&&t<2)assert.ok(l<=330&&400<=l+w&&574<=top+h)
  }
 }
 const low=Math.max(...earY)
 assert.ok(earY[0]<380 && low>422 && low+24<475 && earY.at(-1)<low-48)
 const crest=motion(1,tideCue+.37)
 assert.match(crest,/data-tide-wave/)
 assert.match(crest,/data-ear=/)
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

for(const route of ['scroll/cards','story/cards']){
 test(route+' 首次点牌先播对应的 SVG，跳过后可读，收回再开保留草稿',async t=>{
  const {d,q,card,read,close,until}=await deck(t,route)
  const drafts=new Map()
  for(const [i,title] of titles.entries()){
   fireEvent.click(card(i))
   await until(()=>q('.chapter-action,.j-focus'),'没有打开'+title)
   const skip=q('.chapter-action button')
   assert.ok(skip,'首次点开应先播放'+title)
   assert.equal(d.activeElement,skip,'开场焦点应在跳过按钮')
   assert.match(skip.getAttribute('aria-label'),new RegExp(title))
   assert.equal(q('.j-focus'),null)
   const svg=skip.querySelector('svg')
   assert.ok(svg.querySelector('image[href]')&&svg.lastElementChild.querySelector('path'),'应绘制湖面与人物')
   if(i===1){
    assert.ok(svg.querySelector('[data-listening] [data-ear]'),'听潮首帧应露出侧耳')
    assert.ok(svg.querySelector('[data-tide-wave]'),'听潮首帧应有水纹')
   }
   const scene=svg.querySelector('image').nextElementSibling
   const first=scene.innerHTML
   const half=i===3?svg.querySelector('.cs-joining > g'):null
   const start=half?.getAttribute('transform')
   await until(()=>scene.innerHTML!==first,title+' 应有画面变化')
   if(i===3){
    assert.ok(half,'合灯前应有手持的半盏灯')
    await until(()=>half.getAttribute('transform')!==start,'灯应随手掌移动')
    assert.equal(svg.querySelector('.cs-joining > g'),half,'行走时不应重建灯面')
    assert.equal(svg.querySelector('[data-lamp]'),null,'合拢前不绘制整盏灯')
   }
   if(i===1)fireEvent.keyDown(d.activeElement,{key:'Escape'})
   else fireEvent.click(skip)
   await until(()=>!q('.chapter-action'),'未跳过'+title)
   await read(i)
   const field=q('.j-focus textarea'),draft=title+'，我想再说一句。'
   if(route==='scroll/cards'&&(i===0||i===2))assert.ok(field,'应有可编辑的'+title)
   if(field){
    drafts.set(i,draft)
    fireEvent.input(field,{target:{value:draft}})
   }
   await close(i)
   fireEvent.click(card(i))
   await read(i)
   if(field)assert.equal(q('.j-focus textarea').value,draft)
   await close(i)
  }
  // Revisit both writable cards after the other chapters have run.
  for(const [i,draft] of drafts){
   fireEvent.click(card(i))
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
