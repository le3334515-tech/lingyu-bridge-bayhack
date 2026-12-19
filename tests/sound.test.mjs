import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fireEvent} from '@testing-library/dom'
import {runServer} from './http-client.mjs'
import {screen,wait} from './screen.mjs'

// Observe the graph constructed by the actual release client without requesting a device.
function tracks(){
 const drops=[],notes=[],gains=[]
 const param=()=>({value:0,setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}})
 const node=()=>({connect(v){return v}})
 function configure(w){
  const fetch=w.fetch
  w.fetch=(url,init)=>String(url).endsWith('.wav')?new Response(Uint8Array.of(1)):
   String(url).endsWith('.mp3')?new Response(Uint8Array.of(2)):fetch(url,init)
  w.AudioContext=class{
   currentTime=0
   sampleRate=8000
   destination=node()
   async resume(){}
   async close(){}
   async suspend(){}
   async decodeAudioData(x){return {kind:new Uint8Array(x)[0]}}
   createBuffer(n,size){return {getChannelData:()=>new Float32Array(size)}}
   createGain(){const gain=param();gains.push(gain);return {...node(),gain}}
   createDynamicsCompressor(){return {...node(),threshold:param(),ratio:param(),attack:param(),knee:param(),release:param()}}
   createStereoPanner(){return {...node(),pan:param()}}
   createConvolver(){return node()}
   createBiquadFilter(){return {...node(),Q:param(),frequency:param()}}
   createAnalyser(){return {...node(),frequencyBinCount:128,getByteFrequencyData(){}}}
   createMediaStreamSource(){return node()}
   createBufferSource(){return {...node(),playbackRate:param(),start(t){if(this.buffer.kind===1)drops.push([this.playbackRate.value,t])}}}
   createOscillator(){return {...node(),frequency:param(),start(t){notes.push([this.frequency.value,t])},stop(){}}}
  }
 }
 return {configure,drops,notes,gains,reset:()=>{drops.length=0;notes.length=0}}
}
function start(s,el){el.dispatchEvent(new s.w.Event('animationstart',{bubbles:true}))}

test('四张大牌的声响跟着各自的画笔出现，小牌悬停、收回和重复事件保持安静',async t=>{
 const {a}=await runServer(t)
 const p=tracks()
 const s=await screen(t,a,'story/cards',{motion:true,configure:p.configure})
 await s.tap(s.q('.j-tool[aria-pressed]'))
 assert.equal(s.q('.j-tool[aria-pressed]').getAttribute('aria-pressed'),'true')
 const series=[['stone'],['near','far','meet'],['root'],['lit']]
 for(let i=0;i<4;i++){
  p.reset()
  const c=s.q('.j-card.j-'+i)
  const cues=series[i]
  for(const n of c.querySelectorAll('[data-cue]'))start(s,n)
  await s.tap(c)
  assert.deepEqual([p.drops.length,p.notes.length],[0,0])
  const face=s.q('.j-focus')
  const marks=[...face.querySelectorAll('[data-cue]')]
  assert.deepEqual(marks.map(m=>m.dataset.cue),cues)
  for(const n of marks){start(s,n);start(s,n)}
  const count=[p.drops.length,p.notes.length]
  if(i===0)assert.deepEqual(p.drops,[[1,0]])
  if(i===1){
   assert.equal(p.drops.length,2)
   assert.ok(p.drops[0][0]>1&&p.drops[1][0]<1)
   assert.ok(p.notes.some(([n])=>Math.abs(n-588)<2))
  }
  if(i===2||i===3){
   assert.equal(p.drops.length,0)
   assert.equal(p.notes.length,i===2?4:25)
   assert.ok(p.notes[0][0]>290&&p.notes[0][0]<304)
  }
  p.reset()
  await s.tap(face.querySelector('.leaf-replay'))
  assert.equal(p.drops.length+p.notes.length,0)
  for(const n of face.querySelectorAll('[data-cue]'))start(s,n)
  assert.deepEqual([p.drops.length,p.notes.length],count)
  await s.tap(face.querySelector('.leaf-replay'))
  face.parentElement.classList.add('closing')
  for(const n of face.querySelectorAll('[data-cue]'))start(s,n)
  assert.deepEqual([p.drops.length,p.notes.length],count)
  face.parentElement.classList.remove('closing')
  await s.tap(face.querySelector('.j-exit'))
  await s.until(()=>!s.q('.j-focus'),'收回')
 }
})

test('离手后暂停不会提前发出水声，恢复后只在命中目标时响一次',async t=>{
 const {a}=await runServer(t)
 const p=tracks()
 const s=await screen(t,a,'scroll',{motion:true,configure:p.configure})
 await s.tap(s.q('.j-tool[aria-pressed]'))
 await s.until(()=>s.q('.drop-action'),'等待投石',9300)
 const svg=s.q('.j-screen svg')
 svg.getBoundingClientRect=()=>({width:1672,height:941,left:0,top:0})
 fireEvent.click(s.q('.drop-action'),{clientX:1127,clientY:569,detail:1})
 await s.tap(s.q('[aria-label="暂停"]'))
 await wait(950)
 assert.equal(p.drops.length,0)
 await s.tap(s.q('[aria-label="继续"]'))
 await s.until(()=>p.drops.length,'入水',2300)
 assert.ok(s.q('ellipse[cx="1127"][cy="569"]'))
 assert.ok(p.drops[0][0]<1)
 await s.until(()=>s.q('.j-cards'),'四牌',3500)
 assert.equal(p.drops.length,1)
})

test('麦克风工作时配乐与音效余音一起压低，关闭后恢复用户音量',async t=>{
 const {a}=await runServer(t)
 const p=tracks()
 const s=await screen(t,a,'scroll/cards',{motion:true,configure(w){
  p.configure(w)
  const request=w.fetch
  w.fetch=async(url,init)=>{
   const result=await request(url,init)
   if(String(url).startsWith('/api/state')&&result.status===200){
    const state=await result.json()
    state.service.voice=true
    return Response.json(state)
   }
   return result
  }
  w.isSecureContext=true
  Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}})
  w.MediaRecorder=class{start(){this.state='recording'}stop(){this.state='inactive'}}
 }})
 await s.tap(s.q('.j-tool[aria-pressed]'))
 await s.tap(s.q('.j-card.j-0'))
 const settings=p.gains.slice(0,3).map(g=>g.value)
 await s.tap('语音')
 assert.ok(s.btn('说好了'))
 assert.equal(p.gains[1].value,0)
 assert.equal(p.gains[2].value,0)
 start(s,s.q('.j-focus [data-cue=stone]'))
 assert.equal(p.drops.length,0)
 await s.tap(s.q('[aria-label="取消语音输入"]'))
 assert.deepEqual(p.gains.slice(0,3).map(g=>g.value),settings)
})

test('手动选曲、试听与本机导入不强制换曲，交接前清除导入曲目',async t=>{
 const {a}=await runServer(t),p=tracks()
 const s=await screen(t,a,'settings',{configure:p.configure})
 assert.equal(s.q('.score-current h2').textContent,'桥上听雨')
 await s.tap(s.q('[aria-label=下一首]'))
 assert.equal(s.q('.score-current h2').textContent,'花径初晴')
 await s.tap(s.q('[aria-label=暂停配乐]'))
 assert.ok(s.q('[aria-label=播放配乐]'))
 const file={name:'我的私藏.mp3',size:10,type:'audio/mpeg',lastModified:100,arrayBuffer:async()=>new ArrayBuffer(10)}
 fireEvent.change(s.q('[aria-label=导入本机歌曲]'),{target:{files:[file]}});await wait()
 assert.equal(s.q('.score-current h2').textContent,'花径初晴')
 await s.tap(s.q('[aria-label=试听我的私藏]'))
 assert.match(s.q('.score-current').textContent,/试听 12 秒/)
 await s.tap(s.all('.score-list [aria-pressed]')[3])
 await s.go('solo');await s.go('settings')
 assert.equal(s.q('.score-current h2').textContent,'我的私藏')
 await s.tap(s.q('.demo-strip .switch'))
 assert.equal(s.body().includes('我的私藏'),false)
 await s.tap('我是云舟，接过来')
 assert.equal(s.body().includes('我的私藏'),false)
 assert.equal(s.all('.score-list [aria-pressed]').length,3)
})
