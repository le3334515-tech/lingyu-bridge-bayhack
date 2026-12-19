import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react'
import {Check,Mic,FileAudio2,Square,X} from 'lucide-react'
import {api,publicVisit,useLive} from './connected'
import {duck} from './sound'
import './voice.css'

type Phase='closed'|'options'|'keyboard'|'starting'|'record'|'loading'|'review'
type Input={text:string;write:(text:string)=>void;max?:number;label:string}
let active: (()=>void)|undefined
export function closeVoice(){active?.()}
type Hearing={
 lang:string;processLocally:boolean;continuous:boolean;interimResults:boolean
 onresult:(e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void
 onstart:()=>void;onerror:(e:{error:string})=>void;onend:()=>void;start:()=>void;stop:()=>void;abort:()=>void
}
type Speech={new():Hearing;available?:(options:{langs:string[];processLocally:true})=>Promise<string>}
const browser=window as typeof window&{SpeechRecognition?:Speech;webkitSpeechRecognition?:Speech}
const Engine=browser.SpeechRecognition||browser.webkitSpeechRecognition
const here=!!(Engine&&'processLocally' in Engine.prototype&&Engine.available&&window.isSecureContext)

// Decode on the phone. Only a short mono waveform leaves this page, never the container or its metadata.
async function toPCM(blob:Blob){
 if(blob.size>16*1024*1024)throw Error('请选 16 MB 以内的短录音。')
 const stage=new OfflineAudioContext(1,1,16000)
 let audio:AudioBuffer
 try{audio=await stage.decodeAudioData(await blob.arrayBuffer())}
 catch{throw Error('手机读不出这段录音。试试 M4A、MP3 或 WAV。')}
 if(audio.duration>60)throw Error('录音超过一分钟了，请先截短。')
 if(audio.duration<.25)throw Error('这段录音太短了。')
 const waveform=new Int16Array(audio.length)
 const channels=Array.from({length:audio.numberOfChannels},(_,n)=>audio.getChannelData(n))
 for(let i=0;i<waveform.length;i++){
  let sample=0
  for(const ch of channels)sample+=ch[i]/channels.length
  waveform[i]=Math.round(32767*Math.max(-1,Math.min(1,sample)))
 }
 const bytes=new Uint8Array(waveform.buffer)
 let str=''
 for(let k=0;k<bytes.length;k+=4096)str+=String.fromCharCode(...bytes.subarray(k,k+4096))
 return btoa(str)
}

export default function Voice({text,write,max=260,label}:Input){
 const live=useLive()
 const [phase,set]=useState<Phase>('closed')
 const [draft,edit]=useState('')
 const [error,warn]=useState('')
 const [time,tick]=useState(0)
 const [local,localReady]=useState(false)
 const hintId=useId()
 const tray=useRef<HTMLDivElement>(null)
 const upload=useRef<HTMLInputElement>(null)
 const meter=useRef<HTMLDivElement>(null)
 const record=useRef<MediaRecorder|undefined>(undefined)
 const recognizer=useRef<Hearing|undefined>(undefined)
 const mic=useRef<MediaStream|undefined>(undefined)
 const ctx=useRef<AudioContext|undefined>(undefined)
 const req=useRef<AbortController|undefined>(undefined)
 const epoch=useRef(0),timer=useRef(0),deadline=useRef(0)
 const muted=useRef(false)
 const picking=useRef(false)
 const canRun=!!live.service?.voice&&(!live.service.external||!!live.member)
 const supported=!!(window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof window.MediaRecorder==='function')
 // A private session never silently switches to a browser's network recognizer.
 const canHear=!!(Engine&&window.isSecureContext&&(local||publicVisit||location.protocol==='file:'))
 const hint=canRun?(live.service?.external?'录音经隧道传到园子主机转写':'录音交给园子主机转写')
  :local?'本机听写':canHear?'浏览器听写可能联网':'可用键盘听写'
 const closer=useRef(close)
 function release(){
  clearInterval(timer.current)
  clearTimeout(deadline.current)
  mic.current?.getTracks().forEach(t=>t.stop())
  mic.current=undefined
  if(ctx.current)void ctx.current.close().catch(()=>{})
  ctx.current=undefined
  record.current=undefined
  recognizer.current=undefined
  if(muted.current){muted.current=false;duck(false)}
 }
 function abort(){
  epoch.current++
  req.current?.abort()
  req.current=undefined
  picking.current=false
  try{if(record.current?.state==='recording')record.current.stop()}catch{}
  try{recognizer.current?.abort()}catch{}
  release()
 }
 function close(){
  if(active===closer.current)active=undefined
  abort();edit('');warn('');set('closed')
 }
 useLayoutEffect(()=>{
  const leave=()=>{if(active===closer.current)close()}
  const hide=()=>{if(document.hidden&&!picking.current)leave()}
  document.addEventListener('visibilitychange',hide)
  window.addEventListener('pagehide',leave)
  return ()=>{
   abort()
   if(active===closer.current)active=undefined
   document.removeEventListener('visibilitychange',hide)
   window.removeEventListener('pagehide',leave)
  }
 },[])
 useEffect(()=>{
  const input=upload.current
  const cancel=()=>{picking.current=false}
  input?.addEventListener('cancel',cancel)
  return ()=>input?.removeEventListener('cancel',cancel)
 },[canRun])
 useEffect(()=>{
  // Probe installed language packs before the click. Starting recognition after
  // an await would lose the microphone gesture on some mobile browsers.
  if(canRun||!here||!Engine?.available)return
  let alive=true
  const check=async()=>{
   try{
    const answer=await Engine.available!({langs:['zh-CN'],processLocally:true})
    if(alive)localReady(answer==='available')
   }catch{}
  }
  void check()
  return ()=>{alive=false}
 },[canRun])
 useEffect(()=>{
  if(phase!=='closed'&&phase!=='keyboard')tray.current?.scrollIntoView?.({block:'nearest',behavior:'instant'})
 },[phase])
 function failure(message:string){
  abort();edit('');warn(message);set('options')
 }
 function review(heard:string){
  if(!heard.trim()){failure('没听清这句话，请靠近麦克风再试。');return}
  epoch.current++
  release()
  edit(heard.trim());set('review')
 }
 function keyboard(){
  abort();edit('');warn('');set('keyboard')
  tray.current?.closest('.voice-field')?.querySelector('textarea')?.focus()
 }
 function stop(){
  const token=epoch.current
  clearInterval(timer.current)
  set('loading')
  deadline.current=window.setTimeout(()=>{
   if(token===epoch.current)failure('没有收到听写结果，请再试一次。')
  },6000)
  try{
   if(record.current?.state==='recording')record.current.stop()
   else recognizer.current?.stop()
  }catch{failure('听写中断了，请再试一次。')}
 }
 function hear(){
  if(!Engine)return
  const token=++epoch.current
  let heard=''
  try{
   const speech=recognizer.current=new Engine()
   speech.lang='zh-CN'
   if(local){
    speech.processLocally=true
    if(speech.processLocally!==true)throw Error('local')
   }
   speech.continuous=false
   speech.interimResults=true
   speech.onstart=()=>{
    if(token!==epoch.current)return
    set('record')
    let elapsed=0
    timer.current=window.setInterval(()=>{tick(++elapsed);if(elapsed===59)stop()},1000)
   }
   speech.onresult=e=>{
    if(token!==epoch.current)return
    heard=Array.from(e.results).map(a=>a[0]?.transcript||'').join('').trim()
    edit(heard)
   }
   speech.onend=()=>{if(token===epoch.current)review(heard)}
   speech.onerror=e=>{
    if(token!==epoch.current)return
    const code=e?.error
    failure(code==='not-allowed'||code==='service-not-allowed'
     ?'无法使用麦克风，请检查权限。'
     :code==='no-speech'?'没听清这句话，请再说一遍。'
     :code==='network'?'浏览器听写连接中断，请检查网络。'
     :code==='audio-capture'?'没有找到可用的麦克风，请检查设备。'
     :'听写暂时不可用，可以改用键盘听写。')
   }
   muted.current=true;duck(true)
   set('starting')
   speech.start()
  }catch{if(token===epoch.current)failure('无法开启听写，请检查权限。')}
 }
 async function read(blob:Blob){
  const token=++epoch.current
  warn('');set('loading')
  const request=req.current=new AbortController()
  try{
   const pcm=await toPCM(blob)
   if(token!==epoch.current)return
   const out=await api<{text:string}>('voice',{pcm},request.signal)
   if(token===epoch.current)review(out.text)
  }catch(e){if(token===epoch.current)failure((e as Error).message)}
  finally{if(req.current===request)req.current=undefined}
 }
 function selectFile(capture:boolean){
  const input=upload.current
  if(!input)return
  abort();warn('');edit('');set('options')
  picking.current=true
  if(capture)input.setAttribute('capture','user')
  else input.removeAttribute('capture')
  input.click()
 }
 async function start(){
  const token=++epoch.current
  set('starting')
  try{
   muted.current=true;duck(true)
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
   if(token!==epoch.current){stream.getTracks().forEach(t=>t.stop());return}
   mic.current=stream
   const rec=record.current=new MediaRecorder(stream)
   const blobs:Blob[]=[]
   rec.ondataavailable=e=>{if(token===epoch.current&&e.data.size)blobs.push(e.data)}
   rec.onstop=()=>{
    if(token!==epoch.current)return
    release();void read(new Blob(blobs,{type:rec.mimeType}))
   }
   rec.onerror=()=>{if(token===epoch.current)failure('录音中断了，可以再试一次。')}
   let measure:(()=>void)|undefined
   try{
    const a=ctx.current=new AudioContext()
    const level=a.createAnalyser();level.fftSize=256
    a.createMediaStreamSource(stream).connect(level)
    const bars=new Uint8Array(level.frequencyBinCount)
    measure=()=>{
     level.getByteFrequencyData(bars)
     if(meter.current)Array.from(meter.current.children).forEach((el,i)=>{
      ;(el as HTMLElement).style.transform='scaleY('+(.09+bars[(i*3+1)%30]/275)+')'
     })
    }
   }catch{/* A device without a level meter may still record. */}
   rec.start()
   if(token!==epoch.current)return
   set('record')
   const when=performance.now()
   timer.current=window.setInterval(()=>{
    const age=(performance.now()-when)/1000
    tick(Math.floor(age))
    if(age>=59&&rec.state==='recording'){stop();return}
    measure?.()
   },90)
  }catch{if(token===epoch.current)failure('无法使用麦克风，请检查权限，或选择一段录音。')}
 }
 function begin(){
  active?.();active=closer.current
  tick(0)
  if(canRun){
   if(supported)void start()
   else selectFile(true)
  }else if(canHear)hear()
  else keyboard()
 }
 const remain=max-text.length
 const head=phase==='record'?'正在听 · '+time+' 秒':phase==='review'?'听写好了，先校对':phase==='loading'?'正在转成文字…':phase==='starting'?'请允许使用麦克风':phase==='keyboard'?'点键盘上的麦克风听写，也可以直接打字。':'语音输入'
 return <div ref={tray} className={'speech '+(phase==='closed'?'idle':'expanded')+' speech-'+phase} onClick={e=>e.stopPropagation()}>
  {phase==='closed'?<>
   <small id={hintId} className="mic-note">{hint}</small>
   <button type="button" className="mic-key" title={'语音输入 · '+label} aria-label={'语音输入 · '+label} aria-describedby={hintId} onClick={begin}><Mic size={16}/>语音</button>
  </>:<>
   <div className="speech-head"><b role="status">{phase!=='keyboard'&&<Mic size={16}/>}{head}</b>
    <button type="button" aria-label="取消语音输入" onClick={close}><X size={18}/></button></div>
   {error&&<small role="alert">{error}</small>}
   {phase==='options'&&<>
    {canRun&&<small>录音最长 60 秒，文件不超过 16 MB。{hint}，主机不保存原音。</small>}
    <div className="actions">
     {error&&(canRun?supported:canHear)&&<button type="button" className="btn small primary" onClick={begin}><Mic size={16}/>再试一次</button>}
     {canRun&&!supported&&<button type="button" className="btn small primary" onClick={()=>selectFile(true)}><Mic size={16}/>用手机录音</button>}
     {canRun&&<button type="button" className="btn small" onClick={()=>selectFile(false)}><FileAudio2 size={16}/>选取录音</button>}
     <button type="button" className="btn small" onClick={keyboard}>键盘听写</button>
    </div>
   </>}
   {phase==='record'&&<>
    <div className="speech-rec"><div ref={meter} className={ctx.current?'':'local-hearing'} aria-hidden="true">{Array.from({length:22},(_,i)=><i key={i}/>)}</div>
     <button className="btn primary small" type="button" onClick={stop}><Square size={14} fill="currentColor"/>说好了</button>
    </div>
    {draft&&<span className="spoken-line">{draft}</span>}
    {canRun&&<div className="speech-file"><small>最长 60 秒，主机不保存原音</small><button type="button" onClick={()=>selectFile(false)}>选取录音</button></div>}
   </>}
   {phase==='review'&&<>
    <textarea className="field" aria-label="校对语音文字" rows={3} value={draft} onChange={e=>edit(e.target.value)}/>
    <div className="actions"><button type="button" className="btn primary small" disabled={!draft.trim()||draft.trim().length>remain} onClick={()=>{write(text+draft.trim());close()}}><Check size={15}/>{text?'追加到末尾':'放入输入框'}</button>
     <button type="button" className="btn small" onClick={begin}>重新录</button>
     <small>{remain<draft.trim().length?'请删减 '+(draft.trim().length-remain)+' 字':'还可写 '+(remain-draft.trim().length)+' 字'}</small>
    </div>
   </>}
   {phase==='loading'&&<span className="moving-ink" role="status">正在辨认字句，随时可取消</span>}
  </>}
  {canRun&&<input hidden ref={upload} accept="audio/*" type="file" onChange={e=>{
   const file=e.target.files?.[0];e.target.value=''
   if(active!==closer.current||!picking.current)return
   picking.current=false
   if(file)void read(file)
  }}/>}
 </div>
}
