import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {transcribeAudio} from '../src/voiceAudio.ts'

const rate=16000,blob=new Blob(['container with metadata'])
const signal=()=>new AbortController().signal
const original=globalThis.OfflineAudioContext
function audio(t,...channels){
 t.after(()=>{if(original)globalThis.OfflineAudioContext=original;else delete globalThis.OfflineAudioContext})
 let decodes=0
 globalThis.OfflineAudioContext=class{
  constructor(...args){assert.deepEqual(args,[1,1,rate])}
  async decodeAudioData(data){
   assert.ok(data instanceof ArrayBuffer)
   decodes++
   if(!channels.length)throw Error('unknown file')
   const length=channels[0].length
   return {length,duration:length/rate,numberOfChannels:channels.length,getChannelData:i=>channels[i]}
  }
 }
 return ()=>decodes
}
function bytes(pcm){
 const data=Buffer.from(pcm,'base64')
 assert.ok(data.length>=8000&&data.length<=1920000&&data.length%2===0)
 assert.ok(pcm.length<=2560000)
 return data
}

test('短录音仍只发送原有的 16 kHz 单声道 PCM，容器大小不再限制时长',async t=>{
 const a=new Float32Array(4000).fill(.25),b=new Float32Array(4000).fill(.75)
 a.set([-2,2,-.25]);b.set([-1,1,.25])
 const decodes=audio(t,a,b)
 const large=new Blob([new Uint8Array(16*1024*1024+1)])
 const result=await transcribeAudio(large,async pcm=>{
  const data=bytes(pcm)
  assert.equal(data.length,8000)
  assert.deepEqual([0,2,4,6].map(i=>data.readInt16LE(i)),[-32767,32767,0,16384])
  return '小桥。'
 },signal())
 assert.equal(result,'小桥。')
 assert.equal(decodes(),1)
})

test('先按停顿切分，再依次发送，末尾不足四分之一秒也保留且样本不重叠',async t=>{
 const samples=new Float32Array(115*rate+7).fill(.125)
 samples.fill(0,55*rate,55*rate+rate/2)
 samples[samples.length-1]=.75
 const decodes=audio(t,samples)
 const parts=[]
 let busy=false
 const result=await transcribeAudio(blob,async pcm=>{
  assert.equal(busy,false)
  busy=true
  await flush()
  parts.push(bytes(pcm))
  busy=false
  return '第'+parts.length+'段。'
 },signal())
 assert.equal(decodes(),1)
 assert.ok(parts[0].length/2>55*rate&&parts[0].length/2<55.5*rate)
 const data=Buffer.concat(parts)
 assert.equal(data.length,2*samples.length)
 assert.equal(data.readInt16LE(55*rate*2),0)
 assert.equal(data.readInt16LE(data.length-2),24575)
 assert.equal(result,'第1段。第2段。')
})

test('一分钟边界多出的最后一个采样点不会被舍弃',async t=>{
 const samples=new Float32Array(60*rate+1).fill(.4)
 samples[samples.length-1]=-.75
 audio(t,samples)
 const parts=[]
 await transcribeAudio(blob,async pcm=>{parts.push(bytes(pcm));return '好'},signal())
 assert.equal(parts.length,2)
 assert.equal(parts[0].length+parts[1].length,samples.length*2)
 assert.equal(parts[1].readInt16LE(parts[1].length-2),-24575)
})

test('长静音不送主机，两端的话都保留，过轻时给出提示',async t=>{
 const samples=new Float32Array(150*rate)
 samples.fill(.2,0,rate/2)
 samples.fill(-.2,samples.length-rate/2)
 audio(t,samples)
 const parts=[]
 const send=async pcm=>{parts.push(bytes(pcm));return parts.length===1?'前':'后'}
 assert.equal(await transcribeAudio(blob,send,signal()),'前后')
 assert.equal(parts.length,2)
 assert.ok(parts.every(x=>x.length<=rate*2))
 samples.fill(0)
 await assert.rejects(transcribeAudio(blob,send,signal()),/声音太轻/)
 assert.equal(parts.length,2)
})

test('解码失败、录音太短、主机出错都有明确提示',async t=>{
 const send=async()=>{throw Error('主机未就绪')}
 audio(t)
 await assert.rejects(transcribeAudio(blob,send,signal()),/M4A、MP3 或 WAV/)
 audio(t,new Float32Array(3999))
 await assert.rejects(transcribeAudio(blob,send,signal()),/太短/)
 audio(t,new Float32Array(rate).fill(.5))
 await assert.rejects(transcribeAudio(blob,send,signal()),/主机未就绪/)
})

test('解码前及长录音中途均可取消，不等待迟到回调，不提交下一段',async t=>{
 const decodes=audio(t,new Float32Array(120*rate).fill(.5))
 const ctrl=new AbortController()
 let calls=0
 const send=()=>{calls++;return new Promise(()=>{})}
 await assert.rejects(transcribeAudio(blob,send,AbortSignal.abort()),{name:'AbortError'})
 assert.equal(decodes(),0)
 const job=transcribeAudio(blob,send,ctrl.signal)
 await flush()
 ctrl.abort()
 await assert.rejects(job,{name:'AbortError'})
 assert.equal(calls,1)
})

test('主机一分钟内最多接收 16 段，等待期间也能取消',async t=>{
 // A fresh page gets its own request clock. Use a virtual minute, no real network.
 const {transcribeAudio:convert}=await import('../src/voiceAudio.ts?rate')
 audio(t,new Float32Array(4000).fill(.2))
 t.mock.timers.enable({apis:['Date','setTimeout'],now:1000})
 let calls=0
 const send=async()=>{calls++;return '好'}
 for(let i=0;i<16;i++)await convert(blob,send,signal())
 const ctrl=new AbortController()
 const job=convert(blob,send,ctrl.signal)
 await flush()
 assert.equal(calls,16)
 ctrl.abort()
 await assert.rejects(job,{name:'AbortError'})
 const next=convert(blob,send,signal())
 await flush()
 t.mock.timers.tick(59999)
 await flush()
 assert.equal(calls,16)
 t.mock.timers.tick(1001)
 assert.equal(await next,'好')
 assert.equal(calls,17)
})
