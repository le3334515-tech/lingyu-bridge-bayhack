import {useEffect,useId,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import {Check,Mic,FileAudio2,Square,X} from 'lucide-react'
import {api,publicVisit,useLive} from './connected'
import {duck} from './sound'
import {transcribeAudio} from './voiceAudio'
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
const chinese={langs:['zh-CN'],processLocally:true as const}
type Speech={
 new():Hearing
 available?:(options:typeof chinese)=>Promise<string>
 install?:(options:typeof chinese)=>Promise<boolean>
}
const browser=window as typeof window&{SpeechRecognition?:Speech;webkitSpeechRecognition?:Speech}
const Engine=browser.SpeechRecognition||browser.webkitSpeechRecognition
const here=!!(Engine&&'processLocally' in Engine.prototype&&Engine.available&&window.isSecureContext)

// Page-wide capabilities, never audio or text. A working local pack remains
// usable if the network recognizer goes down.
let unavailable:'browser'|'local'|undefined
let pack:'unknown'|'checking'|'available'|'downloadable'|'unavailable'|'installing'|'failed'='unknown'
const listeners=new Set<()=>void>()
function subscribe(update:()=>void){
 listeners.add(update)
 return ()=>{listeners.delete(update)}
}
function remember(value:typeof unavailable){
 if(value===unavailable)return
 unavailable=value
 listeners.forEach(update=>update())
}
async function checkPack(install=false){
 if(!here||!Engine?.available||pack==='installing'||pack==='checking')return
 if(!install&&pack!=='unknown')return
 pack=install?'installing':'checking'
 listeners.forEach(update=>update())
 try{
  // Never download a language pack or open the mic from a lifecycle callback.
  if(install&&!await Engine.install?.(chinese))throw Error('install')
  const status=await Engine.available(chinese)
  pack=status==='available'?'available':install?'failed'
   :Engine.install&&(status==='downloadable'||status==='downloading')?'downloadable':'unavailable'
 }catch{pack=install?'failed':'unknown'}
 listeners.forEach(update=>update())
}
function focusEnd(field:HTMLTextAreaElement|null|undefined){
 if(!field)return
 // Keep focus inside the tap gesture so the phone can open its keyboard.
 field.focus()
 field.setSelectionRange(field.value.length,field.value.length)
 field.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'})
}

export default function Voice({text,write,max=260,label}:Input){
 const live=useLive()
 const [phase,set]=useState<Phase>('closed')
 const [draft,edit]=useState('')
 const [error,warn]=useState('')
 const [time,tick]=useState(0)
 const language=useSyncExternalStore(subscribe,()=>pack)
 const local=language==='available'
 const hintId=useId()
 const tray=useRef<HTMLDivElement>(null)
 const upload=useRef<HTMLInputElement>(null)
 const meter=useRef<HTMLDivElement>(null)
 const record=useRef<MediaRecorder|undefined>(undefined)
 const recognizer=useRef<Hearing|undefined>(undefined)
 const mic=useRef<MediaStream|undefined>(undefined)
 const ctx=useRef<AudioContext|undefined>(undefined)
 const req=useRef<AbortController|undefined>(undefined)
 const epoch=useRef(0),timer=useRef(0),pending=useRef(0)
 const finishDictation=useRef<(()=>void)|undefined>(undefined)
 const transcript=useRef<HTMLSpanElement>(null)
 const correction=useRef<HTMLTextAreaElement>(null)
 const muted=useRef(false)
 const picking=useRef(false)
 const canRun=!!live.service?.voice&&(!live.service.external||!!live.member)
 const supported=!!(window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof window.MediaRecorder==='function')
 // A private session never silently switches to a browser's network recognizer.
 const canHear=!!(Engine&&window.isSecureContext&&(local||publicVisit||location.protocol==='file:'))
 const failed=useSyncExternalStore(subscribe,()=>unavailable)
 const engine=local?'local':'browser'
 const keyboardFirst=!canRun&&canHear&&failed===engine
 const hint=canRun?(live.service?.external?'录音经隧道传到园子主机转写':'录音交给园子主机转写')
  :keyboardFirst?'优先用键盘听写':local?'本机听写':canHear?'浏览器听写可能联网':'可用键盘听写'
 const closer=useRef(close)
 function release(){
  clearInterval(timer.current)
  clearTimeout(pending.current)
  finishDictation.current=undefined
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
  if(!canRun)void checkPack()
 },[canRun])
 useEffect(()=>{
  if(phase!=='closed'&&phase!=='keyboard')tray.current?.scrollIntoView?.({block:'nearest',behavior:'instant'})
 },[phase])
 useLayoutEffect(()=>{
  const line=transcript.current
  if(line)line.scrollTop=line.scrollHeight
 },[draft])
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
  focusEnd(tray.current?.closest('.voice-field')?.querySelector('textarea'))
 }
 function stop(){
  clearInterval(timer.current)
  set('loading')
  try{
   if(record.current?.state==='recording')record.current.stop()
   else finishDictation.current?.()
  }catch{failure('听写中断了，请再试一次。')}
 }
 function hear(){
  const Recognition=Engine
  if(!Recognition)return
  const token=++epoch.current
  let heard='',stopping=false,started=false,empty=0
  const interrupted=(message:string,preferKeyboard=false)=>{
   if(token!==epoch.current)return
   if(preferKeyboard)remember(engine)
   // Invalidate queued callbacks before abort(), which may fire onend inline.
   abort()
   warn(message+(preferKeyboard?(heard.trim()?'点「继续听写」':'点「键盘听写」')+'，再点键盘上的麦克风。':''))
   edit(heard.trim())
   set(heard.trim()?'review':'options')
  }
  // A browser may close a recognition session after a pause. Carry over the
  // text once, then treat the next result list as a replacement for its own segment.
  function listen(){
   if(token!==epoch.current||stopping||!Recognition)return
   if(document.hidden){close();return}
   const prefix=heard
   try{
    const speech=recognizer.current=new Recognition()
    const current=()=>token===epoch.current&&recognizer.current===speech
    speech.lang='zh-CN'
    if(local){
     speech.processLocally=true
     if(speech.processLocally!==true)throw Error('local')
    }
    speech.continuous=true
    speech.interimResults=true
    function ready(){
     if(stopping)return
     clearTimeout(pending.current)
     if(started)return
     started=true
     set('record')
     const when=performance.now()
     timer.current=window.setInterval(()=>tick(Math.floor((performance.now()-when)/1000)),1000)
    }
    speech.onstart=()=>{if(current())ready()}
    speech.onresult=e=>{
     if(!current())return
     ready()
     const segment=Array.from(e.results).map(a=>a[0]?.transcript||'').join('').trim()
     if(segment){
      empty=0
      if(unavailable===engine)remember(undefined)
     }
     heard=prefix+segment
     edit(heard)
    }
    speech.onend=()=>{
     if(!current())return
     clearTimeout(pending.current)
     recognizer.current=undefined
     if(stopping){review(heard);return}
     if(heard===prefix&&++empty>=3){
      interrupted('没有听到新的内容。',true)
      return
     }
     pending.current=window.setTimeout(listen,120)
    }
    speech.onerror=e=>{
     if(!current())return
     const code=e?.error
     if(code==='network'||code==='service-not-allowed'||code==='language-not-supported'){
      interrupted((local?'本机':'浏览器')+'听写暂时不可用。',true)
      return
     }
     if(stopping||code==='no-speech'){speech.onend();return}
     interrupted(code==='not-allowed'
      ?'无法使用麦克风，请检查权限。'
      :code==='audio-capture'?'没有找到可用的麦克风，请检查设备。'
      :'听写暂时不可用，可以改用键盘听写。')
    }
    // Only time out a segment that never starts. Do not cap dictation length.
    pending.current=window.setTimeout(()=>{
     if(current())interrupted('听写启动超时。',true)
    },12000)
    speech.start()
   }catch{if(token===epoch.current)interrupted('无法开启听写，请检查权限。')}
  }
  finishDictation.current=()=>{
   if(stopping||token!==epoch.current)return
   stopping=true
   clearTimeout(pending.current)
   const speech=recognizer.current
   if(!speech){review(heard);return}
   // Only wait for a final result after the user presses 说好了.
   pending.current=window.setTimeout(()=>{
    if(token!==epoch.current)return
    try{speech.abort()}catch{}
    if(token===epoch.current)review(heard)
   },6000)
   try{speech.stop()}catch{if(token===epoch.current)review(heard)}
  }
  muted.current=true;duck(true)
  set('starting')
  listen()
 }
 async function read(blob:Blob){
  const token=++epoch.current
  warn('');set('loading')
  const request=req.current=new AbortController()
  try{
   const heard=await transcribeAudio(blob,async pcm=>{
    const result=await api<{text:string}>('voice',{pcm},request.signal)
    return result.text
   },request.signal)
   if(token===epoch.current)review(heard)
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
   rec.start(1000)
   if(token!==epoch.current)return
   set('record')
   const when=performance.now()
   timer.current=window.setInterval(()=>{
    const age=(performance.now()-when)/1000
    tick(Math.floor(age))
    measure?.()
   },90)
  }catch{if(token===epoch.current)failure('无法使用麦克风，请检查权限，或选择一段录音。')}
 }
 function begin(retry=false){
  active?.();active=closer.current
  tick(0)
  if(canRun){
   if(supported)void start()
   else selectFile(true)
  }else if(canHear&&(retry||!keyboardFirst))hear()
  else keyboard()
 }
 const remain=max-text.length
 const retry=<button type="button" className="btn small" onClick={()=>begin(true)}>{local?'重试本机听写':'重试浏览器听写'}</button>
 const useLocal=local&&!canRun&&!keyboardFirst
 const head=phase==='record'?'正在听 · '+time+' 秒':phase==='review'?(error?'已保留听到的文字':'听写好了，先校对'):phase==='loading'?'正在转成文字…':phase==='starting'?'请允许使用麦克风':phase==='keyboard'?'点键盘上的麦克风听写，也可以直接打字。':'语音输入'
 return <div ref={tray} className={'speech '+(phase==='closed'?'idle':'expanded')+' speech-'+phase} onClick={e=>e.stopPropagation()}>
  {phase==='closed'?<>
   <small id={hintId} className="mic-note">{hint}</small>
   <button type="button" className="mic-key" title={'语音输入 · '+label} aria-label={'语音输入 · '+label} aria-describedby={hintId} onClick={()=>begin()}><Mic size={16}/>语音</button>
  </>:<>
   <div className="speech-head"><b role="status">{phase!=='keyboard'&&<Mic size={16}/>}{head}</b>
    <button type="button" aria-label="取消语音输入" onClick={close}><X size={18}/></button></div>
   {error&&<small role="alert">{error}</small>}
   {phase==='keyboard'&&keyboardFirst&&<div className="actions">{retry}</div>}
   {phase==='starting'&&!canRun&&<div className="actions"><button type="button" className="btn small" onClick={keyboard}>键盘听写</button></div>}
   {phase==='options'&&<>
    {canRun&&<small>{hint}，主机不保存原音。</small>}
    <div className="actions">
     {error&&!keyboardFirst&&!useLocal&&(canRun?supported:canHear)&&<button type="button" className="btn small primary" onClick={()=>begin(true)}><Mic size={16}/>再试一次</button>}
     {canRun&&!supported&&<button type="button" className="btn small primary" onClick={()=>selectFile(true)}><Mic size={16}/>用手机录音</button>}
     {canRun&&<button type="button" className="btn small" onClick={()=>selectFile(false)}><FileAudio2 size={16}/>选取录音</button>}
     <button type="button" className={'btn small'+(keyboardFirst?' primary':'')} onClick={keyboard}>键盘听写</button>
     {keyboardFirst&&retry}
    </div>
   </>}
   {!canRun&&(phase==='options'||phase==='keyboard')&&<>
    {useLocal&&<div className="actions"><button type="button" className="btn small primary" onClick={()=>begin(true)}>用本机听写</button></div>}
    {(language==='downloadable'||language==='failed')&&<div className="speech-file">
     <button type="button" onClick={()=>void checkPack(true)}>下载中文听写包</button>
     <small>{language==='failed'?'下载未完成，仍可用键盘听写。':'下载后可在本机听写。'}</small>
    </div>}
    {language==='installing'&&<small role="status">正在下载中文听写包，可先用键盘。</small>}
   </>}
   {phase==='record'&&<>
    <div className="speech-rec"><div ref={meter} className={ctx.current?'':'local-hearing'} aria-hidden="true">{Array.from({length:22},(_,i)=><i key={i}/>)}</div>
     <button className="btn primary small" type="button" onClick={stop}><Square size={14} fill="currentColor"/>说好了</button>
    </div>
    {draft&&<span ref={transcript} className="spoken-line">{draft}</span>}
    {!canRun&&!draft&&<div className="speech-file"><button type="button" onClick={keyboard}>键盘听写</button></div>}
    {canRun&&<div className="speech-file"><small>说完点「说好了」，主机不保存原音</small><button type="button" onClick={()=>selectFile(false)}>选取录音</button></div>}
   </>}
   {phase==='review'&&<>
    <textarea ref={correction} className="field" aria-label="校对语音文字" rows={3} value={draft} onChange={e=>edit(e.target.value)}/>
    <div className="actions"><button type="button" className="btn primary small" disabled={!draft.trim()||draft.trim().length>remain} onClick={()=>{write(text+draft.trim());close()}}><Check size={15}/>{text?'追加到末尾':'放入输入框'}</button>
     {error?<button type="button" className="btn small" onClick={()=>focusEnd(correction.current)}>继续听写</button>
      :<button type="button" className="btn small" onClick={()=>begin(true)}>重新录</button>}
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
