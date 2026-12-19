import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,Copy,RefreshCw,Share2} from 'lucide-react'
import QR from 'qrcode'
import {copyText} from './Connect'
import {Chapter,useRound} from './Duo'
import {SoundButton} from './Journey'
import {publicCall,publicInvite} from './publicRoom'
import type {Props,Role} from './shared'

type Seat={room:string;token:string;role:Role;code:string;expires:number}
const storage='lingyu.publicDuo.v1'
const codePattern=/^[A-Z0-9]{10}$/
function parseCode(value:string){
 const code=value.match(/#duo\/([a-z0-9]{10})\b/i)?.[1]??value
 return code.replace(/[\s-]/g,'').toUpperCase()
}
function resume(invitation?:string):Seat|undefined{
 try{
  const seat=JSON.parse(sessionStorage.getItem(storage)||'null')
  if(!seat?.room||!seat.token||!['a','b'].includes(seat.role)||!codePattern.test(seat.code))return
  // A newly scanned invitation takes precedence over an earlier room in this tab.
  if(invitation===undefined||seat.code===invitation)return seat
 }catch{}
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
 seat?:Seat; busy:boolean; message:string; code:string; edit:(code:string)=>void
 enter:(code?:string)=>void; restart:()=>void
}
function Lobby({seat,busy,message,code,edit,enter,restart,go,toast}:LobbyProps){
 const live=useRound(seat?.room||'',seat?.token)
 const {state,error,expired}=live
 if(seat&&state&&state.phase!=='waiting'&&!expired)
  return <Chapter key={state.round+state.phase} {...live} state={state} role={seat.role} go={go} newRoom={restart}/>
 const host=seat?.role==='a'&&!expired
 return <main className="duo-wait duo-public" aria-label="双人灵语">
  <div className="j-tools"><button className="j-tool" onClick={()=>go('home')} aria-label="回到园子"><ChevronLeft/></button><SoundButton/></div>
  <section>
   <h1>桃花共读</h1>
   <p role="status">{busy?'正在连接…':expired?'房间已失效，请更换邀请。':error||
    (host?'请对方扫码或打开链接，两人到齐后自动开始。':seat?'已加入，等小满回到共读页。':'输入对方的同行码，或发起新邀请。')}</p>
   {host&&<Invitation seat={seat} toast={toast}/>}
   <form onSubmit={e=>{e.preventDefault();enter(code)}}>
    <label htmlFor="duo-code">对方的同行码</label>
    <div>
     <input id="duo-code" className="field join-code" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
      value={code} onChange={e=>edit(parseCode(e.target.value))} placeholder="输入 10 位同行码" maxLength={512}/>
     <button className="btn primary" disabled={busy||!codePattern.test(code)}>加入</button>
    </div>
   </form>
   {message&&<p role="alert">{message}</p>}
   <div className="actions">
    <button className="btn ghost small" disabled={busy} onClick={()=>enter()}><RefreshCw size={14}/>{seat?'更换邀请':'发起邀请'}</button>
    <button className="btn ghost small" onClick={()=>go('scroll')}>同机体验</button>
   </div>
  </section>
 </main>
}

export default function PublicDuo({id,go,toast}:Props){
 const invitation=id===undefined?undefined:parseCode(id)
 const [seat,setSeat]=useState(()=>resume(invitation))
 const [code,edit]=useState('')
 const [message,report]=useState('')
 const [busy,setBusy]=useState(false)
 const active=useRef<AbortController|null>(null)
 async function enter(target?:string){
  if(active.current)return
  if(target!==undefined&&!codePattern.test(target)){report('同行码应为 10 位字母或数字。');return}
  if(target&&target===seat?.code){report('这是当前房间的同行码，请输入对方的。');return}
  const ctrl=active.current=new AbortController()
  setBusy(true);report('')
  try{
   const next=await publicCall<Seat>(target?{action:'join',code:target}:{action:'create'},ctrl.signal)
   if(ctrl.signal.aborted)return
   try{sessionStorage.setItem(storage,JSON.stringify(next))}catch{}
   if(invitation!==undefined&&next.code!==invitation){
    try{history.replaceState(history.state,'','#duo')}catch{}
   }
   edit('');setSeat(next)
  }catch(err){
   if(!ctrl.signal.aborted)report((err as Error).message)
  }finally{
   if(active.current===ctrl){active.current=null;setBusy(false)}
  }
 }
 // The route key includes the invitation. Never create a second room while joining.
 useEffect(()=>{
  if(!seat)void enter(invitation)
  return ()=>{active.current?.abort();active.current=null}
 },[])
 function restart(){
  if(active.current)return
  try{sessionStorage.removeItem(storage)}catch{}
  setSeat(undefined);void enter()
 }
 return <Lobby key={seat?.room} seat={seat} go={go} toast={toast} busy={busy} message={message} code={code}
  edit={value=>{edit(value);report('')}} enter={enter} restart={restart}/>
}
