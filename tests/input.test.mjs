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
 await A.tap('看牌')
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
 assert.equal(A.q('.inscription').textContent,'改约时，我们先打个电话。')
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
test('设备拒绝或延迟授权时，取消录音释放设备，允许继续键入',{skip:!existsSync('.engine/asr/model.int8.onnx')},async t=>{
 const {a}=await runServer(t)
 let resolve,stopped=false
 const A=await screen(t,a,'solo',{configure(w){
  w.isSecureContext=true
  w.MediaRecorder=class{}
  Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:()=>new Promise(ok=>{resolve=ok})}})
 }})
 await A.tap('语音');await A.tap('开始录音')
 await A.tap(A.q('[aria-label="取消语音输入"]'))
 resolve({getTracks:()=>[{stop(){stopped=true}}]});await wait(50)
 assert.ok(stopped);assert.ok(!A.q('.speech.expanded'))
 await A.set('继续手写。');assert.equal(A.q('textarea').value,'继续手写。')
 A.w.navigator.mediaDevices.getUserMedia=async()=>{throw Error('denied')}
 await A.tap('语音');await A.tap('开始录音')
 assert.ok(A.btn('选取录音'))
 assert.match(A.body(),/请检查权限/)
})

