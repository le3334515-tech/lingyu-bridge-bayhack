import {scrollPage} from './landscape'
import {GardenMap} from './GardenMap'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,BookOpenText,Check,CheckCheck,ChevronDown,ChevronRight,Feather,HelpCircle,Info,List,RotateCcw,Search,X} from 'lucide-react'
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
const names:Partial<Record<Page,string>>={single:'solo',duo:'cards',solo:'solo',read:'sharing',lights:'lights',profile:'profile',visits:'visits',letters:'memory',album:'memory',connect:'together',daily:'daily',settings:'voice',echoes:'echoes'}
export const topicFor=(page:Page)=>names[page]
const linkNames=['扫码','改名','观心','撤回','游园']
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
 const pendingFaq=useRef<{id:string;question:string}|null>(null)
 const index=Math.max(0,topics.findIndex(c=>c.key===start))
 const chapter=topics[index]
 const first=index===0
 const done=read.includes(chapter.key)
 const finished=topics.filter(c=>read.includes(c.key)).length
 const needle=query.trim()
 const rank=(c:Chapter)=>c.title.includes(needle)?3:
  c.steps.some(([t,v])=>(t+v).includes(needle))?2:c.faq.some(([q])=>q.includes(needle))?1:0
 const results=topics.filter(c=>matches(c,query)).sort((a,b)=>rank(b)-rank(a))
 const searchingNow=searching(query)
 const practiced=read.includes('practice')
 const next=topics[(index+1)%topics.length]
 function open(id:string){
  feedback('paper');expand(false);search('')
  if(id!==chapter.key)go('guide',id)
  else{heading.current?.focus({preventScroll:true});scrollPage()}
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
  scrollPage()
  if(article.current)article.current.scrollTop=0
  heading.current?.focus({preventScroll:true})
 },[start])
 useLayoutEffect(()=>{
  const target=pendingFaq.current
  if(searchingNow||target?.id!==chapter.key)return
  pendingFaq.current=null
  const item=Array.from(article.current?.querySelectorAll('details')??[]).find(el=>el.dataset.question===target.question)
  if(!item)return
  item.open=true
  item.querySelector('summary')?.focus({preventScroll:true})
  item.scrollIntoView?.({block:'nearest'})
 },[chapter.key,searchingNow])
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
 const startPractice=()=>{feedback('paper');go('practice')}
 const startChapter=()=>{
  const [,p,item]=chapter.action
  feedback('paper')
  go(p,item)
 }
 const link=(id:string,question?:string)=>({
  href:'#guide/'+id,
  onClick:(event:React.MouseEvent<HTMLAnchorElement>)=>{
   if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
   event.preventDefault()
   pendingFaq.current=question?{id,question}:null
   open(id)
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
   <span className="hb-progress" role="status">{practiced&&<><CheckCheck size={16}/>练习已完成</>}<span>已读 {finished} / {topics.length}</span></span></div>
  </header>
  <div className="hb-columns">
   <aside className="hb-sidebar">
    <div className="hb-search" role="search"><Search aria-hidden="true" size={18}/>
     <input ref={field} type="search" value={query} onChange={e=>change(e.currentTarget.value)} placeholder="搜扫码、改名、游园…" maxLength={80} aria-label="搜索新手指南" autoComplete="off"/>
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
     const step=c.steps.find(pair=>pair.join('').includes(needle))
     const faq=step?undefined:c.faq.find(pair=>pair.join('').includes(needle))
     const answer=step??faq
     return <a className="hb-result" key={c.key} {...link(c.key,faq?.[0])}>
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
      {!first&&<span className="hb-caption">{chapter.title}</span>}
      <h2 tabIndex={-1} ref={heading}>{chapter.headline}</h2>
      <p>{chapter.summary}</p>
      {first&&<div className="hb-shortcuts">
       <button type="button" className="btn primary" onClick={startPractice}>
        {practiced?<RotateCcw size={17}/>:<Feather size={18}/>}{practiced?'再练习一遍':'同机练习'}
       </button>
       <a {...link('together')}>两台手机怎么连<ChevronRight size={15}/></a>
      </div>}
     </div>
    </header>
    <div className="hb-body">
     {first&&<>
      <GardenMap go={go} duoHint={chapter.duoHint??chapter.summary}/>
      <div className="hb-intro-row">
       <h3 className="orchard-origin"><BookOpenText size={18}/>桃花共读</h3>
       <a {...link('cards')}>看改约示例<ChevronRight size={15}/></a>
      </div>
     </>}
     <ol className="hb-steps">
      {chapter.steps.map(([title,text,example],i)=><li key={title}>
       <strong><span className="hb-step-mark" aria-hidden="true">{['一','二','三','四'][i]}</span>{title}</strong>
       <span className="hb-word">{text}</span>
       {example&&<span className="hb-example">{example}</span>}
      </li>)}
     </ol>
     <div className="hb-aside">{first||chapter.key==='cards'?<CheckCheck size={17}/>:<Info size={16}/>}<p>{chapter.aside}</p></div>
     <section className="hb-faq" aria-label="常见问题">
      <h3><HelpCircle size={19}/>常见问题</h3>
      {chapter.faq.map(([q,a])=><details key={q} data-question={q}><summary>{q}<ChevronDown size={17}/></summary><p>{a}</p></details>)}
     </section>
     <footer className="hb-actions">
      {!first&&<button className="btn primary" onClick={startChapter}>{chapter.action[0]}</button>}
      <button className="hb-plain" aria-pressed={done} onClick={mark}><Check size={17}/>{done?'已读完':'标记读完'}</button>
      <button className="hb-plain hb-next" onClick={()=>open(next.key)}>{index===topics.length-1?'回到导读':'下一篇 · '+next.title}<ChevronRight size={16}/></button>
     </footer>
    </div>
   </article>}
  </div>
 </main>
}

