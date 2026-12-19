import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {fireEvent} from '@testing-library/dom'
import {runServer,room} from './http-client.mjs'
import {screen,wait} from './screen.mjs'

test('收件和发件双方都能单独剪掉一句，原稿保持私藏，服务端只公开分享的副本',async t=>{
 const {a,b}=await room(t)
 const A=await screen(t,a,'solo')
 const B=await screen(t,b,'read')
 await A.set('后来我想了很久。')
 await A.tap('整理开场白')
 await A.set('我回了「可以，明天见」，心里有一个不公开的担心。')
 await A.tap('邀请一起聊')
 await A.set('周末约会')
 await A.tap(A.q('input[type=checkbox]'))
 await A.tap('只给对方看一部分')
 const pieces=A.all('.ex-parts>div>button')
 assert.equal(pieces.length,2)
 await A.tap(pieces[1])
 await A.tap('预览邀请')
 assert.doesNotMatch(A.body(),/不公开的担心/)
 await A.tap(A.q('input[type=checkbox]'));await A.tap('发出邀请')
 await A.until(()=>A.q('.j-cards')&&!A.q('.sync-status'),'发出邀请')
 await wait(480)
 B.signal()
 await B.until(()=>B.q('.lyp-row'),'共读卡片')
 await B.tap(B.q('.lyp-row'));await B.tap(B.q('.j-0'));await B.tap('愿意聊聊')
 await B.set('我其实很开心，也有点慌张。')
 await B.tap('预览分享')
 await B.tap('只给对方看一部分')
 await B.tap(B.all('.ex-parts>div>button')[1])
 await B.tap('确认分享')
 await B.tap('翻开两岸的牌')
 await B.until(()=>B.body().includes('明天见'),'同读原话')
 const own=await a.sync(),peer=await b.sync()
 assert.match(own.book.pages[0].opener,/不公开的担心/)
 assert.doesNotMatch(JSON.stringify(peer),/不公开的担心|后来我想了很久/)
 assert.doesNotMatch(JSON.stringify(own),/慌张/)
 assert.match(JSON.stringify(own.stories),/我其实很开心/)
 assert.match(JSON.stringify(peer.stories),/我回了「可以，明天见」。/)
})
test('先看四幕再回到原牌组，未交接的文字仍在，约定在灯下只呈现一次',async t=>{
 const {a}=await runServer(t)
 const A=await screen(t,a,'scroll/cards')
 await A.tap(A.q('.j-0'))
 await A.set('这是一句会留下来的话。')
 await A.tap('收回')
 await A.until(()=>!A.q('.j-focus'),'收回')
 await A.tap('连看四幕')
 assert.ok(A.q('.rolling.is-film'))
 assert.equal(A.q('[aria-label="暂停"]'),null,'减少动态效果时展示静态四幕')
 assert.doesNotMatch(A.body(),/会留下来/)
 const tabs=A.all('.j-track button[aria-pressed]')
 assert.deepEqual(tabs.map(tab=>tab.textContent),['落子','听潮','寻根','结灯'])
 for(const tab of tabs){
  await A.tap(tab)
  assert.equal(A.q('.j-track [aria-pressed="true"]').textContent,tab.textContent)
  assert.equal(A.q('.chapter-action,.drop-action'),null)
 }
 await A.tap('看牌')
 assert.equal(A.all('.j-card').length,4)
 await A.tap(A.q('.j-0'))
 assert.equal(A.q('textarea').value,'这是一句会留下来的话。')
 await A.tap('选择分享片段');await A.tap(A.q('.part'))
 await A.tap('确认分享，交给云舟')
 assert.doesNotMatch(A.body(),/会留下来/)
 await A.tap('我是云舟，接过来');await A.tap(A.q('.j-1'))
 await A.set('我听见了。')
 await A.tap('选择分享片段');await A.tap(A.q('.part'));await A.tap('确认分享并揭晓')
 await A.tap('一起结灯');await A.set('改约时，我们先打个电话。')
 await A.tap('点亮桥灯')
 assert.equal(A.q('.j-finale .inscription').textContent,'改约时，我们先打个电话。')
 assert.equal(A.body().split('改约时，我们先打个电话。').length,2)
 assert.equal(A.q('.chapter-action,.is-film,[aria-label="跳过结灯动画"]'),null)
 assert.doesNotMatch(A.body(),/会留下来|我听见了/)
 await A.tap('再走一遍')
 await A.tap(A.q('.j-0'));assert.equal(A.q('textarea').value,'')
 assert.doesNotMatch(A.body(),/打个电话/)
})
const sample='.engine/sample-friday.wav'
const realVoice=existsSync(sample)&&existsSync('.engine/asr/model.int8.onnx')
const installAudio=(w)=>{
 w.Blob=Blob
 w.OfflineAudioContext=class{
  async decodeAudioData(data){
   const file=Buffer.from(data)
   const pcm=new Int16Array(data,file.indexOf('data')+8)
   const samples=Float32Array.from(pcm,v=>v/32768)
   return {duration:pcm.length/16000,numberOfChannels:1,length:pcm.length,getChannelData:()=>samples}
  }
 }
}
test('真实语音模型接收处理过的测试波形，校对前不写入，校对后可追加，换人不泄露',{skip:!realVoice},async t=>{
 const {a,b}=await room(t)
 const A=await screen(t,a,'solo',{configure:installAudio})
 const meta=await a.send('/')
 assert.match(meta.headers.get('permissions-policy'),/microphone=\(self\)/)
 await A.set('昨天，')
 await A.tap('语音')
 const upload=A.q('.speech input[type=file]')
 assert.ok(upload)
 const file=new Blob([readFileSync(sample)],{type:'audio/wav'})
 fireEvent.change(upload,{target:{files:[file]}})
 await A.until(()=>A.q('[aria-label="校对语音文字"]'),'自动转写并提示校对',25000)
 assert.match(A.q('[aria-label="校对语音文字"]').value,/周五.*晚饭.*周日/)
 assert.equal(A.q('textarea').value,'昨天，')
 assert.doesNotMatch(JSON.stringify(await a.sync()),/周五/)
 await A.set('我其实很想见你。','[aria-label="校对语音文字"]')
 await A.tap('追加到末尾')
 assert.equal(A.q('textarea').value,'昨天，我其实很想见你。')
 await wait(600)
 assert.match(JSON.stringify((await a.sync()).book),/昨天，我其实很想见你/)
 assert.doesNotMatch(JSON.stringify(await b.sync()),/很想见你|周五/)
})
// Exercise the host path even on a runner without the optional ASR model.
function enableHostVoice(w,getUserMedia,transcribe){
 const request=w.fetch
 w.isSecureContext=true
 Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia}})
 w.fetch=async(url,init)=>{
  if(url==='/api/voice')return transcribe(init)
  const res=await request(url,init)
  if(!url.startsWith('/api/state')||res.status!==200)return res
  const state=await res.json()
  state.service.voice=true
  return Response.json(state)
 }
}
test('设备延迟授权时取消会释放麦克风，拒绝时保留重试、录音文件和键盘输入',async t=>{
 const {a}=await runServer(t)
 let resolve,stopped=false,attempts=0,uploads=0
 const A=await screen(t,a,'solo',{configure(w){
  w.MediaRecorder=class{}
  enableHostVoice(w,async()=>{
   if(++attempts===1)return new Promise(ok=>{resolve=ok})
   throw new w.DOMException('denied','NotAllowedError')
  },()=>{uploads++})
 }})
 await A.tap('语音')
 assert.equal(attempts,1)
 await A.tap(A.q('[aria-label="取消语音输入"]'))
 resolve({getTracks:()=>[{stop(){stopped=true}}]});await wait(50)
 assert.ok(stopped);assert.ok(!A.q('.speech.expanded'))
 await A.set('继续手写。');assert.equal(A.q('textarea').value,'继续手写。')
 await A.tap('语音')
 assert.ok(A.btn('选取录音'))
 assert.match(A.body(),/请检查权限/)
 await A.tap('再试一次')
 assert.equal(attempts,3)
 assert.equal(uploads,0)
 assert.equal(A.q('textarea').value,'继续手写。')
})
test('同网手机无法直接打开麦克风时，一键进入系统录音，可改选文件或取消',async t=>{
 const {a}=await runServer(t)
 const captures=[]
 let uploads=0
 const A=await screen(t,a,'solo',{configure(w){
  enableHostVoice(w,undefined,()=>{uploads++})
  w.isSecureContext=false
  w.HTMLInputElement.prototype.click=function(){
   if(this.type==='file')captures.push(this.getAttribute('capture'))
  }
 }})
 await A.set('刚写到这里。')
 await A.tap('语音')
 assert.deepEqual(captures,['user'])
 const file=A.q('.speech input[type=file]')
 file.dispatchEvent(new A.w.Event('cancel'))
 await A.tap('选取录音')
 assert.deepEqual(captures,['user',null])
 await A.tap(A.q('[aria-label="取消语音输入"]'))
 assert.equal(uploads,0)
 assert.equal(A.q('textarea').value,'刚写到这里。')
})
test('主机录音持续两分多钟仍保持收音，手动结束后有序分段转写并一次校对',async t=>{
 const {a}=await runServer(t)
 const sent=[]
 let sampleTick,clock=0,stops=0,released=0
 const A=await screen(t,a,'solo',{configure(w){
  w.Blob=Blob
  enableHostVoice(w,async()=>({getTracks:()=>[{stop(){released++}}]}),init=>{
   const size=Buffer.from(JSON.parse(init.body).pcm,'base64').length
   assert.ok(size>=8000&&size<=1920000)
   sent.push(size)
   return Response.json({text:'第'+sent.length+'段。'})
  })
  w.OfflineAudioContext=class{
   async decodeAudioData(){
    const samples=new Float32Array(125*16000).fill(.21)
    return {duration:125,length:samples.length,numberOfChannels:1,getChannelData:()=>samples}
   }
  }
  w.MediaRecorder=class{
   start(){this.state='recording'}
   stop(){
    this.state='inactive';stops++
    this.ondataavailable({data:new Blob(['long audio'])})
    this.onstop()
   }
  }
  const interval=w.setInterval.bind(w)
  w.setInterval=(fn,ms,...args)=>{
   if(ms===90)sampleTick=fn
   return interval(fn,ms,...args)
  }
  w.performance.now=()=>clock
 }})
 await A.tap('语音')
 for(clock of [59000,61000,125000])sampleTick()
 await A.until(()=>A.body().includes('125 秒'),'超过两分钟还在录音')
 assert.equal(stops+released+sent.length,0)
 await A.tap('说好了')
 await A.until(()=>A.q('[aria-label="校对语音文字"]'),'完整转写')
 assert.equal(stops,1)
 assert.equal(released,1)
 assert.equal(sent.reduce((a,b)=>a+b,0),125*32000)
 assert.equal(A.q('[aria-label="校对语音文字"]').value,sent.map((_,i)=>'第'+(i+1)+'段。').join(''))
 assert.equal(A.q('textarea').value,'')
})
test('一按即录，停止后只发送单声道波形；取消中的转写不能覆盖下一条',async t=>{
 const {a}=await runServer(t)
 const uploads=[]
 let requested=0,started=0,released=0
 const A=await screen(t,a,'solo',{configure(w){
  enableHostVoice(w,async()=>{
   requested++
   return {getTracks:()=>[{stop(){released++}}]}
  },init=>new Promise(resolve=>uploads.push({init,resolve})))
  w.Blob=Blob
  w.AudioContext=class{
   createAnalyser(){return {frequencyBinCount:128,getByteFrequencyData(){}}}
   createMediaStreamSource(){return {connect(){}}}
   async close(){}
  }
  w.OfflineAudioContext=class{
   async decodeAudioData(){
    return {duration:1,length:16000,numberOfChannels:2,getChannelData:n=>new Float32Array(16000).fill(n ? 0.75 : 0.25)}
   }
  }
  w.MediaRecorder=class{
   mimeType='audio/webm'
   start(){this.state='recording';started++}
   stop(){
    this.state='inactive'
    this.ondataavailable?.({data:new Blob(['container-and-tags'])})
    this.onstop?.()
   }
  }
 }})
 await A.set('我说，')
 assert.equal(requested,0)
 await A.tap('语音')
 assert.equal(requested,1);assert.equal(started,1)
 assert.equal(uploads.length,0)
 await A.tap('说好了')
 await A.until(()=>uploads.length===1,'收到第一条转写请求')
 assert.equal(released,1)
 const payload=JSON.parse(uploads[0].init.body)
 assert.deepEqual(Object.keys(payload),['pcm'])
 const pcm=Buffer.from(payload.pcm,'base64')
 assert.equal(pcm.length,32000)
 assert.equal(pcm.readInt16LE(),16384)
 await A.tap(A.q('[aria-label="取消语音输入"]'))
 assert.equal(uploads[0].init.signal.aborted,true)
 await A.tap('语音');await A.tap('说好了')
 await A.until(()=>uploads.length===2,'收到第二条转写请求')
 assert.equal(released,2)
 uploads[1].resolve(Response.json({text:'明天见。'}))
 const review='[aria-label="校对语音文字"]'
 await A.until(()=>A.q(review),'校对第二条')
 uploads[0].resolve(Response.json({text:'已取消的私密话。'}))
 await wait()
 assert.equal(A.q(review).value,'明天见。')
 assert.equal(A.q('textarea').value,'我说，')
 await A.tap('追加到末尾')
 assert.equal(A.q('textarea').value,'我说，明天见。')
})

