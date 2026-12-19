import {Nicknames} from './GardenMap'
import {MusicShelf} from './MusicShelf'
import {media} from './media'
import {useCallback,useEffect,useLayoutEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Music2,VolumeX,ArrowLeftRight,ChevronRight,X,LockKeyhole,Bell,Settings2,UsersRound,RefreshCcw,BookOpenText} from 'lucide-react'
import {type Page,type Role,type Props,type Story,other,names} from './shared'
import {enabled,feedback,forgetMusic,music,level,volume} from './sound'
import {live,useLive,putStory,retry,clearWarning,publicVisit,enterGarden,gather} from './connected'
import './style.css'
import Pair,{seedStories} from './Pair'
import Memories from './Memories'
import Experience from './Experience'
import Journey from './Journey'
import Duo from './Duo'
import PublicDuo from './PublicDuo'
import Handoff from './Handoff'
import Connect from './Connect'
import Visits from './Visits.tsx'
import Echoes,{useEchoes} from './Echoes'
import {Arrivals,wantsArrivals,rememberArrivals} from './Arrivals'
import {Panel} from './ui'
import './garden.css'
import './finish.css'
import './handbook.css'
import Handbook,{topicFor} from './Handbook'
import {closeVoice} from './Voice'

// Show an already bundled offline journal immediately, without the minimum
// Suspense fallback delay. Only the component is cached, never its user's data.
let journal:React.ComponentType<Props>|undefined
function Self(props:Props){
 const [Page,show]=useState(()=>journal)
 const [failed,fail]=useState(false)
 useLayoutEffect(()=>{
  if(Page)return
  let open=true
  import('./Self').then(module=>{
   journal=module.default
   if(open)show(()=>module.default)
  },()=>{if(open)fail(true)})
  return ()=>{open=false}
 },[Page])
 if(Page)return <Page {...props}/>
 if(failed)return <main className="loading">手记页面暂时没有加载成功。<button className="btn" onClick={()=>location.reload()}>重新加载</button></main>
 return <main className="loading">正在翻开手记…</main>
}

const routes:[Page,string][]=[
 ['home','园子'],['single','单人灵语'],['duo','双人灵语'],['read','共读邀请'],['visits','游园'],['lights','桥灯'],
 ['profile','自卷'],['letters','传笺'],['album','拾景'],['connect','两人同游'],['echoes','收件箱'],
 ['settings','声音与动效'],['story','四幕长卷'],['solo','观心'],['daily','桥边抽题'],['scroll','桃花共读'],
 ['guide','新手指南'],['practice','新手练习']
]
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
 useEffect(()=>{const listen=()=>{hear(enabled());set(volume())};window.addEventListener('lingyu:music',listen);return ()=>window.removeEventListener('lingyu:music',listen)},[])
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
  <div className="mix-row"><div><strong>园中提醒</strong><small>关闭弹出提醒后，仍可点铃铛查看收件箱。</small></div>
    <button className="btn small" role="switch" aria-label="园中提醒" aria-checked={arrivals} onClick={()=>{notify(!arrivals);rememberArrivals(!arrivals)}}>{arrivals?'已开启':'已关闭'}</button></div>
  <div className="mix-row"><div><strong>{member?'我的账号':'本机体验'}</strong><small>{member?member.name+' · '+(member.peer?'与'+member.peer+'同行':'尚未结伴'):'不同角色共用浏览器，交接时隐藏内容。'}</small></div>
   <button className="btn small" onClick={()=>go('connect')}>{member?'管理账号':'两人同游'}</button></div>
  {!member&&<Nicknames edit go={go}/>}
  <p className="muted">{host?.model.available?'观心由园子主机上的 Qwen3-4B 辅助。':'观心可使用示例或自己写。'}{host?.voice?'录音由园子主机上的 SenseVoice 转写。':publicVisit?'浏览器听写可能联网，也可以用输入法听写。':'设备支持时可用本机听写，也可以用输入法听写。'}</p>
 </Panel>
}

function Header(p:Props){
 const {role,go,switchRole,toast}=p
 const [playing,tune]=useState(enabled)
 const {member,pending,garden}=useLive()
 const {unread}=useEchoes(p)
 const inboxLabel=unread.length?'收件箱，'+unread.length+' 条未读消息':'收件箱'
 useEffect(()=>{
  const event=()=>tune(enabled())
  window.addEventListener('lingyu:music',event)
  return ()=>window.removeEventListener('lingyu:music',event)
 },[])
 function listen(){try{music(!playing);tune(enabled())}catch{toast('当前设备无法播放园中乐声')}}
 return <header className="mast">
  <button className="brand" onClick={()=>go('home')}><img alt="" src={media('./mark.svg')} width="44" height="44"/>灵语桥</button>
  <div className="tools">
   <button className="song" onClick={listen} aria-label={playing?'关闭乐声':'开启乐声'} title={playing?'关闭乐声':'开启乐声'} aria-pressed={playing}>
    {playing?<Music2 size={20}/>:<VolumeX size={20}/>}
   </button>
   <button className="bell" onClick={()=>go('echoes')} title={inboxLabel} aria-label={inboxLabel}><Bell size={19}/>{unread.length>0&&<i className="dot"/>}</button>
   <button className="tuning" aria-label="声音与动效" onClick={()=>go('settings')}><Settings2 size={19}/></button>
   {member?<button className="account" onClick={()=>go(garden?'duo':'connect')} aria-label={(pending?'同步中':member.name)+(garden?'，返回双人灵语':'，管理账号')}>
    <img src={media('./art/'+role+'.webp')} alt=""/><span>{pending?'同步中':member.name}</span>
   </button>:
    <button className="switch" onClick={switchRole} aria-label={names[role]+'，本机演示，交给'+names[other(role)]}>
     <img alt="" src={media('./art/'+role+'.webp')}/><span>{names[role]}</span><ArrowLeftRight size={15}/>
    </button>}
  </div>
 </header>
}
function Single({go}:Props){
 return <Panel title="单人灵语" className="single">
  <div className="single-options">
   {([['solo','观心','把眼前的事理一理'],['profile','自卷','翻看自己的手记']] as const).map(([page,title,sub])=>
    <button key={page} onClick={()=>go(page)}>
     <img src={media('./art/guide-'+page+'.webp')} alt=""/>
     <span><strong>{title}</strong><small>{sub}</small></span><ChevronRight size={18}/>
    </button>)}
  </div>
 </Panel>
}
function Garden({go}:Props){
 const {member,service}=useLive()
 const links=[
  {art:'daily',title:'单人灵语',sub:'写给自己',page:'single'},
  {art:'chao',title:'双人灵语',sub:'桃花共读',page:'duo'}
 ] as const
 const guest=!member
 return <main className="garden">
  <div className="hero">
   <div className="hero-art" aria-hidden="true">
    <i className="halo"/><i className="sun-path"/><i className="float-line"/>
    {[0,1,2,3,4,5,6].map(i=><i className={'petal petal-'+i} key={i}/>)}
   </div>
   <div className="intro">
    <h1><span>先读懂自己，</span><span>再读懂<em>彼此。</em></span></h1>
    <p>一座两个人之间不用猜的桥</p>
    <button className="hb-home" onClick={()=>{feedback('paper');go('guide')}}><BookOpenText size={17} strokeWidth={1.75}/>新手指南</button>
   </div>
  </div>
  <div className="home-footer">
   <div className="entries">{links.map(link=><button key={link.art} className={'entry gate-'+link.art} onClick={()=>{feedback('paper');go(link.page)}}>
    <span className="entry-image" aria-hidden="true"/><span><strong>{link.title}</strong><small>{link.sub}</small></span>
    <ChevronRight size={18} strokeWidth={1.45}/>
   </button>)}</div>
   <div className="garden-foot">
    {guest?<><LockKeyhole size={14}/><span>本机演示</span><Nicknames go={go}/>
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
 const [handoff,cover]=useState<Role|null>(null)
 const [notice,setNotice]=useState('')
 const timeout=useRef(0)
 const role=online.member?.role||local
 const stories=online.member?online.stories:drafts
 const toast=useCallback((msg:string)=>{
  clearTimeout(timeout.current);setNotice(msg)
  timeout.current=window.setTimeout(()=>setNotice(''),2600)
 },[])
 const go=useCallback((target:Page,item?:string)=>{
  if(target==='visits'&&item&&['game','game~new','hearth'].includes(item))gather('visits',item)
  if(target==='daily'&&(!item||item==='new'))gather('daily','new')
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
 // A guide link can synchronously dispatch hashchange on the very first click.
 useLayoutEffect(()=>{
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
   enterGarden(next.page)
   show(next);window.scrollTo(0,0);setNotice('')
  }
  const refresh=(event:StorageEvent)=>{if(event.key===storageKey)setStories(load())}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&live().busy===false&&parse().page==='settings')go('home')}
  const audioIssue=()=>toast('乐声未能开启，请点喇叭重试或在设置里换一首。')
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
 useEffect(()=>{document.title='灵语桥 · '+(route.page==='home'?'先读懂自己，再读懂彼此':route.page==='duo'?'双人灵语':routes.find(n=>n[0]===route.page)?.[1])},[route.page])
 const followed=useRef('')
 const focus=online.garden?.focus
 useEffect(()=>{
  if(!focus||focus.from===role||focus.stamp===followed.current||learning||online.busy||online.pending)return
  // A completed pair follows the new roll, never an earlier invitation.
  const atGate=page==='visits'&&(!id||id==='reward')&&online.garden?.reading?.phase!=='done'
  const previous=online.visits.find(v=>v.id===id)
  const nextGame=page==='visits'&&previous?.kind==='game'&&previous.response&&focus.page==='visits'&&focus.id==='game~new'
  const nextDaily=page==='daily'&&focus.page==='daily'&&focus.id==='new'&&stories.some(s=>s.id===id&&s.revealed)
  const dailyQuestion=page==='daily'&&(!id||id==='new')&&focus.page==='daily'&&focus.id!=='new'
  if(!atGate&&!nextGame&&!nextDaily&&!dailyQuestion){
   if(page===focus.page&&id===focus.id||page==='visits'&&['game','game~new','hearth'].includes(id||''))followed.current=focus.stamp
   return
  }
  followed.current=focus.stamp
  // Follow a peer once, without sending the same invitation back.
  location.hash=focus.page+'/'+focus.id
 },[focus?.stamp,role,page,id,learning,online.busy,online.pending])
 const put=(s:Story)=>{
   if(online.member){putStory(s);return}
   const updated=drafts.some(old=>old.id===s.id)?drafts.map(old=>old.id===s.id?s:old):[s,...drafts]
   setStories(updated)
   try{localStorage.setItem(storageKey,JSON.stringify(updated))}catch{toast('本机空间不足，交流仅保留至刷新前')}
 }
 function switchRole(){
  if(online.member){go('connect');return}
  if(history.state?.lyqLeaf)history.replaceState(null,'',location.href)
  forgetMusic();setNotice('');cover(other(local));feedback('paper')
 }
 function accept(){
  if(!handoff)return
  setRole(handoff);cover(null)
  try{sessionStorage.setItem('lingyu.role',handoff)}catch{}
  if(['letters','album','solo','profile'].includes(page))go(page)
  window.scrollTo(0,0)
 }
 const p={role,page,id,go,switchRole,toast,stories,put}
 const shared=['read','daily','visits','letters','album','lights'].includes(page)
 const needJoin=!!(online.member&&!online.member.room&&shared)
 const pairedDuo=page==='duo'&&(publicVisit||!!online.member?.room)
 const immersive=pairedDuo||page==='scroll'||page==='story'||(page==='read'&&stories.some(s=>s.kind==='read'&&!s.closed&&s.id===id))
 if(!learning)underneath.current=immersive?{page:'home',id:undefined}:route
 const screens:Partial<Record<Page,React.ComponentType<Props>>>={
  home:Garden,single:Single,duo:publicVisit?PublicDuo:pairedDuo?Duo:Connect,connect:Connect,
  solo:Self,profile:Self,album:Memories,letters:Memories,visits:Visits,
  echoes:Echoes,settings:Preferences,scroll:online.member?Journey:Experience,story:Journey
 }
 const Screen=needJoin?Connect:screens[page]??Pair
 if(online.busy)return <main className="loading"><img src={media('./mark.svg')} width="58" alt="灵语桥"/>正在入园</main>
 if(handoff)return <Handoff name={names[handoff]} accept={accept}/>
 return <>
  <div hidden={learning} inert={learning} className={'shell '+(page==='home'?'at-home':immersive?'inside full-scene':'inside')}>
   <div className="page-flow" ref={flow}>
   {!immersive&&<><button className="skip-to-main" onClick={()=>{const el=document.querySelector<HTMLElement>('main');if(el){el.tabIndex=-1;el.focus()}}}>跳到正文</button><Header {...p}/></>}
   <Screen key={[online.member?.uid||'demo',role,page,id].join('/')} {...p}/>
   {!immersive&&page!=='home'&&<button className="page-guide" onClick={()=>go('guide',topicFor(page))}><BookOpenText size={17}/>新手指南</button>}
   </div>
   {!learning&&!immersive&&page!=='echoes'&&online.member&&<Arrivals {...p}/>}
   {notice&&<div role="status" className="toast">{notice}</div>}
   {online.warning&&<button className="sync-status" onClick={clearWarning} role="alert">{online.warning}<X size={17}/></button>}
   {online.offline&&<button className="sync-status" onClick={retry}><RefreshCcw size={16}/>{online.pending?'有改动待同步，请勿刷新':'主机连接中断'} · 重试</button>}
  </div>
  {route.page==='guide'&&<div className="shell inside handbook-shell"><Handbook start={route.id} go={go} back={()=>go(page,id)}/></div>}
  {route.page==='practice'&&<div className="shell full-scene hb-practice"><Experience {...p} page="practice" id={route.id} practice/></div>}
 </>
}
enterGarden(parse().page)
createRoot(document.getElementById('root')!).render(<App/>)

