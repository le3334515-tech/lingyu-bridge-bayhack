import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stoneApproach,stoneTime} from '../src/stoneTime.ts'
import {approachTime,impact} from '../src/scene.ts'

test('落子从原位出发，脚步先后经过两个落脚点，抬手时平滑回到原速',()=>{
 assert.equal(stoneTime(0),-approachTime)
 assert.equal(stoneApproach,3.35)
 assert.equal(stoneTime(stoneApproach),0)
 const step=1/60,steps=[]
 let previous=stoneTime(0),lastSpeed=1.25
 for(let i=1;i<=Math.round(stoneApproach/step);i++){
  const position=stoneTime(i*step),speed=(position-previous)/step
  assert.ok(speed>=1-1e-9 && speed<=lastSpeed+1e-9)
  assert.ok(lastSpeed-speed<.005)
  for(const cue of [-3.23,-2.27])if(previous<cue&&position>=cue)steps.push(cue)
  previous=position
  lastSpeed=speed
 }
 assert.deepEqual(steps,[-3.23,-2.27])
 assert.ok(lastSpeed<1.003)
})

test('落子出手后石子飞行、入水和涟漪保持原速，7.45 秒结束',()=>{
 const hit=impact({x:526,y:549})
 for(const t of [.17,.26,hit,hit+.38,1.3,4.1]){
  assert.ok(Math.abs(stoneTime(stoneApproach+t)-t)<1e-12)
 }
 assert.ok(stoneTime(7.45-.001)<4.1&&stoneTime(7.45+.001)>4.1)
})
