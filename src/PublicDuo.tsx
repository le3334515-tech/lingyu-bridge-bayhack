import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,Copy,RefreshCw,Share2,Keyboard} from 'lucide-react'
import QR from 'qrcode'
import {copyText} from './Connect'
import {Chapter,useRound} from './Duo'
import {SoundButton} from './Journey'
import {canUseBackup,listenForPartner,publicCall,publicInvite,publicSeat,rememberSeat,type Seat} from './publicRoom'
import type {Props} from './shared'

const codePattern=/^[A-Z0-9]{10}$/
function parseCode(value:string){
 const text=value.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g,'').trim()
 const code=text.match(/#duo\/([a-z0-9]{10})\b/i)?.[1]??text.replace(/^(?:(?:我的|对方的)?同行码|邀请码)\s*:?\s*/,'')
 return code.replace(/[\s\-‐‑–—]/g,'').toUpperCase()
}

function resume(invitation?:string):Seat|undefined{
 const seat=publicSeat()
 if(invitation===undefined||seat?.code===invitation)return seat
}

function Invitation({seat,toast}:{seat:Seat;toast:Props['toast']}){
 const link=publicInvite(seat.code)
 const [png,image]=useState('')
 const [fallback,show]=useState(false)
 const [left,tick]=useState(()=>seat.expires-Date.now())
 useEffect(()=>{
  let mounted=true
  QR.toDataURL(link,{margin:4,width:400}).then(src=>{if(mounted)image(src)}).catch(()=>{if(mounted)show(true)})
  const timer=window.setInterval(()=>tick(seat.expires-Date.now()),1000)
  return ()=>{mounted=false;window.clearInterval(timer)}
 },[link,seat.expires])
 if(left<=0)return <p role="status">同行码已过期，请更换邀请。</p>
 const copy=async()=>{if(await copyText(link))toast('邀请链接已复制');else show(true)}
 async function share(){
  try{await navigator.share({title:'灵语桥 · 桃花共读',url:link})}
  catch(e){if((e as Error).name!=='AbortError')void copy()}
 }
 const seconds=Math.ceil(left/1000)
 return <div className="duo-invite">
  {png&&<img src={png} alt="请对方扫码加入桃花共读" width="180" height="180"/>}
  <div>
   <span>我的同行码</span>
   <strong>{seat.code.slice(0,5)} {seat.code.slice(5)}</strong>
   <small>{Math.floor(seconds/60)} 分 {String(seconds%60).padStart(2,'0')} 秒后失效</small>
   <div className="actions">
    <button className="btn small" onClick={copy}><Copy size={15}/>复制链接</button>
    {typeof navigator.share==='function'&&<button className="btn small" onClick={share}><Share2 size={15}/>分享</button>}
   </div>
   {fallback&&<label>长按复制邀请链接<input className="field" value={link} readOnly onFocus={e=>e.currentTarget.select()}/></label>}
  </div>
 </div>
}

type LobbyProps=Pick<Props,'go'|'toast'>&{
 seat?:Seat; busy:'create'|'join'|'direct'|undefined; message:string; code:string; edit:(code:string)=>void
 enter:(code?:string,direct?:boolean)=>void; restart:()=>void
}
function Lobby({seat,busy,message,code,edit,enter,restart,go,toast}:LobbyProps){
 const [keypad,showKeys]=useState(false)
 const composing=useRef(false)
 const parsed=parseCode(code)
 const valid=codePattern.test(parsed)
 const joining=busy==='join'
 const hint=!parsed?'':!/^[A-Z0-9]+$/.test(parsed)?'只填字母和数字':parsed.length>10?'超过 10 位':parsed.length+' / 10'
 const keys=parsed.replace(/[^A-Z0-9]/g,'').slice(0,10)
 function press(key:string){
  if(key==='清空')edit('')
  else if(key==='退格')edit(keys.slice(0,-1))
  else if(keys.length<10)edit(keys+key)
 }
 useEffect(()=>{listenForPartner(seat)},[seat?.room])
 const live=useRound(seat?.room||'',seat?.token)
 const {state,error,expired}=live
 useEffect(()=>{
  if(expired&&seat?.room.startsWith('direct:')&&publicSeat()?.room===seat.room)rememberSeat()
  if(seat&&state&&state.phase!=='waiting'&&!expired&&!seat.paired)rememberSeat({...seat,paired:true})
 },[seat,state?.phase,expired])
 if(seat&&state&&state.phase!=='waiting'&&!expired)
  return <Chapter key={state.round+state.phase} {...live} state={state} role={seat.role} go={go} newRoom={restart}/>
 const host=seat?.role==='a'&&!expired
 const direct=!expired&&seat?.room.startsWith('direct:')
 const backup=canUseBackup()
 return <main className={'duo-wait duo-public'+(keypad?' code-pad-open':'')} aria-label="双人灵语">
  <div className="j-tools"><button className="j-tool" onClick={()=>go('home')} aria-label="回到园子"><ChevronLeft/></button><SoundButton/></div>
  <section>
   <h1>桃花共读</h1>
   <p role="status">{joining?'正在加入…':busy==='direct'?'正在生成备用邀请…':busy?'正在生成邀请，也可以直接输入对方的码。':expired?'房间已失效，请更换邀请。':error||
    (host?direct?'备用邀请已生成，请对方扫码或输码。':'请对方扫码或输码，不用同一 Wi-Fi。':seat?'已加入，等'+(state?.names?.a||'小满')+'回到共读页。':'输入同行码即可联机，不用连同一个 Wi-Fi。')}
    {backup&&<><br/><small>备用通道经 ppng.io 转发密文。双方保持页面打开，掉线会自动重连。</small></>}
   </p>
   {host&&<Invitation seat={seat} toast={toast}/>}
   <form className="code-form" onSubmit={e=>{
    e.preventDefault()
    if(!composing.current&&valid&&!joining)enter(parsed)
   }}>
    <label htmlFor="duo-code">对方的同行码 <small id="code-hint">{hint}</small></label>
    <div>
     <input id="duo-code" type="text" className="field join-code" autoComplete="off" autoCapitalize="characters"
      inputMode={keypad?'none':'text'} enterKeyHint="go" autoCorrect="off" spellCheck={false} aria-describedby="code-hint"
      value={code} readOnly={keypad||joining}
      onCompositionStart={()=>{composing.current=true}}
      onCompositionEnd={()=>{composing.current=false}}
      onChange={e=>edit(e.currentTarget.value)}
      onPaste={e=>{
       const pasted=parseCode(e.clipboardData?.getData('text/plain')||'')
       if(codePattern.test(pasted)){e.preventDefault();edit(pasted)}
      }}
      placeholder="输入 10 位同行码" maxLength={512}/>
     <button type="submit" className="btn primary" disabled={joining||!valid}>加入</button>
    </div>
    <button type="button" className="code-toggle" aria-expanded={keypad} aria-controls="code-keys"
     onClick={()=>{composing.current=false;showKeys(!keypad)}}>
     <Keyboard size={17}/>{keypad?'收起键盘':'小键盘'}
    </button>
    {keypad&&<div id="code-keys" role="group" aria-label="同行码小键盘">
     {['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].map((row,i)=>
      <div key={row}>{(i===3?['清空',...row,'退格']:[...row]).map(key=>
       <button key={key} type="button" disabled={joining} onClick={()=>press(key)}>{key}</button>)}</div>)}
    </div>}
   </form>
   {message&&<p role="alert">{message}</p>}
   <div className="actions">
    <button className="btn ghost small" disabled={!!busy} onClick={()=>enter()}><RefreshCw size={14}/>{seat?'更换邀请':'发起邀请'}</button>
    {backup&&!direct&&<button className="btn ghost small" disabled={joining||busy==='direct'} onClick={()=>enter(undefined,true)}>备用邀请</button>}
    <button className="btn ghost small" onClick={()=>go('scroll')}>同机体验</button>
   </div>
  </section>
 </main>
}

export default function PublicDuo({id,go,toast}:Props){
 const invitation=id===undefined?undefined:parseCode(id)
 const [seat,setSeat]=useState(()=>resume(invitation))
 const [code,edit]=useState(()=>!seat&&invitation&&codePattern.test(invitation)?invitation:'')
 const [message,report]=useState('')
 // Only replace the polling subtree when changing rooms. The first automatic
 // invitation must leave the input, its selection and the phone keyboard intact.
 const [generation,reset]=useState(0)
 const [busy,setBusy]=useState<LobbyProps['busy']>()
 const active=useRef<{ctrl:AbortController;action:'create'|'join'}|null>(null)
 async function enter(target?:string,direct=false){
  if(active.current&&(active.current.action==='join'||!target&&!direct))return
  if(target!==undefined&&!codePattern.test(target)){report('同行码应为 10 位字母或数字。');return}
  if(target&&target===seat?.code){report('这是当前房间的同行码，请输入对方的。');return}
  // Joining an existing code takes precedence over a slow background create.
  active.current?.ctrl.abort()
  const ctrl=new AbortController()
  const action=target?'join':'create'
  active.current={ctrl,action}
  setBusy(direct?'direct':action);report('')
  try{
   let next:Seat
   if(direct)next=await (await import('./peerLink')).createDirect(ctrl.signal)
   else try{
    next=await publicCall<Seat>(target?{action:'join',code:target}:{action:'create'},ctrl.signal)
   }catch(error){
    if(target||ctrl.signal.aborted||!canUseBackup()||(error as {status?:number}).status)throw error
    setBusy('direct')
    next=await (await import('./peerLink')).createDirect(ctrl.signal)
   }
   if(ctrl.signal.aborted)return
   rememberSeat(next)
   if(invitation!==undefined&&next.code!==invitation){
    try{history.replaceState(history.state,'','#duo')}catch{}
   }
   if(target)edit('')
   if(seat||target)reset(n=>n+1)
   setSeat(next)
  }catch(err){
   if(!ctrl.signal.aborted){
    const failure=err as Error&{status?:number}
    report(failure.status?failure.message:target?
     '同行码已保留，请双方保持页面打开，再点「加入」。':
     canUseBackup()?'邀请未生成，请点「备用邀请」重试。':'请检查网络后再点「发起邀请」。')
   }
  }finally{
   if(active.current?.ctrl===ctrl){active.current=null;setBusy(undefined)}
  }
 }
 // The route key includes the invitation. Never create a second room while joining.
 useEffect(()=>{
  if(!seat)void enter(invitation)
  return ()=>{active.current?.ctrl.abort();active.current=null}
 },[])
 function restart(){
  if(active.current)return
  rememberSeat()
  setSeat(undefined);reset(n=>n+1);void enter()
 }
 return <Lobby key={generation} seat={seat} go={go} toast={toast} busy={busy} message={message} code={code}
  edit={value=>{edit(value);report('')}} enter={enter} restart={restart}/>
}
