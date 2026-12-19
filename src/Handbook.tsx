import {GardenMap} from './GardenMap'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,BookOpenText,Check,CheckCheck,ChevronDown,ChevronRight,Feather,HelpCircle,List,LockKeyhole,RotateCcw,Search,X} from 'lucide-react'
import type {Go,Page} from './shared'
import {publicVisit,useLive} from './connected'
import {chapters,matches,type Chapter} from './fieldguide'
import {media} from './media'
import {feedback} from './sound'

const markKey='lingyu.guide.v1'
function readMarks():string[]{
 try{
  const data=JSON.parse(localStorage.getItem(markKey)||'[]')
  if(Array.isArray(data))return data.filter(n=>typeof n==='string')
 }catch{}
 return []
}
function progress(value:string[]){
 try{localStorage.setItem(markKey,JSON.stringify(value))}catch{}
}
export function markPractice(){
 progress([...new Set([...readMarks(),'practice'])])
}
const searching=(s:string)=>s.trim().length>0
const names:Partial<Record<Page,string>>={solo:'solo',read:'cards',lights:'lights',profile:'profile',visits:'visits',letters:'memory',album:'memory',connect:'together',daily:'daily',settings:'voice',echoes:'visits'}
export const topicFor=(page:Page)=>names[page]
const linkNames=['翻牌','两台手机','语音','撤回','桥灯']
function Illustration({chapter}:{chapter:Chapter}){
 const {art}=chapter
 const cover=art==='lake'?'lake-sm':'guide-'+chapter.key
 return <div className={'hb-art hb-'+art} data-topic={chapter.key} aria-hidden="true">
  <img alt="" decoding="async" src={media('./art/'+cover+'.webp')}/>
 </div>
}
export default function Handbook({go,start,back}:{
 go:Go;start?:string;back:()=>void
}){
 const {service,member}=useLive()
 const topics=chapters({publicVisit,online:!!service,member:!!member,paired:!!member?.room,
  voice:!!service?.voice&&(!service.external||!!member),model:!!service?.model.available&&(!service.external||!!member),external:!!service?.external})
 const [query,search]=useState('')
 const [drawer,expand]=useState(false)
 const [read,keep]=useState(readMarks)
 const field=useRef<HTMLInputElement>(null)
 const article=useRef<HTMLElement>(null)
 const heading=useRef<HTMLHeadingElement>(null)
 const index=Math.max(0,topics.findIndex(c=>c.key===start))
 const chapter=topics[index]
 const first=index===0
 const done=read.includes(chapter.key)
 const finished=topics.filter(c=>read.includes(c.key)).length
 const results=topics.filter(c=>matches(c,query)).sort((a,b)=>
  Number(b.title.includes(query.trim()))-Number(a.title.includes(query.trim())))
 const searchingNow=searching(query)
 const practiced=read.includes('practice')
 const next=topics[(index+1)%topics.length]
 function open(id:string){
  feedback('paper');expand(false);search('')
  if(id!==chapter.key)go('guide',id)
  else{heading.current?.focus({preventScroll:true});window.scrollTo(0,0)}
 }
 function change(value:string){
  search(value)
  if(value)expand(false)
 }
 function mark(){
  const value=done?read.filter(id=>id!==chapter.key):[...read,chapter.key]
  progress(value);keep(value);feedback(done?'paper':'touch')
 }
 function clear(){
  search('');field.current?.focus({preventScroll:true})
 }
 useLayoutEffect(()=>{
  expand(false);search('')
  window.scrollTo(0,0)
  if(article.current)article.current.scrollTop=0
  heading.current?.focus({preventScroll:true})
 },[start])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key!=='Escape'||e.isComposing)return
   e.preventDefault()
   if(searchingNow)clear()
   else if(drawer)expand(false)
   else back()
  }
  window.addEventListener('keydown',key)
  return ()=>window.removeEventListener('keydown',key)
 },[back,searchingNow,drawer])
 const startPractice=()=>{feedback('paper');go('practice',chapter.key==='sharing'?'cards':undefined)}
 const flip=(id:string)=>{feedback('paper');go('flip',id)}
 const startChapter=()=>{
  const [,p,item]=chapter.action
  feedback('paper')
  go(p,item)
 }
 const link=(id:string)=>({
  href:'#guide/'+id,
  onClick:(event:React.MouseEvent<HTMLAnchorElement>)=>{
   if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
   event.preventDefault();open(id)
  }
 })
 const items=topics.map((c,i)=><a key={c.key} {...link(c.key)}
   aria-current={c.key===chapter.key&&!searchingNow?'page':undefined}>
   <span className="hb-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><span>{c.title}</span>
   {read.includes(c.key)?<Check size={17} aria-label="已读"/>:<ChevronRight size={16}/>}
 </a>)
 return <main className="handbook">
  <header className="hb-top">
   <div className="hb-topleft"><button type="button" onClick={back} className="hb-back"><ArrowLeft size={19}/>返回</button></div>
   <h1>新手<wbr/>指南</h1>
   <div className="hb-topright"><button type="button" className="hb-contents" aria-controls="hb-nav" aria-expanded={drawer} onClick={()=>{search('');expand(!drawer)}}><List size={19}/>目录</button>
   <span className="hb-progress" role="status">{practiced&&<><CheckCheck size={16}/>旧版练习已完成</>}<span>已读 {finished} / {topics.length}</span></span></div>
  </header>
  <div className="hb-columns">
   <aside className="hb-sidebar">
    <div className="hb-search" role="search"><Search aria-hidden="true" size={18}/>
     <input ref={field} type="search" value={query} onChange={e=>change(e.currentTarget.value)} placeholder="搜语音、分享、撤回…" maxLength={80} aria-label="搜索新手指南" autoComplete="off"/>
     {query&&<button type="button" onClick={clear} aria-label="清空搜索"><X size={17}/></button>}
    </div>
    <nav className={'hb-nav'+(drawer?' is-shown':'')} id="hb-nav" aria-label="指南目录">
     <div className="hb-toc-title"><BookOpenText size={18}/>目录<small>已读 {finished} / {topics.length}</small></div>
     {items}
    </nav>
   </aside>
   {searchingNow?<section className="hb-results" aria-label="搜索结果">
    <h2 role="status">{results.length?'找到 '+results.length+' 篇指南':'没有找到相符的内容'}</h2>
    {!results.length&&<p>试试短一点的词，或从下面选一个常见问题。</p>}
    {!results.length&&<div className="hb-suggestions">{linkNames.map(label=><button key={label} type="button" onClick={()=>change(label)}>{label}</button>)}</div>}
    {results.map(c=>{
     const answer=[...c.faq,...c.steps].find(pair=>pair.join('').includes(query.trim()))
     return <a className="hb-result" key={c.key} {...link(c.key)}>
      <b>{c.title}<ChevronRight size={17}/></b>
      <span>{answer?.[0]||c.headline}</span>
      <small>{answer?.[1]||c.summary}</small>
     </a>
    })}
    <button type="button" className="hb-plain" onClick={clear}>回到指南</button>
   </section>:<article className="hb-sheet" ref={article} key={chapter.key}>
    <header className={'hb-cover'+(first?' hb-first':'')}>
     <Illustration chapter={chapter}/>
     <div>
      <span className="hb-caption">{first?'三步学会翻牌':chapter.title}</span>
      <h2 tabIndex={-1} ref={heading}>{chapter.headline}</h2>
      <p>{chapter.summary}</p>
      {first&&<button type="button" className="btn primary" onClick={startChapter}><Feather size={18}/>{chapter.action[0]}</button>}
     </div>
    </header>
    <div className="hb-body">
     <ol className="hb-steps">
      {chapter.steps.map(([title,text],i)=><li key={title}>
       <strong><span className="hb-step-mark" aria-hidden="true">{['一','二','三','四'][i]}</span>{title}</strong>
       <span className="hb-word">{text}</span>
      </li>)}
     </ol>
     <div className="hb-aside"><LockKeyhole size={16}/><p>{chapter.aside}</p></div>
     {first&&<div className="hb-suggestions" role="group" aria-label="接下来想做什么">
      <button type="button" onClick={()=>flip('friday')}>试读周五改约</button>
      <button type="button" onClick={()=>flip('start')}>聊件真事</button>
      <button type="button" onClick={()=>flip('rounds')}>我的牌局</button>
     </div>}
     <section className="hb-faq" aria-label="常见问题">
      <h3><HelpCircle size={19}/>常见问题</h3>
      {chapter.faq.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={17}/></summary><p>{a}</p></details>)}
      {first&&<details><summary>旧园子还有哪些去处？<ChevronDown size={17}/></summary>
       <GardenMap go={go} member={!!member}/>
      </details>}
     </section>
     <footer className="hb-actions">
      {!first&&<button className="btn primary" onClick={startChapter}>{chapter.action[0]}</button>}
      {chapter.key==='cards'&&<button type="button" className="hb-plain" onClick={()=>flip('friday')}>试读周五改约</button>}
      {chapter.key==='daily'&&<button type="button" className="hb-plain" onClick={()=>flip('try')}>翻牌示例</button>}
      {(first||chapter.key==='sharing')&&<button type="button" className="hb-plain hb-legacy" onClick={startPractice}>
       <RotateCcw size={16}/>{practiced?'再做旧版练习':'旧版练习'}
      </button>}
      <button className="hb-plain" aria-pressed={done} onClick={mark}><Check size={17}/>{done?'已读完':'标记读完'}</button>
      <button className="hb-plain hb-next" onClick={()=>open(next.key)}>{index===topics.length-1?'回到导读':'下一篇 · '+next.title}<ChevronRight size={16}/></button>
     </footer>
    </div>
   </article>}
  </div>
 </main>
}

