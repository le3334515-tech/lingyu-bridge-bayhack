import {useEffect,useRef,useState} from 'react'
import {Check,Mic,FileAudio2,Square,X} from 'lucide-react'
import {api,useLive} from './connected'
import {duck} from './sound'
import './voice.css'

type Phase='closed'|'choose'|'starting'|'record'|'loading'|'review'
type Input={text:string;write:(text:string)=>void;max?:number;label:string}
let active: (()=>void)|undefined
export function closeVoice(){active?.()}
type LocalHearing={
 lang:string;processLocally:boolean;continuous:boolean;interimResults:boolean
 onresult:(e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void
 onerror:()=>void;onend:()=>void;start:()=>void;stop:()=>void;abort:()=>void
}
type Speech={new():LocalHearing;available?:(options:{langs:string[];processLocally:true})=>Promise<string>}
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
 const [denied,deny]=useState(false)
 const [local,localReady]=useState(false)
 const recognizer=useRef<LocalHearing|undefined>(undefined)
 const tray=useRef<HTMLDivElement>(null)
 const upload=useRef<HTMLInputElement>(null)
 const meter=useRef<HTMLDivElement>(null)
 const record=useRef<MediaRecorder|undefined>(undefined)
 const mic=useRef<MediaStream|undefined>(undefined)
 const ctx=useRef<AudioContext|undefined>(undefined)
 const req=useRef<AbortController|undefined>(undefined)
 const epoch=useRef(0),timer=useRef(0)
 const supported=!!(window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof window.MediaRecorder==='function'&&!denied)
 const canRun=!!live.service?.voice&&(!live.service.external||!!live.member)
 function release(){
  clearInterval(timer.current)
  mic.current?.getTracks().forEach(t=>t.stop())
  mic.current=undefined
  if(ctx.current)void ctx.current.close().catch(()=>{})
  ctx.current=undefined
  if(record.current||recognizer.current){duck(false);record.current=undefined;recognizer.current=undefined}
 }
 function abort(){
  epoch.current++
  req.current?.abort()
  if(record.current?.state==='recording')record.current.stop()
  recognizer.current?.abort()
  release()
 }
 function close(){
  if(active===closer.current)active=undefined
  abort();edit('');warn('');set('closed')
 }
 useEffect(()=>{
  const leave=()=>{if(document.hidden&&(record.current||recognizer.current))close()}
  document.addEventListener('visibilitychange',leave)
  return ()=>{abort();if(active===closer.current)active=undefined;document.removeEventListener('visibilitychange',leave)}
 },[])
 const closer=useRef(close)
 useEffect(()=>{
  if(phase!=='choose'||canRun||!here||!Engine?.available)return
  let alive=true
  void Engine.available({langs:['zh-CN'],processLocally:true}).then(answer=>{if(alive)localReady(answer==='available')}).catch(()=>{})
  return ()=>{alive=false}
 },[phase,canRun])
 useEffect(()=>{
  if(phase!=='closed')tray.current?.scrollIntoView?.({block:'nearest',behavior:'instant'})
 },[phase])
 function hearOffline(){
  if(!Engine||!local||!here)return
  const token=++epoch.current
  set('record');tick(0);warn('')
  let heard=''
  const finish=()=>{
   if(token!==epoch.current)return
   epoch.current++;release()
   if(heard){edit(heard);set('review')}
   else{set('choose');warn('没能听清。请检查麦克风和本机语言包，或直接用键盘听写。')}
  }
  try{
   const speech=recognizer.current=new Engine()
   speech.lang='zh-CN';speech.processLocally=true
   if(speech.processLocally!==true)throw Error('local')
   speech.continuous=false;speech.interimResults=false
   speech.onresult=e=>{heard=Array.from(e.results).map(a=>a[0].transcript).join('').trim()}
   speech.onerror=finish;speech.onend=finish
   duck(true);speech.start()
   let elapsed=0
   timer.current=window.setInterval(()=>{tick(++elapsed);if(elapsed===58)speech.stop();if(elapsed===61)finish()},1000)
  }catch{finish()}
 }
 function useKeyboard(){
  const field=tray.current?.closest('.voice-field')?.querySelector('textarea')
  close()
  field?.focus()
 }
 async function read(blob:Blob){
  const token=++epoch.current
  warn('');set('loading')
  req.current=new AbortController()
  try{
   const pcm=await toPCM(blob)
   if(token!==epoch.current)return
   const out=await api<{text:string}>('voice',{pcm},req.current.signal)
   if(token!==epoch.current)return
   edit(out.text);set('review')
  }catch(e){if(token===epoch.current){warn((e as Error).message);set('choose')}}
 }
 async function start(){
  const token=++epoch.current
  set('starting');tick(0);warn('')
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
   if(token!==epoch.current){stream.getTracks().forEach(t=>t.stop());return}
   mic.current=stream
   const rec=new MediaRecorder(stream)
   record.current=rec
   const blobs:Blob[]=[]
   rec.ondataavailable=e=>{if(e.data.size)blobs.push(e.data)}
   rec.onstop=()=>{
    if(token!==epoch.current)return
    release();void read(new Blob(blobs,{type:rec.mimeType}))
   }
   rec.onerror=()=>{if(token!==epoch.current)return;abort();warn('录音中断了，可以再试一次。');set('choose')}
   duck(true)
   const a=new AudioContext()
   ctx.current=a
   const level=a.createAnalyser();level.fftSize=256
   a.createMediaStreamSource(stream).connect(level)
   const bars=new Uint8Array(level.frequencyBinCount)
   rec.start();set('record')
   const start=performance.now()
   timer.current=window.setInterval(()=>{
    const age=(performance.now()-start)/1000
    tick(Math.floor(age))
    if(age>=59&&rec.state==='recording')rec.stop()
    level.getByteFrequencyData(bars)
    if(meter.current)Array.from(meter.current.children).forEach((el,i)=>{
     ;(el as HTMLElement).style.transform='scaleY('+(.09+bars[(i*3+1)%30]/275)+')'
    })
   },90)
  }catch{if(token!==epoch.current)return;abort();deny(true);warn('暂时无法使用麦克风，请检查权限，或选择一段录音。');set('choose')}
 }
 const remain=max-text.length
 return <div ref={tray} className={'speech '+(phase==='closed'?'':'expanded')} onClick={e=>e.stopPropagation()}>
  {phase==='closed'?<button type="button" className="mic-key" title={'语音输入 · '+label} aria-label={'语音输入 · '+label} onClick={()=>{
   active?.();active=closer.current;set('choose')
  }}><Mic size={15}/>语音</button>:<>
   <div className="speech-head"><b><Mic size={16}/>{phase==='record'?'正在听 · '+time+' 秒':phase==='review'?'听写好了，先校对':phase==='loading'?'正在转成文字…':phase==='starting'?'请允许使用麦克风':'语音输入'}</b>
    <button type="button" aria-label="取消语音输入" onClick={close}><X size={18}/></button></div>
   {phase==='choose'&&!canRun&&<>
     <small>{local?'使用设备上已安装的普通话语言包。转成文字后可先修改。':live.service?.external&&!live.member?'登录后可用园中转写。也可以点键盘上的麦克风，直接听写。':'点键盘上的麦克风可以直接听写。使用电脑上启动的灵语桥，还能转写手机录音。'}</small>
     <div className="actions">{local&&<button type="button" className="btn small primary" onClick={hearOffline}><Mic size={16}/>本机听写</button>}
     <button type="button" className={'btn small'+(local?'':' primary')} onClick={useKeyboard}>打开输入框</button></div>
   </>}
   {phase==='choose'&&canRun&&<>
    <small>{supported?'说一段 60 秒以内的话。':'可用手机录音或选择已有录音，最长 60 秒。'}{live.service?.external?'音频将经临时隧道传到园子主机。':'音频传到园子主机识别。'}主机不保存原音，确认后填进当前输入框。</small>
    <div className="actions">
     {supported&&<button type="button" className="btn small primary" onClick={start}><Mic size={16}/>开始录音</button>}
     {!supported&&<button type="button" className="btn small primary" onClick={()=>{upload.current!.setAttribute('capture','user');upload.current!.click()}}>用手机录音</button>}
     <button type="button" className="btn small" onClick={()=>{upload.current!.removeAttribute('capture');upload.current!.click()}}><FileAudio2 size={16}/>选取录音</button>
    </div>
    {!supported&&<small>如果手机只打开文件夹，可用录音机录好后再选，或直接用键盘上的听写键。</small>}
   </>}
   {phase==='record'&&<div className="speech-rec"><div ref={meter} className={canRun?'':'local-hearing'} aria-hidden="true">{Array.from({length:22},(_,i)=><i key={i}/>)}</div>
    <button className="btn primary small" type="button" onClick={()=>{if(record.current?.state==='recording')record.current.stop();recognizer.current?.stop()}}><Square size={14} fill="currentColor"/>说好了</button>
   </div>}
   {phase==='review'&&<>
    <textarea className="field" aria-label="校对语音文字" rows={3} value={draft} onChange={e=>edit(e.target.value)}/>
    <div className="actions"><button type="button" className="btn primary small" disabled={!draft.trim()||draft.trim().length>remain} onClick={()=>{write(text+draft.trim());close()}}><Check size={15}/>{text?'追加到末尾':'放入输入框'}</button>
     <button type="button" className="btn small" onClick={()=>{edit('');set('choose')}}>重新录</button>
     <small>{remain<draft.trim().length?'请删减 '+(draft.trim().length-remain)+' 字':'还可写 '+(remain-draft.trim().length)+' 字'}</small>
    </div>
   </>}
   {phase==='loading'&&<span className="moving-ink" role="status">正在辨认字句，随时可取消</span>}
   {error&&<small role="alert">{error}</small>}
  </>}
  {canRun&&<input hidden ref={upload} accept="audio/*" type="file" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value=''}}/>}
 </div>
}
