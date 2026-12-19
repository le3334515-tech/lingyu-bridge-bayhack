import {Nicknames} from './GardenMap'
import {MusicShelf} from './MusicShelf'
import {media} from './media'
import {useCallback,useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,Feather,Music2,VolumeX,ArrowLeftRight,ChevronRight,Menu,X,LockKeyhole,Flower2,MessagesSquare,BookOpen,Mail,Bell,Settings2,UsersRound,ArrowUpRight,RefreshCcw,Home as HomeIcon} from 'lucide-react'
import {type Page,type Role,type Props,type Story,other,names,isLight} from './shared'
import {enabled,feedback,forgetMusic,music,level,volume} from './sound'
import {live,useLive,putStory,retry,clearWarning,publicVisit} from './connected'
import './style.css'
import Pair,{seedStories} from './Pair'
import Memories,{unread} from './Memories'
import Self from './Self'
import Experience from './Experience'
import Journey from './Journey'
import Handoff from './Handoff'
import Connect from './Connect'
import Visits from './Visits.tsx'
import Echoes,{useEchoes} from './Echoes'
import {Arrivals,wantsArrivals,rememberArrivals} from './Arrivals'
import {Panel} from './ui'
import './garden.css'
import './finish.css'
import './handbook.css'
import {BookOpenText} from 'lucide-react'
import Handbook,{topicFor} from './Handbook'
import {closeVoice} from './Voice'
import FlipGarden from './FlipGarden'

const nav:[Page,string][]=[['home','园子'],['read','共读'],['visits','游园'],['lights','桥灯'],['profile','自卷'],['letters','传笺'],['album','拾景']]
const mobile:[Page,string,typeof Mail][]=[['home','园子',HomeIcon],['read','共读',MessagesSquare],['visits','游园',Flower2],['letters','传笺',Mail],['profile','自卷',BookOpen]]
const extra:[Page,string][]=[['connect','两人同游'],['echoes','园中回音'],['settings','声音与动效'],['story','四幕长卷'],['solo','观心'],['daily','桥边抽题'],['scroll','桃花共读']]
const routeGuide:[Page,string]=['guide','新手指南']
const routes:[Page,string][]=[...nav,...extra,routeGuide,['practice','新手练习'],['flip','一起翻牌'],['classic','旧园子']]
const parse=():{page:Page;id?:string}=>{
 const [key,id]=location.hash.slice(1).split('/')
 const page=routes.find(n=>n[0]===key)?.[0]||'home'
 return {page,id}
}
const storageKey='lingyu.stories.v1'
function load():Story[]{
 try{const data=JSON.parse(localStorage.getItem(storageKey)||'null')
  if(Array.isArray(data)&&data.every(s=>s&&s.turns?.a&&s.turns.b))return data
 }catch{}
 return seedStories()
}
function localRole():Role{
 try{return sessionStorage.getItem('lingyu.role')==='b'?'b':'a'}catch{return 'a'}
}
function smallMotion(){
 try{return localStorage.getItem('lingyu.motion')==='quiet'}catch{return false}
}
document.documentElement.dataset.motion=smallMotion()?'quiet':'normal'
function Preferences({go,toast}:Props){
 const [levels,set]=useState(volume)
 const [quiet,toggle]=useState(smallMotion)
 const [arrivals,notify]=useState(wantsArrivals)
 const [sound,hear]=useState(enabled)
 useEffect(()=>{const listen=()=>hear(enabled());window.addEventListener('lingyu:music',listen);return ()=>window.removeEventListener('lingyu:music',listen)},[])
 const {member,service}=useLive()
 const host=service?.external&&!member?undefined:service
 return <Panel title="声音与动效" className="preferences">
  <MusicShelf/>
  <div className="mix-row"><div><strong>园中乐声</strong><small>园中配乐与触碰声</small></div>
  <button className="btn small" onClick={()=>{try{music(!sound);hear(enabled())}catch{toast('这台设备暂时不能播放声音')}}}>{sound?'静音':'开启乐声'}</button></div>
  {['园中配乐','操作音效'].map((s,i)=><label className="mix-row" key={s}>{s}
   <input type="range" min={0} max={100} value={Math.round(levels[i]*100)} onChange={e=>{
    const next=levels.slice();next[i]=Number(e.target.value)/100;set(next);level(next[0],next[1])
   }}/><small>{Math.round(levels[i]*100)}%</small></label>)}
  <div className="mix-row"><div><strong>减少动态效果</strong><small>直接看牌，跟随系统的减少动态设置。</small></div>
   <button className="btn small" role="switch" aria-checked={quiet} onClick={()=>{
    const v=quiet?'normal':'quiet';toggle(!quiet);document.documentElement.dataset.motion=v
    try{localStorage.setItem('lingyu.motion',v)}catch{}
   }}>{quiet?'已开启':'已关闭'}</button></div>
  <div className="mix-row"><div><strong>园中提醒</strong><small>两台设备结伴后，在页面里提示新回应，不显示原话。</small></div>
    <button className="btn small" role="switch" aria-label="园中提醒" aria-checked={arrivals} onClick={()=>{notify(!arrivals);rememberArrivals(!arrivals)}}>{arrivals?'已开启':'已关闭'}</button></div>
  <div className="mix-row"><div><strong>{member?'我的账号':'本机体验'}</strong><small>{member?member.name+' · '+(member.peer?'与'+member.peer+'同行':'尚未结伴'):'不同角色共用浏览器，交接时隐藏内容。'}</small></div>
   <button className="btn small" onClick={()=>go('connect')}>{member?'管理账号':'两人同游'}</button></div>
  {!member&&<Nicknames edit go={go}/>}
  <p className="muted">{host?.model.available?'观心由园子主机上的 Qwen3-4B 辅助。':'观心可使用示例或自己写。'}{host?.voice?'录音由园子主机上的 SenseVoice 转写。':publicVisit?'浏览器听写可能联网，也可以用输入法听写。':'设备支持时可用本机听写，也可以用输入法听写。'}</p>
 </Panel>
}

function Header(p:Props){
 const {page,role,go,switchRole,toast}=p
 const [menu,toggle]=useState(false)
 const [playing,tune]=useState(enabled)
 const {member,service,pending}=useLive()
 const rows=useEchoes(p)
 const incoming=rows.some(r=>r.priority===1)
 const wrap=useRef<HTMLElement>(null)
 useEffect(()=>{
  const event=()=>tune(enabled())
  const off=(e:PointerEvent)=>{if(!wrap.current?.contains(e.target as Node))toggle(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')toggle(false)}
  window.addEventListener('lingyu:music',event)
  window.addEventListener('pointerdown',off);window.addEventListener('keydown',key)
  return ()=>{window.removeEventListener('lingyu:music',event);window.removeEventListener('pointerdown',off);window.removeEventListener('keydown',key)}
 },[])
 useEffect(()=>{toggle(false)},[page,role])
 function listen(){try{music(!playing);tune(enabled())}catch{toast('当前设备无法播放园中乐声')}}
 return <header className="mast" ref={wrap}>
  <button className="brand" onClick={()=>go('home')}><img alt="" src={media('./mark.svg')} width="44" height="44"/>灵语桥</button>
  <nav className={'nav-menu '+(menu?'is-open':'')} aria-label="园中去处">
   {[...nav,routeGuide,...(menu?[extra[0],extra[1],extra[2],extra[3]]:[])].map(([target,label])=><button key={target} aria-current={page===target?'page':undefined} onClick={()=>{toggle(false);go(target,target==='guide'?topicFor(page):undefined)}}>
    {label}{target==='letters'&&unread(role)>0&&<i className="dot"/>}
   </button>)}
   {menu&&!member&&<button className="demo-change" onClick={()=>{toggle(false);switchRole()}}>交给{names[other(role)]}</button>}
  </nav>
  <div className="tools">
   <button className="song" onClick={listen} aria-label={playing?'关闭乐声':'开启乐声'} title={playing?'关闭乐声':'开启乐声'} aria-pressed={playing}>
    {playing?<Music2 size={20}/>:<VolumeX size={20}/>}
   </button>
   <button className="bell" onClick={()=>go('echoes')} title="园中回音" aria-label="园中回音"><Bell size={19}/>{incoming&&<i className="dot"/>}</button>
   <button className="tuning" aria-label="声音与动效" onClick={()=>go('settings')}><Settings2 size={19}/></button>
   {member?<button className="account" onClick={()=>go('connect')} aria-label="管理账号">
    <img src={media('./art/'+role+'.webp')} alt=""/><span>{pending?'同步中':member.name}</span>
   </button>:service?<button className="join" onClick={()=>go('connect')}><UsersRound size={17}/>两人同游</button>:
    <button className="switch" onClick={switchRole} aria-label={'本机演示，交给'+names[other(role)]}>
     <img alt="" src={media('./art/'+role+'.webp')}/>{names[role]}<ArrowLeftRight size={15}/>
    </button>}
   <button className="nav-trigger" aria-label="园中去处" aria-expanded={menu} onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button>
  </div>
 </header>
}
function Dock({page,go,role}:Props){
 return <nav className="dock" aria-label="常用入口">{mobile.map(([key,label,Icon])=><button key={key} aria-current={key===page?'page':undefined} onClick={()=>go(key)}>
  <Icon size={21} strokeWidth={1.65}/>{label}{key==='letters'&&unread(role)>0&&<i className="dot"/>}
 </button>)}</nav>
}
function Garden(p:Props){
 const {go,stories,role,switchRole}=p
 const {member,service}=useLive()
 const today=useEchoes(p)
 const fresh=today.find(e=>e.priority<=2)
 const daily=stories.find(s=>s.kind==='daily'&&!s.closed&&!s.turns[role].confirmed)
 const current=stories.find(s=>s.kind==='read'&&!s.closed&&(!s.turns[role].confirmed||!s.turns[role].done&&!isLight(s)))
 const read=()=>member?go('read',current?.id):go('scroll')
 const lights=stories.filter(isLight)
 const old=lights.find(s=>s.id==='old')
 const links=[
  {art:'daily',title:'桥边抽题',sub:daily?'有一道题，等你来答':'选同一道题',action:()=>go('daily')},
  {art:'chao',title:'桃花共读',sub:member?(current?'接着读上次的事':'邀请对方一起读'):'一部手机，两人体验',action:()=>member?go('read'):go('scroll')},
  {art:'deng',title:'桥灯',sub:old?'重温「周五改约」':lights.length?'有 '+lights.length+' 盏灯亮着':'留下共同的一页',action:()=>go('lights',old?.id||lights[0]?.id)}
 ]
 const guest=!member
 return <main className="garden">
  <div className="hero">
   <div className="hero-art" aria-hidden="true">
    <i className="halo"/><i className="sun-path"/><i className="float-line"/>
    {[0,1,2,3,4,5,6].map(i=><i className={'petal petal-'+i} key={i}/>)}
   </div>
   <div className="intro">
    <h1><span>先读懂自己，</span><span>再读懂<em>彼此。</em></span></h1>
    <p>有件小事放在心上？说一句就好。</p>
    <div className="intro-actions">
     <button className="start" onClick={()=>{feedback('paper');go('solo')}} aria-label="观心，先理一理"><Feather size={20} strokeWidth={1.7}/>观心<ArrowRight size={19}/></button>
     <button className="secondary" onClick={()=>{feedback('touch');read()}}>入画共读<ArrowUpRight size={17}/></button>
    </div>
    <button className="hb-home" onClick={()=>{feedback('paper');go('guide')}}><BookOpenText size={17} strokeWidth={1.75}/>新手指南</button>
   </div>
  </div>
  <div className="home-footer">
   {fresh&&<button className="one-echo" onClick={()=>go(fresh.page,fresh.id)}><i/>{fresh.title}<ChevronRight size={16}/></button>}
   <div className="entries">{links.map(link=><button key={link.art} className={'entry gate-'+link.art} onClick={link.action}>
    <span className="entry-image" aria-hidden="true"/><span><strong>{link.title}</strong><small>{link.sub}</small></span>
    <ChevronRight size={18} strokeWidth={1.45}/>
   </button>)}</div>
   <div className="garden-foot">
    {guest?<><LockKeyhole size={14}/><span>本机演示</span><Nicknames go={go}/>{service&&<button className="switch" onClick={switchRole}>{names[role]}<ArrowLeftRight size={15}/></button>}
    <button onClick={()=>go('connect')}>{service?'登录自己的园子':publicVisit?'如何一起用':'两台手机怎么用'}<ChevronRight size={15}/></button></>:
    <button onClick={()=>go('connect')}><UsersRound size={15}/>{member.peer?'与'+member.peer+'同行':'邀请另一人入园'}<ChevronRight size={15}/></button>}
   </div>
  </div>
 </main>
}
function App(){
 const [route,show]=useState(parse)
 useEffect(()=>{const redraw=()=>show(parse());window.addEventListener('lingyu:named',redraw);return ()=>window.removeEventListener('lingyu:named',redraw)},[])
 const learning=route.page==='guide'||route.page==='practice'
 const underneath=useRef<ReturnType<typeof parse>>({page:'home',id:undefined})
 const flow=useRef<HTMLDivElement>(null)
 const spot=useRef<{y:number;scroll:number;button:HTMLElement|null}|null>(null)
 const {page,id}=learning?underneath.current:route
 const online=useLive()
 const [local,setRole]=useState<Role>(localRole)
 const [drafts,setStories]=useState<Story[]>(load)
 const [handoff,cover]=useState<Role|null>(()=>{
  try{const r=sessionStorage.getItem('lingyu.handoff');return r==='a'||r==='b'?r:null}catch{return null}
 })
 const [notice,setNotice]=useState('')
 const timeout=useRef(0)
 const role=online.member?.role||local
 const stories=online.member?online.stories:drafts
 const toast=useCallback((msg:string)=>{
  clearTimeout(timeout.current);setNotice(msg)
  timeout.current=window.setTimeout(()=>setNotice(''),2600)
 },[])
 const go=useCallback((target:Page,item?:string)=>{
  const fragment=target+(item?'/'+item:'')
  const last=parse().page
  if((last==='guide'&&target==='guide')||last==='practice'){
   try{
    history.replaceState(null,'','#'+fragment)
    window.dispatchEvent(new Event('hashchange'));return
   }catch{}
  }
  location.hash=fragment
 },[])
 useEffect(()=>{
  const move=()=>{
   const next=parse(),guide=next.page==='guide'||next.page==='practice'
   if(guide){
    closeVoice()
    if(!spot.current)spot.current={y:window.scrollY,scroll:flow.current?.scrollTop||0,button:document.activeElement as HTMLElement|null}
   }else{
    const old=spot.current
    spot.current=null
    if(old&&next.page===underneath.current.page&&next.id===underneath.current.id){
     requestAnimationFrame(()=>{
      old.button?.focus?.({preventScroll:true})
      if(flow.current)flow.current.scrollTop=old.scroll
      window.scrollTo(0,old.y)
     })
    }
   }
   if(!guide&&flow.current)flow.current.scrollTop=0
   show(next);window.scrollTo(0,0);setNotice('')
  }
  const refresh=(event:StorageEvent)=>{if(event.key===storageKey)setStories(load())}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&live().busy===false&&parse().page==='settings')go('home')}
  const audioIssue=()=>toast('配乐暂时没有加载，仍可听操作音。')
  const viewport=()=>{
   const v=window.visualViewport
   const keyboard=!!v&&window.innerHeight-v.height>120
   document.documentElement.classList.toggle('typing',keyboard)
   if(v){document.documentElement.style.setProperty('--vv',v.height+'px');document.documentElement.style.setProperty('--vo',v.offsetTop+'px')}
  }
  viewport()
  window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport)
  window.addEventListener('hashchange',move);window.addEventListener('storage',refresh)
  window.addEventListener('keydown',key);window.addEventListener('lingyu:audio-issue',audioIssue)
  return ()=>{window.removeEventListener('hashchange',move);window.removeEventListener('storage',refresh);window.removeEventListener('keydown',key);window.removeEventListener('lingyu:audio-issue',audioIssue)
   window.visualViewport?.removeEventListener('resize',viewport);window.visualViewport?.removeEventListener('scroll',viewport)}
 },[go,toast])
 useEffect(()=>{document.title='灵语桥 · '+(route.page==='home'?'不用猜，一起翻张牌。':routes.find(n=>n[0]===route.page)?.[1])},[route.page])
 const put=(s:Story)=>{
   if(online.member){putStory(s);return}
   const updated=drafts.some(old=>old.id===s.id)?drafts.map(old=>old.id===s.id?s:old):[s,...drafts]
   setStories(updated)
   try{localStorage.setItem(storageKey,JSON.stringify(updated))}catch{toast('本机空间不足，交流仅保留至刷新前')}
 }
 function switchRole(){
  if(online.member){go('connect');return}
  closeVoice()
  try{sessionStorage.setItem('lingyu.handoff',other(local))}catch{}
  if(history.state?.lyqLeaf)history.replaceState(null,'',location.href)
  forgetMusic();setNotice('');cover(other(local));feedback('paper')
 }
 function accept(){
  if(!handoff)return
  setRole(handoff);cover(null)
  if(page==='flip')show(parse())
  try{sessionStorage.setItem('lingyu.role',handoff);sessionStorage.removeItem('lingyu.handoff')}catch{}
  if(['letters','album','solo','profile'].includes(page))go(page)
  window.scrollTo(0,0)
 }
 const p={role,page,id,go,switchRole,toast,stories,put}
 const shared=['read','daily','visits','letters','album','lights'].includes(page)
 const needJoin=!!(online.member&&!online.member.room&&shared)
 const flip=page==='home'||page==='flip'
 const immersive=flip||page==='scroll'||page==='story'||(page==='read'&&stories.some(s=>s.kind==='read'&&!s.closed&&s.id===id))
 if(!learning)underneath.current=immersive&&!flip?{page:'home',id:undefined}:route
 const Screen=flip?FlipGarden:needJoin||page==='connect'?Connect:page==='classic'?Garden:page==='solo'||page==='profile'?Self:page==='album'||page==='letters'?Memories:page==='visits'?Visits:page==='echoes'?Echoes:page==='settings'?Preferences:page==='scroll'&&!online.member?Experience:page==='story'||page==='scroll'?Journey:Pair
 if(online.busy)return <main className="loading"><img src={media('./mark.svg')} width="58" alt="灵语桥"/>正在入园</main>
 if(handoff&&!online.member)return <Handoff name={names[handoff]} accept={accept}/>
 const extras=!online.member&&online.service&&!immersive&&page!=='classic'&&page!=='connect'
 return <>
  <div hidden={learning} inert={learning} className={'shell '+(page==='home'||page==='classic'?'at-home':'inside')+(immersive?' full-scene':' with-dock')+(flip?' flip-shell':'')}>
   <div className="page-flow" ref={flow}>
   {!immersive&&<><button className="skip-to-main" onClick={()=>{const el=document.querySelector<HTMLElement>('main');if(el){el.tabIndex=-1;el.focus()}}}>跳到正文</button><Header {...p}/></>}
   {extras&&<div className="demo-strip"><LockKeyhole size={13}/> 本机演示 · {names[role]}<button className="switch" onClick={switchRole}>交给{names[other(role)]}<ArrowLeftRight size={15}/></button></div>}
   <Screen key={[online.member?.uid||'demo',role,page,id].join('/')} {...p}/>
   </div>
   {!immersive&&<Dock {...p}/>}
   {!learning&&!immersive&&online.member&&<Arrivals {...p}/>} 
   {notice&&<div role="status" className="toast">{notice}</div>}
   {online.warning&&<button className="sync-status" onClick={clearWarning} role="alert">{online.warning}<X size={17}/></button>}
   {online.offline&&<button className="sync-status" onClick={retry}><RefreshCcw size={16}/>{online.pending?'有改动待同步，请勿刷新':'主机连接中断'} · 重试</button>}
  </div>
  {route.page==='guide'&&<div className="shell inside handbook-shell"><Handbook start={route.id} go={go} back={()=>go(page,id)}/></div>}
  {route.page==='practice'&&<div className="shell full-scene hb-practice"><Experience {...p} page="practice" id={route.id} practice/></div>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)

