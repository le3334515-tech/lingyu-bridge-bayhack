import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fireEvent} from '@testing-library/dom'
import {runServer} from './http-client.mjs'
import {screen,wait} from './screen.mjs'
import {impact} from '../src/scene.ts'
import {stoneApproach} from '../src/stoneTime.ts'
import {tideCue} from '../src/tide.ts'

// Observe the graph constructed by the actual release client without requesting a device.
function tracks(){
 const drops=[],notes=[],gains=[],samples=[],scores=[]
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
   createBuffer(n,size){
    const channels=Array.from({length:n},()=>new Float32Array(size))
    return {channels,getChannelData:i=>channels[i]}
   }
   createGain(){const gain=param();gains.push(gain);return {...node(),gain}}
   createDynamicsCompressor(){return {...node(),threshold:param(),ratio:param(),attack:param(),knee:param(),release:param()}}
   createStereoPanner(){return {...node(),pan:param()}}
   createConvolver(){return node()}
   createBiquadFilter(){return {...node(),Q:param(),frequency:param()}}
   createAnalyser(){return {...node(),frequencyBinCount:128,getByteFrequencyData(){}}}
   createMediaStreamSource(){return node()}
   createBufferSource(){return {...node(),playbackRate:param(),start(t){
    if(this.loop)scores.push(this.buffer)
    if(this.buffer.kind===1)drops.push([this.playbackRate.value,t])
    if(this.buffer.channels)samples.push(this.buffer.channels)
   }}}
   createOscillator(){return {...node(),frequency:param(),start(t){notes.push([this.frequency.value,t])},stop(){}}}
  }
 }
 return {configure,drops,notes,gains,samples,scores,reset:()=>{drops.length=0;notes.length=0;samples.length=0}}
}
// Supply the browser's frame timestamps and a ready lake painting. Scene time,
// pause handling and the sound graph all come from the production client.
function frameClock(w){
 w.SVGSVGElement.prototype.getBoundingClientRect=()=>new w.DOMRect(0,0,844,390)
 w.Image=class{complete=true}
 const queue=new Map()
 let id=0,now=1000
 w.requestAnimationFrame=fn=>{queue.set(++id,fn);return id}
 w.cancelAnimationFrame=token=>queue.delete(token)
 return ms=>{
  const end=now+ms
  do{
   now=Math.min(end,now+50)
   for(const [key,fn] of [...queue])if(queue.delete(key))fn(now)
  }while(now<end)
 }
}

test('首页乐声按钮可开关，进出设置页保持状态',async t=>{
 const {a}=await runServer(t)
 const p=tracks(),s=await screen(t,a,'home',{configure:p.configure})
 await s.tap(s.q('.mast .song[aria-pressed=false]'))
 assert.equal(p.scores[0]?.kind,2)
 await s.tap(s.q('.mast .tuning'))
 assert.ok(s.q('.preferences'))
 await s.tap(s.q('.mast .brand'))
 await s.tap(s.q('.at-home .song[aria-pressed=true]'))
 assert.ok(s.q('.at-home .song[aria-pressed=false]'))
})

test('配乐音量为零或在设置中暂停后，点一次首页喇叭就能重新起曲',async t=>{
 const {a}=await runServer(t),p=tracks()
 const s=await screen(t,a,'home',{configure(w){
  p.configure(w);w.localStorage.setItem('lingyu.mix','[0,0.25]')
 }})
 await s.tap(s.q('.mast .song'))
 assert.ok(p.gains[0].value>0)
 assert.equal(p.gains[1].value,.25**2)
 assert.equal(p.scores.length,1)
 await s.tap(s.q('.mast .tuning'))
 await s.tap(s.q('[aria-label=暂停配乐]'))
 await s.tap(s.q('.mast .brand'))
 await s.tap(s.q('.at-home .song[aria-pressed=false]'))
 assert.equal(p.scores.length,2)
 assert.equal(p.scores[1].kind,2)
})

test('首曲解码失败，自动播放有采样数据的本地配乐，并允许重选首曲',async t=>{
 const {a}=await runServer(t),p=tracks()
 const s=await screen(t,a,'home',{configure(w){
  p.configure(w)
  const proto=w.AudioContext.prototype,decode=proto.decodeAudioData
  proto.decodeAudioData=async bytes=>{
   if(new Uint8Array(bytes)[0]===2){proto.decodeAudioData=decode;throw Error('codec')}
   return decode(bytes)
  }
 }})
 await s.tap(s.q('.mast .song'))
 await s.until(()=>p.scores.length===1,'备用曲播放')
 assert.ok(p.scores[0].channels.every(c=>c.some(v=>Math.abs(v)>.001)))
 await s.tap(s.q('.mast .tuning'))
 assert.equal(s.q('.score-current h2').textContent,'花径初晴')
 await s.tap(s.q('[aria-label=上一首]'))
 assert.equal(p.scores[1].kind,2)
})

test('浏览器暂时拒绝播放时，喇叭恢复关闭，点按可重新启动',async t=>{
 const {a}=await runServer(t),p=tracks()
 let first=true
 const s=await screen(t,a,'home',{configure(w){
  p.configure(w)
  w.AudioContext.prototype.resume=async()=>{if(first){first=false;throw Error('blocked')}}
 }})
 await s.tap(s.q('.mast .song'))
 assert.equal(p.scores.length,0)
 await s.tap(s.q('.mast .song[aria-pressed=false]'))
 assert.equal(p.scores[0].kind,2)
})

test('听潮只起一阵浪，寻根有纸声与琴音，结灯只响一次，收牌后不再触发',async t=>{
 const {a}=await runServer(t)
 const p=tracks()
 const s=await screen(t,a,'story',{motion:true,configure:p.configure})
 await s.tap(s.q('.j-tool[aria-pressed]'))
 assert.equal(s.q('.j-tool[aria-pressed]').getAttribute('aria-pressed'),'true')
 const advance=frameClock(s.w)
 for(const [i,at] of [[1,tideCue],[2,.42],[3,1.09+.79]]){
  p.reset()
  const card=s.q('.j-card.j-'+i)
  fireEvent.mouseEnter(card)
  assert.equal(p.samples.length+p.drops.length+p.notes.length,0)
  await s.tap(card)
  assert.ok(s.q('.chapter-action'))
  advance(0)
  p.reset()
  advance(Math.round(at*1000)-55)
  assert.equal(p.samples.length+p.drops.length+p.notes.length,0,'动作尚未发生')
  advance(110)
  advance(250)
  assert.equal(p.drops.length,0)
  if(i===1){
   assert.equal(p.samples.length,1)
   assert.equal(p.samples[0].length,2)
   assert.ok(p.samples[0].every(channel=>channel.some(value=>Math.abs(value)>.001)))
   assert.equal(p.notes.length,0)
  }else{
   assert.equal(p.samples.length,i===2?2:0)
   if(i===2){
    assert.equal(p.notes.length,0,'先有展笺声')
    advance(970)
    assert.equal(p.notes.length,0,'树根显现时才响琴音')
    advance(110)
    assert.equal(p.samples.length,2)
   }
   assert.equal(p.notes.length,i===2?4:25)
   assert.ok(p.notes[0][0]>290&&p.notes[0][0]<304)
  }
  await s.tap(s.q('.chapter-action .skip'))
  assert.ok(s.q('.j-focus'))
  assert.equal(s.q('[data-cue],.leaf-accents'),null)
  await s.tap(s.q('.j-focus .j-exit'))
  await s.until(()=>!s.q('.j-focus'),'收回')
  p.reset()
  advance(7000)
  assert.equal(p.samples.length+p.drops.length+p.notes.length,0)
 }
})

test('落子随全景入水响一次，暂停不抢拍，重播提前跳过不会留下水声',async t=>{
 const {a}=await runServer(t)
 const p=tracks()
 const s=await screen(t,a,'scroll',{motion:true,configure:p.configure})
 await s.tap(s.q('.j-tool[aria-pressed]'))
 const advance=frameClock(s.w)
 await s.tap(s.q('.j-card.j-0'))
 assert.ok(s.q('.chapter-action'))
 advance(0)
 p.reset()
 const hit=Math.round(1000*(stoneApproach+impact({x:526,y:549})))
 advance(hit-60)
 assert.equal(p.notes.length,8,'两步脚步声')
 assert.equal(p.drops.length,0)
 await s.tap(s.q('.chapter-action [aria-label="暂停"]'))
 advance(1000)
 assert.equal(p.drops.length,0)
 await s.tap(s.q('.chapter-action [aria-label="继续"]'))
 advance(120)
 assert.equal(p.drops.length,1)
 assert.ok(s.q('.chapter-action ellipse[cx="526"][cy="549"]'))
 advance(500)
 assert.equal(p.drops.length,1)
 await s.tap(s.q('.chapter-action .skip'))
 await s.tap(s.q('.j-focus .leaf-replay'))
 assert.ok(s.q('.chapter-action'))
 advance(0)
 advance(hit-120)
 await s.tap(s.q('.chapter-action .skip'))
 advance(5000)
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
 assert.equal(s.q('.chapter-action,[data-cue]'),null)
 assert.ok(s.q('.speech-record'),'录音界面保持开启')
 assert.equal(p.drops.length,0)
 await s.tap(s.q('[aria-label="取消语音输入"]'))
 assert.deepEqual(p.gains.slice(0,3).map(g=>g.value),settings)
})

test('手动选曲、试听与本机导入不强制换曲，选择另一角色时清除导入曲目',async t=>{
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
 await s.tap(s.q('.mast .switch'))
 await s.tap('切换角色')
 assert.doesNotMatch(s.q('.profile-switcher').textContent,/我的私藏/)
 await s.tap(s.q('.profile-role:not([aria-current="true"])'))
 assert.equal(s.q('.mast .switch').textContent,'云舟')
 assert.equal(s.body().includes('我的私藏'),false)
 assert.equal(s.all('.score-list [aria-pressed]').length,3)
})
