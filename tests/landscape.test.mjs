import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {match} from 'css-mediaquery'
import {turnMedia,turnUnits,gesturePoint,layoutRect} from '../src/landscape.ts'

test('应用安装后优先横屏，竖握的手机复用横屏媒体查询',()=>{
 const manifest=JSON.parse(readFileSync('public/app.webmanifest','utf8'))
 assert.equal(manifest.orientation,'landscape')
 const sizes=(w,h)=>({type:'screen',width:w+'px',height:h+'px',orientation:w>h?'landscape':'portrait','aspect-ratio':w+'/'+h})
 for(const q of ['(max-width: 740px)','(orientation:landscape) and (max-height:520px) and (max-width:1024px)',
  '(orientation:portrait) and (max-width:560px)','(max-width:740px),(max-aspect-ratio:4/5)','(min-aspect-ratio:9/5)']){
  for(const [w,h] of [[320,568],[390,844],[375,667],[430,932]]){
   assert.equal(match(turnMedia(q),sizes(w,h)),match(q,sizes(h,w)),q+' @ '+w)
  }
 }
 assert.equal(turnMedia('(min-aspect-ratio: 9 / 5)'),'(max-aspect-ratio: 5/9)')
 assert.equal(turnMedia('(prefers-reduced-motion:reduce)'),'(prefers-reduced-motion:reduce)')
})

test('安全区、动态视口与离线画稿在旋转后保持对应关系',()=>{
 assert.equal(turnUnits('min(40vw,100dvh) 100svh 3.5vh'),'min(40dvh,100dvw) 100svw 3.5vw')
 assert.equal(turnUnits('min(40vw,100vh)',false),'min(40vh,100vw)')
 assert.equal(turnUnits('env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'),
  'env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left) env(safe-area-inset-top)')
 assert.equal(turnUnits('url("data:image/webp;base64,7vh/2vw=") 20vw'),'url("data:image/webp;base64,7vh/2vw=") 20dvh')
})

test('滑卡、翻页和展开动画的坐标随屏幕方向一起转动',t=>{
 globalThis.document={documentElement:{dataset:{}}}
 t.after(()=>{delete globalThis.document})
 const e={clientX:17,clientY:80}
 const el={getBoundingClientRect:()=>({top:30,left:10,right:90,width:80,height:140})}
 assert.deepEqual(gesturePoint(e),[17,80])
 assert.deepEqual(layoutRect(el),el.getBoundingClientRect())
 document.documentElement.dataset.landscape='rotated'
 assert.deepEqual(gesturePoint(e),[80,-17])
 assert.deepEqual(layoutRect(el),{left:30,top:-90,width:140,height:80})
})
