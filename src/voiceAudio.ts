const rate=16000,limit=60*rate,minimum=rate/4
const frame=320 // 20 ms
const silentPower=(.00075*32768)**2
const sent:number[]=[]

function check(signal:AbortSignal){
 if(signal.aborted)throw signal.reason??new DOMException('已取消。','AbortError')
}

// The browser's decoder has no abort method. Stop waiting and discard late callbacks.
function cancellable<T>(work:Promise<T>,signal:AbortSignal){
 return new Promise<T>((resolve,reject)=>{
  const abort=()=>reject(signal.reason??new DOMException('已取消。','AbortError'))
  signal.addEventListener('abort',abort,{once:true})
  work.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))
  if(signal.aborted)abort()
 })
}
async function wait(ms:number,signal:AbortSignal){
 let timer:ReturnType<typeof setTimeout>|undefined
 try{await cancellable(new Promise<void>(done=>{timer=setTimeout(done,ms)}),signal)}
 finally{clearTimeout(timer)}
}

// The host accepts 16 voice requests per minute. Share the budget across
// recordings on this page, keeping timestamps only and allowing short bursts.
async function submit(pcm:string,send:(pcm:string)=>Promise<string>,signal:AbortSignal){
 for(;;){
  check(signal)
  const now=Date.now()
  while(sent.length&&sent[0]<=now-60500)sent.shift()
  if(sent.length<16){
   sent.push(now)
   return cancellable(send(pcm),signal)
  }
  await wait(sent[0]+60500-now,signal)
 }
}

function encode(samples:Int16Array){
 const bytes=new Uint8Array(samples.buffer,samples.byteOffset,samples.byteLength)
 let str=''
 for(let k=0;k<bytes.length;k+=4096)str+=String.fromCharCode(...bytes.subarray(k,k+4096))
 return btoa(str)
}

function power(samples:Int16Array,from:number,to:number){
 let sum=0
 for(let i=from;i<to;i++)sum+=samples[i]*samples[i]
 return sum/(to-from)
}

// Prefer a quiet 120 ms interval near the end. Reserve a full second for
// the final request even if the recording exceeds a boundary by one sample.
function boundary(samples:Int16Array,remaining:number){
 if(remaining<=limit)return remaining
 let end=Math.min(limit,remaining-rate)
 const half=3*frame
 let best=power(samples,end-2*half,end)
 for(let i=Math.min(end,limit-half);i>=45*rate;i-=frame){
  const energy=power(samples,i-half,i+half)
  if(energy<best){end=i;best=energy}
 }
 return end
}

// Leave breathing room around soft consonants. Trimming only extended pauses
// prevents a short phrase in a long silence from failing the host's RMS check.
function audible(samples:Int16Array){
 let start=0,end=samples.length
 while(start<end&&power(samples,start,Math.min(end,start+frame))<=silentPower)start+=frame
 if(start>=end)return
 while(end>start&&power(samples,Math.max(start,end-frame),end)<=silentPower)end-=frame
 return samples.subarray(start>rate?start-minimum:0,samples.length-end>rate?end+minimum:samples.length)
}

export async function transcribeAudio(blob:Blob,send:(pcm:string)=>Promise<string>,signal:AbortSignal):Promise<string>{
 check(signal)
 let audio:AudioBuffer
 try{
  const stage=new OfflineAudioContext(1,1,rate)
  const data=await cancellable(blob.arrayBuffer(),signal)
  check(signal)
  audio=await cancellable(stage.decodeAudioData(data),signal)
 }catch{
  check(signal)
  throw Error('手机读不出这段录音。试试 M4A、MP3 或 WAV。')
 }
 check(signal)
 if(audio.length<minimum)throw Error('这段录音太短了。')
 const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i))
 const words:string[]=[]
 const pcm=new Int16Array(Math.min(limit,audio.length))
 let offset=0
 while(offset<audio.length){
  check(signal)
  const remaining=audio.length-offset
  for(let i=0;i<Math.min(pcm.length,remaining);i++){
   let sample=0
   for(const ch of channels)sample+=ch[offset+i]/channels.length
   pcm[i]=Math.round(32767*Math.max(-1,Math.min(1,sample)))
  }
  const end=boundary(pcm,remaining)
  const part=pcm.subarray(0,end)
  offset+=end
  const voice=audio.length<=limit?part:audible(part)
  if(!voice){await wait(0,signal);continue}
  words.push(await submit(encode(voice),send,signal))
 }
 check(signal)
 if(!words.length)throw Error('声音太轻了，靠近一点再说一次。')
 return words.join('')
}
