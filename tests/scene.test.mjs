import {test} from 'node:test'
import assert from 'node:assert/strict'
import {motion,pebble,waterPoint,finale,impact,definitions} from '../src/scene.ts'
import {Resvg} from '@resvg/resvg-js'
const norm=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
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
test('四幕关键姿势和无人片尾均能栅格化，连续时间内没有无效坐标',()=>{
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
 assert.doesNotMatch(finale(3.3),/url\(#sl-(?:red|ivory|sleeve)\)/)
})
