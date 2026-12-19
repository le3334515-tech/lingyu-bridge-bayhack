import {test} from 'node:test'
import assert from 'node:assert/strict'
import {motion,pebble,waterPoint,finale,impact,definitions} from '../src/scene.ts'
import {Resvg} from '@resvg/resvg-js'
import {landingTime,letterPetal,peachDrift} from '../src/peachDrift.ts'
import {rootWater} from '../src/rootWater.ts'
import {tableFrame,tableDefs,tableScope,restingTime} from '../src/tableScene.ts'
const norm=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
test('寻根展笺后落瓣，触水才起涟漪，浮花和浅水根系只在本幕出现',()=>{
 const paper=t=>Number(motion(2,t).match(/M-19 2L22 1L23 -([.\d]+)/)[1])
 assert.ok(paper(0)<paper(.73)&&paper(.73)<paper(1.62)&&paper(1.62)<paper(2))
 assert.equal(paper(2),paper(7.9))
 const rings=t=>(letterPetal(t).match(/<ellipse[^>]*fill="none"/g)||[]).length
 assert.equal(rings(landingTime-.01),0)
 assert.equal(rings(landingTime+.52),3)
 assert.equal(rings(7.9),0)
 for(const sample of [rootWater,peachDrift,letterPetal])assert.notEqual(sample(4.9),sample(7.5))
 for(const i of [0,1,2,3]){
  const frame=motion(i,2.35)
  for(const marker of ['data-water-petal','data-peach-drift','data-root-water'])assert.equal(frame.includes(marker),i===2)
 }
 for(let i=0;i<=474;i++)assert.doesNotMatch(motion(2,i/60),/NaN|undefined|Infinity/)
})
test('投石在释放点连续，触水位置与落点一致，近岸、远岸与画外按水域收束',()=>{
 for(const [x,y] of [[26,713],[330,458],[400,582],[675,552],[890,419],[1490,505],[1635,745]]){
  const q=waterPoint(x,y)
  assert.deepEqual(q,{x,y})
  const launch=pebble(.26,q),end=impact(q)
  assert.ok(norm(launch,pebble(.259999,q))<.01)
  assert.ok(norm(pebble(end,q),{x,y})<.001)
  const mid=pebble((.26+end)/2,q)
  assert.ok(mid.y<(launch.y+y)/2-50)
  assert.ok(Math.abs(mid.x-(launch.x+x)/2)<.001)
  const state=motion(0,end+.04,6,q,true)
  assert.ok(state.includes('cx="'+x+'" cy="'+y+'"'))
  assert.match(state,/clip-path="url\(#sl-water\)"/)
 }
 assert.ok(waterPoint(35,545).y>=650)
 assert.ok(waterPoint(1540,208).y>=459)
 assert.equal(waterPoint(75,885).y,764)
})
test('四幕与双人结灯片尾都能栅格化，连续时间内没有无效坐标',()=>{
 const frames=[
  ...[-4.05,-2.5,-1.22,-.73,0,.31,.66,.96].map(t=>motion(0,t,t+4.05)),
  motion(1,1.2),motion(2,.95),motion(3,1.35),finale(3.3)
 ]
 assert.equal(frames.length,new Set(frames).size)
 for(const svg of frames){
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
  const rendered=new Resvg('<svg width="418" height="235" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 941">'+definitions+svg+'</svg>').render()
  assert.equal(rendered.width,418)
  assert.ok(rendered.pixels.some(v=>v>0))
 }
 assert.match(finale(3.3),/data-bridge-pair/)
})

test('两人发饰分别对应入画和结灯，灯穗、灯罩与倒影独立运动',()=>{
 const ids=[...definitions.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
 assert.equal(new Set(ids).size,ids.length,'画稿内的颜色与纹样标识不能互相覆盖')
 const frames=[motion(0,0,4.05),motion(3,1.9,1.9)]
 for(const frame of frames){
  assert.match(frame,/data-scene-face="near"/)
  assert.match(frame,/data-scene-face="far"/)
  for(const name of ['pin','crown'])assert.ok(frame.includes('href="#sl-'+name+'"'))
 }
 const first=finale(.2),dawn=finale(1.35),last=finale(3.3)
 assert.doesNotMatch(first,/data-lamp-reflection/)
 assert.match(dawn,/data-lamp-reflection/)
 assert.equal((last.match(/data-scene-face/g)||[]).length,2)
 const cord=svg=>svg.match(/href="#ly-fringe" transform="([^"]+)"/)?.[1]
 assert.ok(cord(dawn))
 // A pendulum can return to the same angle. Sample its full travel.
 const positions=Array.from({length:24},(_,i)=>cord(finale(.35+i*.12)))
 assert.ok(positions.every(Boolean)&&new Set(positions).size>12)
 for(const frame of [...frames,first,dawn,last]){
  for(const m of (definitions+frame).matchAll(/(?:href="#|url\(#)([\w-]+)/g)){
   assert.ok(ids.includes(m[1]),'missing paint '+m[1])
  }
 }
})
test('小桌可先放灯或先添茶，两种顺序都收在同一幅依偎画面，画笺中的纹样独立',()=>{
 const settled=tableFrame(3)
 assert.match(settled,/data-terrace="together"/)
 for(const first of [1,2]){
  assert.equal(tableFrame(3,restingTime,first),settled)
  assert.match(tableFrame(first),first===1?/data-tea-lamp/:/data-tea-cup/)
  assert.doesNotMatch(tableFrame(first),first===1?/data-tea-cup/:/data-tea-lamp/)
  assert.match(tableFrame(3,1,first),/data-terrace="meeting"/)
 }
 for(const [index,frame] of [tableFrame(0),tableFrame(1),tableFrame(2),tableFrame(3,.98,1),settled,tableFrame(3,restingTime,3,true)].entries()){
  const prefix='scene-'+index
  const svg=tableScope(tableDefs+frame,prefix)
  const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  assert.ok(ids.every(id=>id.startsWith(prefix+'-')))
  for(const [,ref] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g))assert.ok(ids.includes(ref),ref)
  assert.equal((frame.match(/data-scene-face/g)||[]).length,2)
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
  const rendered=new Resvg('<svg width="418" height="235" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 836 470">'+svg+'</svg>').render()
  assert.ok(rendered.pixels.some(v=>v>0))
 }
})
