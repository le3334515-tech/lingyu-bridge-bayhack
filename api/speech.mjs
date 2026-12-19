import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {insist} from './room.mjs'
const root=resolve(process.env.LINGYU_ASR||fileURLToPath(new URL('../.engine/asr/',import.meta.url)))
const model=resolve(root,'model.int8.onnx')
const tokens=resolve(root,'tokens.txt')
export const available=existsSync(model)&&existsSync(tokens)
let recognizer,busy=0
async function init(){
 const {default:sherpa}=await import('sherpa-onnx-node')
 return sherpa.OfflineRecognizer.createAsync({
  featConfig:{sampleRate:16000,featureDim:80},
  modelConfig:{senseVoice:{model,language:'auto',useInverseTextNormalization:1},tokens,numThreads:3,debug:0,provider:'cpu'}
 })
}
function energy(samples,start,end){
 let total=0
 for(let i=start;i<end;i++)total+=samples[i]*samples[i]
 return Math.sqrt(total/(end-start))
}
export async function transcribe(pcm){
 insist(available,'这台主机还没安装语音模型。',503)
 insist(busy<3,'正在听另一段录音，请稍后重试。',429)
 insist(typeof pcm==='string'&&pcm.length<=2560000&&/^[A-Za-z0-9+/]+={0,2}$/.test(pcm),'录音格式有误或超过 60 秒。',400)
 const data=Buffer.from(pcm,'base64')
 insist(data.length%2===0&&data.length>=8000&&data.length<=1920000,'请录制 1 到 60 秒。',400)
 const samples=Float32Array.from(new Int16Array(data.buffer,data.byteOffset,data.length/2),i=>i/32768)
 insist(energy(samples,0,samples.length)>.00075,'声音太轻了，靠近一点再说一次。',422)
 busy++
 try{
  recognizer??=init()
  const engine=await recognizer
  const words=[]
  let offset=0
  while(offset<samples.length){
   let end=samples.length
   if(end-offset>24*16000){
    let quiet=Infinity
    for(let j=offset+15*16000;j<offset+22*16000;j+=320){
     const power=energy(samples,j-640,j+640)
     if(power<quiet){end=j;quiet=power}
    }
   }
   const stream=engine.createStream()
   stream.acceptWaveform({samples:samples.subarray(offset,end),sampleRate:16000})
   const {text}=await engine.decodeAsync(stream)
   words.push(text.replace(/<\|[^|]*\|>/g,'').trim())
   offset=end
  }
  const text=words.join('').trim()
  insist(text&&/[\p{L}\p{N}]/u.test(text),'没听清楚，可以换一段或重新说。',422)
  return {text,source:'SenseVoice'}
 }catch(e){
  if(e.status)throw e
  recognizer=undefined
  insist(false,'语音识别暂时不可用，仍可手写。',503)
 }finally{busy--}
}
