import {media} from './media'
import {useCallback,useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,Feather,Music2,VolumeX,ArrowLeftRight,ChevronRight,Menu,X,Mail,LockKeyhole} from 'lucide-react'
import {type Page,type Role,type Props,type Story,other,names,isLight} from './shared'
import {music} from './sound'
import './style.css'
import Pair,{seedStories} from './Pair'
import Memories,{unread} from './Memories'
import Self from './Self'
import Scroll from './Scroll'

const nav:[Page,string][]=[['home','园子'],['read','桃花共读'],['lights','桥灯'],['profile','自卷'],['letters','传笺'],['album','拾景']]
const routes:Page[]=[...nav.map(n=>n[0]),'daily','solo','scroll']
const parse=()=>{
 const [key,id]=location.hash.slice(1).split('/')
 const page=routes.find(n=>n===key)||'home'
 return {page,id}
}
const storageKey='lingyu.stories.v1'
function load():Story[]{
 try{const data=JSON.parse(localStorage.getItem(storageKey)||'null')
  if(Array.isArray(data)&&data.every(s=>s&&s.turns?.a&&s.turns.b))return data
 }catch{/* Private windows may only support in-memory changes. */}
 return seedStories()
}
function Header({page,role,go,switchRole,toast,stories}:Props){
 const [menu,toggle]=useState(false)
 const [playing,tune]=useState(false)
 const [,refresh]=useState(0)
 useEffect(()=>{
  const fn=()=>refresh(x=>x+1)
  window.addEventListener('lingyu:memory',fn)
  return ()=>window.removeEventListener('lingyu:memory',fn)
 },[])
 useEffect(()=>{toggle(false)},[page,role])
 const inbox=unread(role)
 const pending=stories.some(s=>!s.closed&&!isLight(s)&&s.kind==='read'&&!s.turns[role].confirmed)
 function listen(){
   try{music(!playing);tune(!playing)}catch{toast('当前设备无法播放园中乐声')}
 }
 return <header className="mast">
  <button className="brand" onClick={()=>go('home')}><img alt="" src={media("./mark.svg")} width="44" height="44"/>灵语桥</button>
  <nav className={menu?'nav-menu is-open':'nav-menu'} aria-label="园中去处">
   {nav.map(([target,label])=><button key={target} aria-current={page===target?'page':undefined} onClick={()=>{toggle(false);go(target)}}>
    {label}{((target==='letters'&&inbox>0)||(target==='read'&&pending))&&<i className="dot"/>}
   </button>)}
  </nav>
  <div className="tools">
   <button className="song" onClick={listen} aria-label={playing?'关闭乐声':'开启乐声'} title={playing?'关闭乐声':'开启乐声'} aria-pressed={playing}>
    {playing?<Music2 size={20}/>:<VolumeX size={20}/>}
   </button>
   <button className="switch" onClick={switchRole} title={'本机体验 · 切换到'+names[other(role)]} aria-label={'当前'+names[role]+'，切换到'+names[other(role)]}>
    <img alt="" src={media('./art/'+role+'.webp')}/>{names[role]}<ArrowLeftRight size={15}/>
   </button>
   <button className="nav-trigger" aria-label="园中去处" aria-expanded={menu} onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button>
  </div>
 </header>
}
function Garden({go,stories,role}:Props){
 const pending=stories.filter(s=>s.kind==='read'&&!s.closed&&!s.demo&&!s.turns[role].confirmed)
 const daily=stories.find(s=>s.kind==='daily'&&!s.closed&&!s.turns[role].confirmed)
 const old=stories.find(s=>s.id==='old'&&isLight(s))
 const lights=stories.filter(isLight)
 const links=[
  {art:'daily',title:'桥边抽题',sub:daily?'有一道题，等你来答':'选同一道题，猜猜彼此',action:()=>go('daily')},
  {art:'chao',title:'桃花共读',sub:'周五改约 · 四牌示例',action:()=>go('scroll')},
  {art:'deng',title:'桥灯',sub:old?'重温「周五改约」':'回看两个人留下的话',action:()=>go('lights',old?.id||lights[0]?.id)}
 ]
 return <main className="garden">
  <div className="hero">
   <div className="hero-art" aria-hidden="true">
    {[0,1,2,3,4,5,6].map(i=><i className={'petal petal-'+i} key={i}/>)}
   </div>
   <div className="intro">
    <h1>先读懂自己，<br/>再读懂<em>彼此。</em></h1>
    <p>有件小事放在心上？写下来，慢慢说。</p>
    <div className="intro-actions">
     <button className="start" onClick={()=>go('solo')}><Feather size={20} strokeWidth={1.6}/>先理一理<ArrowRight size={19}/></button>
     {pending.length?<button className="secondary" onClick={()=>go('read',pending[0].id)}><Mail size={17}/>有一份共读邀请</button>:
     <button className="secondary" onClick={()=>go('solo','example')}>试试改约示例<ChevronRight size={15}/></button>}
    </div>
   </div>
  </div>
  <div className="entries">{links.map(link=><button key={link.art} className="entry" onClick={link.action}>
    <img src={media('./art/'+link.art+'.svg')} alt=""/>
    <span><strong>{link.title}</strong><small>{link.sub}</small></span>
    <ChevronRight size={18} strokeWidth={1.45}/>
  </button>)}</div>
  <div className="garden-foot"><LockKeyhole size={13}/>本机双人体验 · 点击右上角切换角色</div>
 </main>
}
function App(){
 const [{page,id},show]=useState(parse)
 const [role,setRole]=useState<Role>(()=>{try{return sessionStorage.getItem('lingyu.role')==='b'?'b':'a'}catch{return 'a'}})
 const [stories,setStories]=useState<Story[]>(load)
 const [notice,setNotice]=useState('')
 const timeout=useRef(0)
 const toast=useCallback((msg:string)=>{
  clearTimeout(timeout.current);setNotice(msg)
  timeout.current=window.setTimeout(()=>setNotice(''),2600)
 },[])
 const go=useCallback((target:Page,item?:string)=>{
  location.hash=target+(item?'/'+item:'')
 },[])
 useEffect(()=>{
  const move=()=>{show(parse());window.scrollTo(0,0)}
  const refresh=(event:StorageEvent)=>{if(event.key===storageKey)setStories(load())}
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&parse().page==='scroll')go('home')}
  window.addEventListener('hashchange',move)
  window.addEventListener('storage',refresh)
  window.addEventListener('keydown',close)
  return ()=>{window.removeEventListener('hashchange',move);window.removeEventListener('storage',refresh);window.removeEventListener('keydown',close)}
 },[go])
 useEffect(()=>{
   document.title='灵语桥 · '+(page==='home'?'先读懂自己，再读懂彼此':page==='scroll'?'桃花共读':page==='solo'?'先理一理':page==='daily'?'桥边抽题':nav.find(n=>n[0]===page)?.[1])
 },[page])
 const put=(s:Story)=>{
   const updated=stories.some(old=>old.id===s.id)?stories.map(old=>old.id===s.id?s:old):[s,...stories]
   setStories(updated)
   try{localStorage.setItem(storageKey,JSON.stringify(updated))}catch{toast('本机空间不足，交流仅保留至刷新前')}
 }
 const switchRole=()=>{
  setRole(other(role))
  try{sessionStorage.setItem('lingyu.role',other(role))}catch{/* Session storage is optional. */}
  if(page==='letters'||page==='album'||page==='solo'||page==='profile')go(page)
  toast('已切换到'+names[other(role)]+'的视角')
  window.scrollTo(0,0)
 }
 const props={role,page,id,go,switchRole,toast,stories,put}
 const Screen=page==='home'?Garden:page==='solo'||page==='profile'?Self:page==='album'||page==='letters'?Memories:Pair
 return <>
  <div className={'shell '+(page==='home'?'at-home':'inside')} hidden={page==='scroll'}>
   <Header {...props}/>
   {page!=='scroll'&&<Screen key={[role,page,id].join('/')} {...props}/>}
   {notice&&<div role="status" className="toast">{notice}</div>}
  </div>
  {page==='scroll'&&<main className="exhibition"><Scroll/></main>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)

