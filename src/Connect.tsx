import {useEffect,useState} from 'react'
import {ArrowRight,Check,Copy,Eye,EyeOff,KeyRound,LockKeyhole,LogOut,QrCode,Share2,UsersRound,Wifi} from 'lucide-react'
import {Panel} from './ui'
import {account,api,publicVisit,retry,useLive} from './connected'
import {type Props} from './shared'
import {media} from './media'
import './connect.css'

export async function copyText(value:string){
 try{await navigator.clipboard.writeText(value);return true}catch{
  const area=document.createElement('textarea')
  area.value=value;area.readOnly=true;area.style.cssText='position:fixed;opacity:0;inset:8px auto auto 8px;font-size:16px'
  document.body.appendChild(area);area.select();area.setSelectionRange(0,value.length)
  let copied=false
  try{copied=document.execCommand('copy')}catch{}
  area.remove()
  return copied
 }
}
function entryCode(code:string){return code.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10)}
type Invite={code:string;link:string;expires:number;qr:string}
type Task='leave'|'delete'|'password'|'rename'
const tasks={leave:'解除同行',delete:'删除账号',password:'换口令',rename:'改昵称'}
function Wait({inv,copy,close}:{inv:Invite;copy:(s:string)=>void;close:()=>void}){
 const [now,tick]=useState(Date.now())
 useEffect(()=>{const t=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(t)},[])
 const left=Math.max(0,Math.ceil((inv.expires-now)/1000))
 if(!left)return <p>同行码已过期。<button className="sy-link" onClick={close}>收起重新生成</button></p>
 return <div className="join-qr">
  <img src={inv.qr} width="190" height="190" alt="用对方的手机扫描同行码"/>
  <div>
   <p>请对方扫码，或输入这串同行码</p>
   <strong>{inv.code.slice(0,5)} {inv.code.slice(5)}</strong>
   <small>仅可使用一次 · {Math.floor(left/60)} 分 {String(left%60).padStart(2,'0')} 秒后失效</small>
   <div className="actions">
    <button className="btn small" onClick={()=>copy(inv.code)}><Copy size={15}/>复制同行码</button>
    <button className="btn small" onClick={async()=>{if(navigator.share){try{await navigator.share({title:'灵语桥',text:'想邀你一起逛逛园子',url:inv.link})}catch{/* Sharing cancelled. */}}else copy(inv.link)}}><Share2 size={15}/>{typeof navigator.share==='function'?'分享链接':'复制链接'}</button>
    <button className="btn ghost small" onClick={close}>取消邀请</button>
   </div>
  </div>
 </div>
}
function Password({label,value,set,existing}:{label:string;value:string;set:(s:string)=>void;existing?:boolean}){
 const [shown,show]=useState(false)
 return <div className="key-row"><label>{label}
   <input className="field" value={value} minLength={8} maxLength={128} type={shown?'text':'password'} autoComplete={existing?'current-password':'new-password'} placeholder="至少 8 位，请用专属口令" required onChange={e=>set(e.target.value)}/></label>
   <button type="button" onClick={()=>show(!shown)} aria-label={shown?'隐藏口令':'显示口令'}>{shown?<EyeOff size={18}/>:<Eye size={18}/>}</button>
 </div>
}
export default function Connect({go,toast,id,page}:Props){
 const {service,member,offline,pending}=useLive()
 const duo=page==='duo'
 const [create,signup]=useState(true)
 const [username,user]=useState('')
 const [name,nick]=useState(member?.name||'')
 const [password,pass]=useState('')
 const [next,newPass]=useState('')
 const [invite,setInvite]=useState<Invite>()
 const [code,type]=useState(entryCode(page==='connect'||duo?id||'':''))
 const [peer,preview]=useState('')
 const [err,error]=useState('')
 const [busy,lock]=useState(false)
 const [action,choose]=useState<Task>()
 const [confirmed,agree]=useState(false)
 const [displayMenu,menu]=useState(false)
 async function safely(task:()=>Promise<void>){
  if(busy)return
  lock(true);error('')
  try{await task()}catch(e){error((e as Error).message)}
  finally{lock(false)}
 }
 const verify=(v:string)=>safely(async()=>{
  const {name}=await api<{name:string}>('verify',{code:v})
  preview(name)
 })
 useEffect(()=>{
  if(member&&!member.room&&code.length===10&&!peer)void verify(code)
 },[member?.uid])
 useEffect(()=>{if(member?.room)setInvite(undefined)},[member?.room])
 function reset(){choose(undefined);pass('');newPass('');agree(false);error('')}
 const external=!!service?.external
 const register=()=>safely(async()=>{
  if(!/^[\p{L}\p{N}_.-]{3,32}$/u.test(username.trim()))throw Error('登录名需要 3 到 32 个字，可以用中文、字母、数字、点、横线和下划线。')
  if(create&&!/^[\p{L}\p{N}·_-]{1,10}$/u.test(name.trim()))throw Error('昵称请用 1 到 10 个字，不含空格。')
  if(create&&external&&code.length!==10)throw Error('临时外网注册需要 10 位同行码。')
  await account(create?'signup':'login',{account:username,password,name:create?name:undefined,code})
  pass('');toast(create?'欢迎来到你的园子':'欢迎回来')
 })
 const perform=()=>safely(async()=>{
  if(!action)return
  await account(action,{room:member?.room,name,password,next})
  toast(tasks[action]+'成功')
  reset()
  if(action==='delete')go('home')
 })
 const copy=async (s:string)=>{if(await copyText(s))toast('已复制');else error('浏览器未允许复制，请长按选择。'+s)}
 const counter=!!action&&['leave','delete'].includes(action)
 const codeField=<label>对方的同行码
  <input className="field join-code" value={code} maxLength={12} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="输入 10 位同行码" onChange={e=>{type(entryCode(e.target.value));preview('');error('')}}/>
 </label>
 return <Panel title={duo?'双人灵语':member?.room?'两人的园子':member?'邀请同行':'两人同游'} className="connect" sub={duo?'桃花共读 · 两人在线':service?(external?'临时外网入口':<><Wifi size={14}/> 同一 Wi-Fi 内可用</>):'本机体验'}>
  {!service?<div className="join-stack">
   <p>{offline?'主机连接中断，请确认电脑上的服务仍在运行。':(publicVisit?'当前是静态体验版。':'当前是离线版。')+'两人联机时，在电脑上运行「启动灵语桥」，两部手机连接同一 Wi-Fi，扫描同网入口。'}</p>
   <div className="actions">
    {location.protocol==='file:'&&<a className="btn primary" href="http://127.0.0.1:5196/#duo" target="_blank" rel="noreferrer">在主机上打开联机版</a>}
    {offline?<button className="btn primary" onClick={retry}>重新连接</button>:<button className="btn" onClick={()=>go('scroll')}>同机体验</button>}
    <button className="btn" onClick={()=>go('home')}>回园子</button>
   </div>
  </div>:!member?<div className="join-stack">
   <div className="join-banner"><h2>{code?'有人邀你来园子':duo?'一起读一件小事':'各写一页，相逢桥上'}</h2><p>{duo?'各自登录，首次扫码结伴。两人到齐，自动开场。':'两人各用一个账号。私藏和草稿只给自己看。'}</p></div>
   <div className="join-tabs">{['第一次来','登录'].map((label,i)=><button key={i} aria-pressed={create===(i===0)} onClick={()=>{signup(!i);error('');pass('')}}>{label}</button>)}</div>
   <form className="join-stack" onSubmit={e=>{e.preventDefault();void register()}}>
    {create&&<label>园中昵称<input className="field" required autoComplete="nickname" value={name} maxLength={10} onChange={e=>nick(e.target.value)} placeholder="对方会看到这个名字"/></label>}
    <label>登录名<input className="field" required minLength={3} maxLength={32} autoCapitalize="none" autoComplete="username" autoCorrect="off" value={username} onChange={e=>user(e.target.value)} placeholder="3 至 32 个字，登录时用"/></label>
    <Password label="口令" value={password} set={pass} existing={!create}/>
    {create&&external&&codeField}
    <button className="btn primary" disabled={busy} type="submit">{busy?'正在入园…':create?'建立我的园子':'进入我的园子'}<ArrowRight size={17}/></button>
    <small><LockKeyhole size={14}/> {external?'请保管好登录名与口令。':'仅在信任的网络使用，局域网网页通过 HTTP 连接。'} 记录保存在提供此网页的电脑，演示数据独立存放。请记好口令。</small>
    <button type="button" className="btn ghost small" onClick={()=>go('home')}>先看本机演示</button>
   </form>
  </div>:<div className="join-stack">
   <div className="partner">
    <img src={media('./art/'+member.role+'.webp')} alt=""/>
    <div><strong>{member.name}</strong><small>我 · {member.account}</small></div>
    {member.room&&<><i/><div><strong>{member.peer}</strong><small>已结伴</small></div><img src={media('./art/'+(member.role==='a'?'b':'a')+'.webp')} alt=""/></>}
   </div>
   {member.room?<div className="actions"><button className="btn primary" onClick={()=>go('daily')}><UsersRound size={17}/>一起抽题</button>
    <button className="btn" onClick={()=>go('duo')}>桃花共读</button><button className="btn ghost" onClick={()=>go('home')}>回园子</button></div>:<>
    <small>{duo?'等待另一人加入。一人生成同行码，另一人扫码或输入，结伴后自动开始。':'可以先独自用观心和自卷。想一起读时，一人生成同行码，另一人输入或扫码。'}</small>
    {invite?<Wait inv={invite} copy={copy} close={()=>safely(async()=>{await api('cancel',{});setInvite(undefined)})}/>:<>
     {!code&&<button className="btn primary" disabled={busy} onClick={()=>safely(async()=>setInvite(await api('invite',{duo})))}><QrCode size={17}/>生成我的同行码</button>}
     {codeField}
     {peer?<div className="join-match"><h3>和「{peer}」一起入园？</h3><p>先核对对方的昵称。结伴后，随时可以解除同行。</p><div className="actions">
      <button className="btn primary" disabled={busy} onClick={()=>safely(async()=>{await account('join',{code});if(!duo)go('home')})}><Check size={15}/>确认结伴</button>
      <button className="btn small" onClick={()=>{type('');preview('');go(duo?'duo':'connect')}}>取消</button></div></div>:
      <button className="btn" disabled={code.length!==10||busy} onClick={()=>verify(code)}>核对昵称</button>}
    </>}
    <button className="btn ghost" onClick={()=>go('solo')}>先理一理自己的话</button>
   </>}
   <div className="account-menu">
    <div className="actions">
     <button className="btn ghost small" aria-expanded={displayMenu} onClick={()=>{menu(!displayMenu);reset()}}><KeyRound size={15}/>账号管理</button>
     <button className="btn ghost small" disabled={busy||!!pending} onClick={()=>safely(async()=>{await account('logout');go('home')})}><LogOut size={15}/>退出登录</button>
    </div>
    {displayMenu&&!action&&<div className="actions">{(['rename','password','leave','delete'] as Task[]).map(t=>t==='leave'&&!member.room?null:
     <button key={t} className="btn small" onClick={()=>{choose(t);nick(member.name)}}>{tasks[t]}</button>)}</div>}
    {action&&<form className="join-stack" onSubmit={e=>{e.preventDefault();void perform()}}>
     <h3>{tasks[action]}</h3>
     {counter&&<label className="confirm-loss"><input type="checkbox" checked={confirmed} onChange={e=>agree(e.target.checked)}/>
     我知道{member.room?'两人的共读、桥灯、信笺、信件草稿、照片和小景都将清除。':''}{action==='delete'?'我的账号和自卷也会删除，无法恢复。':'各自的自卷会保留。'}</label>}
     {action==='rename'?<label>园中昵称<input className="field" required maxLength={10} value={name} onChange={e=>nick(e.target.value)}/></label>:
      <Password label="当前口令" value={password} set={pass} existing/>}
     {action==='password'&&<Password label="新口令" value={next} set={newPass}/>}
     <div className="actions"><button className="btn small" type="button" onClick={reset}>取消</button><button className="btn small primary" disabled={busy||counter&&!confirmed}>确认{tasks[action]}</button></div>
    </form>}
   </div>
  </div>}
  {err&&<p role="alert" className="join-error">{err}</p>}
 </Panel>
}
