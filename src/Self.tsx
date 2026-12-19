import {scrollPage} from './landscape'
import {copyText} from './Connect'
import {live,putBook,useLive} from './connected'
import {useGuide,Think,Discover,Polisher,portraitRequest,type Reading} from './Guide'
import Voice from './Voice'
import {Excerpt,clauses} from './Excerpt'
import {ChoiceDeck} from './ChoiceDeck'
import {Perspective} from './SelfPerspective'
import {HistoryPortrait} from './HistoryPortrait'
import {useBookExcerpts,SharedLines,ShareLine} from './BookExcerpts'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, ChevronRight, Copy, Eye, Feather, History, LockKeyhole, Mail, PencilLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { names, other, startRead, uid, type Props, type Role } from './shared'
import { Panel } from './ui'
import { blank, compose, example, observed, patterns, revise, rounds, seedBook, historyFor, observationPrompt,eraseObservation, statuses, suggest, versions, type Book, type Entry, type Pattern, type Review } from './self-book'
import './self.css'

type View = 'write' | 'reflect' | 'result' | 'share' | 'preview' | 'profile' | 'pages' | 'detail' | 'review' | 'fragment'
const titles: Record<View, string> = {
  write: '观心', reflect: '换个角度', result: '我的开场白', share: '选择分享内容',
  preview: '邀请预览', profile: '自卷', pages: '私人手记', detail: '手记一页', review: '重新审视',fragment:'分享这一段'
}
const keyFor = (role: Role) => 'lingyu.self.v1.' + role
const date = (t?: number) => t ? new Date(t).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : '尚未确认'
const nonempty = (v: string) => v.trim().length > 0
const prepend = (page: Entry, pages: Entry[]) => [page, ...pages.filter(p => page.id !== p.id)]

function load(role: Role): Book {
  if(live().member)return live().book!
  try {
    const data = localStorage.getItem(keyFor(role))
    if (data) return JSON.parse(data)
    const seed = seedBook(role)
    localStorage.setItem(keyFor(role), JSON.stringify(seed))
    return seed
  } catch {
    return seedBook(role)
  }
}

function Line({ label, value, onChange, placeholder, optional, rows = 2, limit = 260 }: {
  label: string, value: string, onChange: (v: string) => void,
  placeholder?: string, optional?: boolean, rows?: number, limit?: number
}) {
  return <div className="voice-field"><label className="sy-line">
    <span>{label}{optional && <small>选填</small>}</span>
    <textarea className="field" value={value} onChange={e => onChange(e.target.value)}
      placeholder={placeholder} maxLength={limit} rows={rows} />
  </label><Voice text={value} write={onChange} max={limit} label={label}/></div>
}

function Notes({ title, children }: { title: string, children: ReactNode }) {
  return <div className="sy-notes"><small>{title}</small><p>{children}</p></div>
}

function Reflection({ entry, book, finish, save }: {
  entry: Entry, book: Book, finish: (e: Entry) => void, save: (e: Entry) => void
}) {
  const [step, setStep] = useState(entry.view.trim()||observed(entry)?0:-1)
  const [answer, setAnswer] = useState(entry.answers[0])
  const [choice, choose] = useState('')
  const [custom,write] = useState(entry.answers[0])
  const [ai,markAI] = useState(false)
  const guide=useGuide<Reading>()
  const { question, options } = guide.result||suggest(entry, step)
  const prior = step===2?historyFor(book,entry):undefined
  const changeStep=(newStep:number,next:Entry)=>{
    guide.cancel()
    setStep(newStep)
    setAnswer(next.answers[newStep]||'')
    write(next.answers[newStep]||'')
    choose('');markAI(false)
  }
  useLayoutEffect(()=>{
    const flow=document.querySelector<HTMLElement>('.inside>.page-flow')
    if(flow)flow.scrollTop=0
    scrollPage()
  },[step])
  if(step<0)return <div className="sy-stack">
   <Notes title="你写下的事">{entry.fact}</Notes>
   <Line label="当时，你是怎么理解这件事的？" optional value={entry.view} onChange={view=>save({...entry,view})}
    rows={3} placeholder="我当时以为……"/>
   <small>事情和自己的理解，可以先分开写。</small>
   <div className="actions sy-foot">
    <button className="btn primary" onClick={()=>changeStep(0,entry)}>{entry.view.trim()?'继续想想':'跳过'}</button>
    <button className="btn ghost" onClick={()=>finish(entry)}>先到这里</button>
   </div>
  </div>
  const optionName=(text:string)=>{
    if(text.includes('体谅'))return '想体谅对方'
    if(text.includes('显得太期待'))return '怕自己太期待'
    if(text.includes('确定新时间'))return '想早点定下'
    if(text.includes('失落'))return '还是想见面'
    return text.replace(/^我/,'').replace(/[，。！？].*/,'').slice(0,8)||'读一读'
  }
  const cards=[...options.map((text,i)=>({id:'option'+i,title:optionName(text),text,art:i?'moon':'tea'})),
   {id:'custom',title:'自己写',text:'都不像，我自己写一句。',art:'letter'}]
  const commit = (advance: boolean, skip = false) => {
    const origins=entry.origins?.slice()||['','','','']
    if(!skip&&(!origins[step]||answer.trim()!==entry.answers[step]))origins[step]=ai?'联网建议 · 本人确认':options.includes(answer.trim())?(guide.result?'本机建议 · 本人确认':'示例 · 本人确认'):'本人填写'
    guide.cancel()
    const next = { ...entry, origins, answers: entry.answers.map((a, i) => i === step && !skip ? answer.trim() : a) }
    if (!advance || step === rounds.length - 1) return finish(next)
    if (!skip) save(next)
    changeStep(step+1,next)
  }
  return <div className="sy-stack">
    <div className="sy-row">
      <span className="sy-accent">{rounds[step]}</span>
      <span className="sy-dots" aria-label={'第' + (step + 1) + '个问题'}>
        {rounds.map((r, i) => <i key={r} className={i === step ? 'is-current' : ''} />)}
      </span>
    </div>
    <Notes title="发生的事">{entry.fact}</Notes>
    {entry.view&&<Notes title="我当时的理解">{entry.view}</Notes>}
    {guide.ready&&<div className="reflect-guide">
     <Think guide={guide} name="让本地 AI 读一读" run={()=>{choose('');markAI(false);setAnswer(custom);return guide.ask({kind:'reflect',step,fact:entry.fact,view:entry.view,ask:entry.ask,context:entry.context,answers:entry.answers.slice(0,step),prior:step===2&&prior?prior.text:undefined})}}/>
     <small>{guide.result?'摘自原话「'+guide.result.anchor+'」'+(guide.result.templateQuestion?' · 追问为预设':''):'使用本页内容'+(step===2&&prior?'和下方已确认的画像':'')+'，由园子主机处理。'}</small>
    </div>}
    <h3 aria-level={2} className="sy-question" key={step}>{question}</h3>
    {prior && step === 2 && <Notes title="来自你确认过的自卷">{prior.text}</Notes>}
    {options.length > 0 ? <>
      <small className="sy-tip">可能的读法 · {guide.result?'AI 建议':'本地示例'}，确认后才会记下</small>
      <div className="sy-options"><ChoiceDeck options={cards} label={rounds[step]} value={choice} onSelect={id=>{
        choose(id);markAI(false);setAnswer(id==='custom'?custom:cards.find(c=>c.id===id)?.text||'')
      }}/></div>
    </> : <small className="sy-tip">愿意的话，只写你想起的片段。想不到也可以跳过。</small>}
    <Line label="用自己的话改写" value={answer} onChange={v=>{setAnswer(v);write(v);choose('custom')}} placeholder="我当时……" />
    <div className="actions sy-foot">
      {step < rounds.length - 1 && <button className="btn primary" disabled={!nonempty(answer)} onClick={() => commit(true)}>确认我的选择</button>}
      <button className={'btn'+(step===3?' primary':'')} disabled={!nonempty(answer)} onClick={() => commit(false)}>确认并看开场白</button>
      <button className="btn ghost" onClick={() => commit(true,true)}>跳过</button>
      <button className="btn ghost" onClick={()=>commit(false,true)}>先到这里</button>
      <button className="sy-link" onClick={()=>changeStep(step-1,entry)}>{step?'回看上一问':'再看看我的理解'}</button>
      {entry.answers[step] && <button className="sy-link" onClick={() => {
        save({ ...entry, answers: entry.answers.map((a, i) => i === step ? '' : a) })
        setAnswer('')
        write('');choose('');markAI(false)
      }}>移除这条回答</button>}
    </div>
    {step!==2&&<Perspective key={step} entry={entry} pages={book.pages} step={step} useDraft={text=>{
      setAnswer(text);write(text);choose('custom');markAI(true)
      document.querySelector<HTMLTextAreaElement>('.sy-line textarea')?.focus()
    }}/>}
  </div>
}

function Portrait({ pattern, inspect, review,share }: {
  pattern: Pattern, inspect: (e: Entry) => void, review?: () => void,share?:()=>void
}) {
  const { support, exceptions, status } = pattern
  return <article className="sy-portrait" data-observation={pattern.key} tabIndex={-1}>
    <div className="sy-row">
      <strong>{pattern.title}</strong><small className="sy-state">{support[0].demo && '示例 · '}{pattern.lens?'联网建议 · '+pattern.lens+' · ':pattern.byAI?'本机 AI 归纳 · ':''}{review?statuses[status]:'只读'}</small>
    </div>
    <p>{pattern.text}</p>
    {status==='pending'&&<small className="sy-tip">{observationPrompt(pattern)}</small>}
    {status === 'review' && <small className="sy-tip">依据有变化，请对照现在的记录重新确认。</small>}
    {status !== 'rejected' && <>
      {[...support, ...exceptions].map((s, i) => <button className="sy-index" key={s.id} onClick={() => inspect(s)}>
        <span className={i < support.length ? '' : 'sy-different'}>{i < support.length ? '原记录' : '也有不一样的时候'}</span>
        <span>{s.fact}<small>{s.context}　{s.answers.find(Boolean)}</small></span><ChevronRight size={16} />
      </button>)}
      {!exceptions.length && <small className="sy-tip">还没记录过不同的选择。</small>}
    </>}
    {review && <div className="sy-row">
      <small>上次确认 · {date(pattern.confirmed)}</small>
      {status==='accepted'&&share&&<button className="sy-link" onClick={share}>分享这一段</button>}
      <button className="btn small" onClick={review}><PencilLine size={15}/>{status === 'pending' ? '修改或确认' : '重新审视'}</button>
    </div>}
  </article>
}

// A preview for books without example entries. Never insert it into the user's book.
function SamplePreview({ inspect }: { inspect: (e: Entry) => void }) {
  const [sample] = useState(() => patterns(seedBook('a'))[0])
  return <Portrait pattern={sample} inspect={inspect} />
}

function ReviewEditor({ pattern, onSave,onDelete }: { pattern: Pattern, onSave: (r: Review) => void,onDelete:()=>void }) {
  const [text, setText] = useState(pattern.text)
  const [deleting,remove]=useState(false)
  const guide=useGuide<{text:string}>()
  const [byAI,mark]=useState(pattern.byAI)
  const [lens,setLens]=useState(pattern.lens)
  function change(rejected: boolean) {
    onSave({ byAI,fromJournal:pattern.fromJournal||!!pattern.lens,lens:rejected?pattern.lens:lens,chosen:pattern.chosen,text: rejected ? pattern.text : text.trim(), sources: pattern.sources,
      status: rejected ? 'rejected' : 'accepted', confirmed: rejected ? pattern.confirmed : Date.now() })
  }
  return <div className="sy-stack">
    {pattern.support.slice(0,4).map(e=><Notes key={e.id} title={'相似 · '+(e.context||'当时')}>{e.fact}　{e.answers.find(Boolean)}</Notes>)}
    {pattern.exceptions.slice(0,2).map(e=><Notes key={e.id} title={'也有不一样的时候 · '+(e.context||'当时')}>{e.fact}　{e.answers.find(Boolean)}</Notes>)}
    {!pattern.support[0].demo&&<Think name="让本地 AI 重新归纳上面的记录" guide={guide} run={()=>guide.ask(portraitRequest(pattern))}/>}
    {guide.result&&<div className="suggestion"><small>AI 归纳 · 还没记入画像</small><p>{guide.result.text}</p>
      <button className="btn small" onClick={()=>{setText(guide.result!.text);mark(true);setLens(undefined);guide.cancel()}}>用这句继续改</button></div>}
    <Line label="我认可的说法" rows={4} value={text} onChange={setText} />
    <small className="sy-tip">留意当时的场合和关系。只留下自己认可的说法。</small>
    <div className="actions sy-foot">
      <button className="btn primary" disabled={!nonempty(text)} onClick={() => change(false)}>确认记入自卷</button>
      <button className="btn ghost" onClick={() => change(true)}>这不像我</button>
      {deleting?<><button className="sy-link" onClick={onDelete}>确认删除观察，保留原手记</button>
       <button className="sy-link" onClick={()=>remove(false)}>取消</button></>:
       <button className="sy-link" onClick={()=>remove(true)}>删除观察</button>}
    </div>
  </div>
}

export default function Self({ role, page, id, go, toast, put, stories }: Props) {
  const online=useLive()
  const shared=useBookExcerpts(role)
  const [savedBook,setBook]=useState<Book>(()=>load(role))
  const book=online.book||savedBook
  const [entry, setEntry] = useState<Entry>(() => id === 'example' ? example() : book.drafts.find(e=>e.id===id)||book.pages.find(e=>e.id===id)||blank())
  const [view, setView] = useState<View>(page === 'profile' ? 'profile' : 'write')
  const [origin, setOrigin] = useState<View>('pages')
  const [sampleView, setSampleView] = useState<'closed'|'open'|'return'>('closed')
  const [review, setReview] = useState<Pattern>()
  const [pieceSource,setPieceSource]=useState<{from:View;lines:{label:string;text:string}[]}>({from:'detail',lines:[]})
  const [deleting, setDeleting] = useState(false)
  const [snapshot, setSnapshot] = useState('')
  const [selection, setSelection] = useState<string[]>([])
  const [agreed, setAgreed] = useState(false)
  const [edits, reviseShare] = useState<Record<string,string>>({})
  const [copyFailed, setCopyFailed] = useState(false)
  const [volatile, setVolatile] = useState(false)
  const [extras, setExtras] = useState(false)
  const [more,setMore]=useState(false)
  const privatePage = book.pages.find(e => e.id === entry.id)
  const previewOnly = entry.demo && !privatePage && origin === 'profile'
  const draft = book.drafts.find(e => e.id === entry.id)
  const canWrite = nonempty(entry.fact)
  const partner = names[other(role)]
  const invitation = entry.invite && stories.find(s => s.id === entry.invite)
  const candidates = patterns(book)
  const ownPages=book.pages.filter(p=>!p.demo)
  const ownPatterns=candidates.filter(p=>!p.support[0].demo)
  const samples=candidates.filter(p=>p.support[0].demo)
  const choices = [
    { label: '开场白', text: entry.opener },
    { label: '我的理解', text: entry.view },
    { label: '想问的事', text: entry.ask },
    ...rounds.map((label, i) => ({ label, text: entry.answers[i] })),
  ].filter(piece => nonempty(piece.text))
  const selected = choices.filter(p => selection.includes(p.label)).map(p=>({...p,text:edits[p.label]??p.text}))
  const canInvite=nonempty(snapshot)&&selected.length>0&&selected.every(p=>nonempty(p.text))
  useLayoutEffect(() => {
    const flow=document.querySelector<HTMLElement>('.inside>.page-flow')
    if(flow)flow.scrollTop=0
    scrollPage()
  }, [view])

  useLayoutEffect(() => {
    if (view !== 'profile' || sampleView !== 'return') return
    const summary = document.querySelector<HTMLElement>('.sy-samples > summary')
    summary?.focus({ preventScroll: true })
    summary?.scrollIntoView?.({ block: 'start' })
    setSampleView('open')
  }, [view, sampleView])

  function store(next: Book,auto=false) {
    if(online.member)return putBook(next,auto)
    setBook(next)
    try {
      localStorage.setItem(keyFor(role), JSON.stringify(next))
      setVolatile(false)
      return true
    } catch {
      setVolatile(true)
      return false
    }
  }

  function edit(changes: Partial<Entry>) {
    const next = { ...entry, ...changes, time: Date.now() }
    if (entry.opener && changes.opener === undefined && entry.opener === compose(entry)) next.opener = compose(next)
    setEntry(next)
    const any = [next.fact, next.view, next.ask, next.opener, next.context, next.after, ...next.answers].some(nonempty)
    store({ ...book, drafts: any ? prepend(next, book.drafts) : book.drafts.filter(e => e.id !== entry.id) },true)
  }

  function start(e: Entry) {
    setExtras(!!(e.context || e.after));setMore(false)
    setEntry(e)
    setCopyFailed(false)
    setDeleting(false)
    setView('write')
  }

  function finish(e: Entry) {
    edit({ ...e, opener: e.opener || compose(e) })
    setView('result')
  }

  function save(e: Entry) {
    const current = { ...e, time: Date.now() }
    setEntry(current)
    const ok = store(revise({ ...book, pages: prepend(current, book.pages), drafts: book.drafts.filter(s => s.id !== current.id) }))
    if (ok) toast('已私存到自卷')
    setDeleting(false)
    setOrigin('pages')
    setView('detail')
  }

  function inspect(e: Entry, from: View) {
    if (e.demo && from === 'profile') setSampleView('return')
    setDeleting(false)
    setEntry(e)
    setOrigin(from)
    setView('detail')
  }

  function remove(onlyDraft: boolean) {
    if (entry.demo) setSampleView('closed')
    store(revise({ ...book, pages: onlyDraft ? book.pages : book.pages.filter(s => s.id !== entry.id),
      drafts: book.drafts.filter(s => s.id !== entry.id) }))
    setEntry(blank())
    setDeleting(false)
    setView(onlyDraft ? 'pages' : origin)
    toast(onlyDraft ? '已丢弃草稿' : '已删除这页，相关画像已重新检查')
  }

  async function copy() {
    try {
      if(!await copyText(entry.opener))throw Error('manual')
      toast('开场白已复制')
      setCopyFailed(false)
    } catch {
      setCopyFailed(true)
      document.querySelector<HTMLTextAreaElement>('.sy-letter textarea')?.select()
    }
  }

  function share() {
    if(online.member&&!online.member.room){save(entry);go('connect');return}
    setSnapshot(entry.demo?entry.fact:'')
    setSelection([])
    reviseShare({})
    setAgreed(false)
    setView('share')
  }
  function shareOne(lines:{label:string;text:string}[]){
    if(online.member&&!online.member.room){go('connect');return}
    setPieceSource({from:view,lines:lines.filter(e=>e.text.trim())})
    setView('fragment')
  }

  function invite() {
    if (!agreed || !canInvite) return
    const story = startRead(role, snapshot.trim(), selected.map(p => ({
      id: uid(), label: p.label, text: p.text.trim(), time: Date.now(), shared: true
    })))
    story.demo = entry.demo
    save({ ...entry, invite: story.id })
    put(story)
    go('read', story.id)
  }

  function back() {
    if(view==='fragment')setView(pieceSource.from)
    else if (view === 'preview') setView('share')
    else if (view === 'share') setView('result')
    else if (view === 'reflect' || view === 'result') setView('write')
    else if (view === 'detail') setView(origin)
    else if (view === 'pages' || view === 'review') setView('profile')
    else if (view === 'write' && (privatePage || page === 'profile')) setView('pages')
    else go('home')
    setDeleting(false)
  }

  const action = (label: string, target: View, icon: ReactNode) =>
    <button className="sy-link" onClick={() => setView(target)}>{icon}{label}</button>
  const privacy = <span className="sy-lock"><LockKeyhole size={14}/>{names[role]}私藏</span>
  const discard = (onlyDraft: boolean) => deleting ? <div className="sy-discard">
    <span>{onlyDraft ? '丢弃这次未保存的修改？' : '删除这页及草稿？相关画像将重新检查。'}</span>
    {entry.invite && !onlyDraft && <small>已经分享的内容需在共读中另行撤回。</small>}
    <div className="actions">
      <button className="btn small" onClick={() => setDeleting(false)}>取消</button>
      <button className="btn primary small" onClick={() => remove(onlyDraft)}>确认删除</button>
    </div>
  </div> : <button className="sy-link sy-delete" onClick={() => setDeleting(true)}><Trash2 size={14}/>{onlyDraft ? '丢弃草稿' : '删除这页'}</button>

  return <Panel title={titles[view]} back={back} className="sy-panel" sub={privacy}>
    <div className="sy" data-self-view={view}>
      {volatile && <p role="alert">本机存储不可用，离开前请自行复制文字。</p>}
      {view==='fragment'&&<ShareLine sources={pieceSource.lines} recipient={partner} send={text=>{
       if(!shared.send(text))return toast('这段还没有发出，请检查存储空间和结伴状态。')
       setView('profile');toast(online.member?'已提交，等待同步':'已分享给'+partner)
      }}/>}
      {view === 'write' && <div className="sy-stack">
        <div className="sy-row">
          <small>{entry.demo && '示例 · '}{draft ? online.pending?'正在存草稿…':'草稿已暂存' : '先理一理 · 只写一件事就好'}</small>
          {action('手记' + (book.drafts.length ? ' · ' + book.drafts.length + ' 份草稿' : ''), 'pages', <BookOpen size={16}/>)}
        </div>
        <div className="one-page">
         <Line label="发生了什么？" value={entry.fact} onChange={fact=>edit({fact})} rows={4}
          placeholder="周五的晚饭改到周日，我回了句「都行」，其实有点失落。"/>
        </div>
        <button className="sy-link more-words" onClick={()=>setMore(!more)} aria-expanded={more}>{more?'收起细节':entry.view||entry.ask?'看看理解和想问的话':'再补充一点'}<ChevronRight size={15}/></button>
        {more&&<>
        <Line label="我当时怎么理解" optional value={entry.view} onChange={v => edit({ view: v })}
          placeholder="我以为你没那么想见我……" />
        <Line label="我想问清楚什么" optional value={entry.ask} onChange={ask => edit({ ask })}
          placeholder="你当时是怎么考虑的？" />
        </>}
        {extras && <>
          <Line label="当时的关系与场合" value={entry.context} onChange={context => edit({ context })} rows={1} optional />
          {[0,1].map(i=><Line key={i} label={rounds[i]} optional value={entry.answers[i]} onChange={value=>{
            const answers=entry.answers.slice(),origins=entry.origins?.slice()||['','','','']
            answers[i]=value;origins[i]=value?'本人填写':''
            edit({answers,origins})
          }}/>)}
          <Line label="后来有什么变化" value={entry.after} onChange={after => edit({ after })} optional
            placeholder="我试着换了一种说法……" />
        </>}
        <div className="sy-row">
          {!draft && !entry.demo && !privatePage && <button className="sy-link" onClick={() => start(example())}>
            <Feather size={15}/>试试改约示例
          </button>}
          {<button className="sy-link" onClick={() => setExtras(!extras)}>
            {extras ? '收起补记' : '补记关系、选择与感受'}<ChevronRight size={14} style={{ transform: extras ? 'rotate(-90deg)' : 'rotate(90deg)' }}/>
          </button>}
        </div>
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!canWrite} onClick={() => finish(entry)}>整理开场白<ArrowRight size={17}/></button>
          <button className="btn" disabled={!canWrite} onClick={() => { edit({}); setView('reflect') }}><Sparkles size={16}/>再想一想</button>
          <button className="btn ghost" disabled={!canWrite} onClick={()=>save({...entry,opener:entry.opener||compose(entry)})}>保存给自己</button>
        </div>
        <small className="sy-tip">保存即确认这一页。想邀请时，再选要分享的部分。</small>
        {draft && discard(true)}
      </div>}

      {view === 'reflect' && <Reflection entry={entry} book={book} save={edit} finish={finish} />}

      {view === 'result' && <div className="sy-stack">
        <div className="sy-row">
          <small>这封信还在你手里，想怎么写都可以。</small>
          <button className="sy-link" onClick={() => edit({ opener: compose(entry) })}>按原卡重写</button>
        </div>
        <div className="sy-letter">
          <Line label="我想对你说" value={entry.opener} onChange={opener => edit({ opener })} rows={5} limit={1100} />
          <div className="sy-row">
            <small>{entry.editedByAI?'AI 润色 · 请核对':'可直接修改'}</small>
            <button className="sy-link" disabled={!nonempty(entry.opener)} onClick={copy}><Copy size={15}/>复制</button>
          </div>
        </div>
        {copyFailed && <small role="alert">浏览器未允许复制，请在上方选中文字后手动复制。</small>}
        <Polisher entry={entry} use={(opener,editedByAI)=>edit({opener,editedByAI})}/>
        {observed(entry) ? <>
          <small className="sy-tip">已确认的观心记录 · 只留给自己</small>
          {entry.answers.map((a, i) => a && <Notes key={i} title={rounds[i]}>{a}</Notes>)}
          {action('再看一次观心', 'reflect', <Sparkles size={15}/>)}
        </> : action('再想一想，去观心', 'reflect', <Sparkles size={15}/>)}
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!nonempty(entry.opener)} onClick={() => save(entry)}><LockKeyhole size={16}/>保存给自己</button>
          <button className="btn" disabled={!nonempty(entry.opener)} onClick={share}><Mail size={16}/>{online.member&&!online.member.room?'先保存，去结伴':'邀请一起聊'}</button>
        </div>
      </div>}

      {view === 'share' && <div className="sy-stack">
        <Line label={'邀请送达时，' + partner + '会看到这件事'} value={snapshot} onChange={setSnapshot} placeholder="只写对方也知道的事实，比如「晚饭改到了周日」。"/>
        {!snapshot&&<button className="sy-link" onClick={()=>setSnapshot(clauses(entry.fact)[0].replace(/[，。！？；]$/,''))}>取原话第一小句，再改一改</button>}
        <h3 aria-level={2}>两人都确认后，再翻开这些话</h3>
        <small>只分享你勾选的文字。原稿和自卷仍然私藏。</small>
        {choices.map(({ label, text }) => <div className="share-part" key={label}>
          <label className="sy-check">
            <input type="checkbox" checked={selection.includes(label)}
              onChange={e => setSelection(e.target.checked ? [...selection, label] : selection.filter(s => s !== label))}/>
            <span><small>{label}</small>{edits[label]===undefined?text:edits[label]||'请选一句或改写分享副本'}</span>
          </label>
          {selection.includes(label)&&<Excerpt label={label} text={text} value={edits[label]??text} onChange={value=>reviseShare({...edits,[label]:value})}/>}
        </div>)}
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!canInvite} onClick={() => { setAgreed(false); setView('preview') }}>
            <Eye size={17}/>预览邀请
          </button>
          <button className="btn ghost" onClick={() => save(entry)}>只保存给自己</button>
        </div>
      </div>}

      {view === 'preview' && <div className="sy-stack">
        <div className="sy-lead">
          <div><h3 aria-level={2}>写给{partner}</h3><small>对方可以稍后回应，也可以结束邀请。</small></div>
          <i aria-hidden="true" className="study-scene letter"/>
        </div>
        <Notes title="收到邀请就能看到">{snapshot.trim()}</Notes>
        <small>双方都确认作答后揭晓</small>
        {selected.map(p => <Notes key={p.label} title={p.label}>{p.text.trim()}</Notes>)}
        <label className="sy-check">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
          我同意分享以上内容，可在共读中逐条撤回。
        </label>
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!agreed} onClick={invite}><Mail size={17}/>发出邀请</button>
          <button className="btn ghost" onClick={back}>重新选择</button>
        </div>
      </div>}

      {view === 'profile' && <div className="sy-stack">
        <div className="sy-lead">
          <div>
            <h3 aria-level={2}>我在怎样的时刻，会怎样选择</h3>
            <small>{ownPages.length?ownPages.length+' 页自己的手记 · '+ownPatterns.filter(p=>p.status==='accepted').length+' 条已确认观察':'从手记和共读里，回看自己当时的选择。'}</small>
          </div>
          <i aria-hidden="true" className="study-scene study"/>
        </div>
        <div className="sy-row">
          {action('私人手记 · ' + ownPages.length + ' 页', 'pages', <BookOpen size={16}/>)}
          <button className="sy-link" onClick={() => start(blank())}><Plus size={16}/>添一页</button>
        </div>
        <SharedLines items={shared.items} role={role} revoke={item=>toast(shared.revoke(item)?online.member?'撤回已提交，等待同步':'已撤回这段':'暂时无法撤回')}/>
        <h3 aria-level={2} className="sy-accent">我的性格画像</h3>
        <HistoryPortrait role={role} pages={ownPages} stories={stories} toast={toast} go={go} inspect={e=>inspect(e,'profile')}/>
        {ownPatterns.length>0&&<h3 aria-level={2}>手记里的观察</h3>}
        {ownPatterns.map(p => <Portrait key={p.key} pattern={p} inspect={e => inspect(e, 'profile')}
          share={()=>shareOne([{label:'已确认的观察',text:p.text}])}
          review={() => { setReview(p); setView('review') }} />)}
        <Perspective pages={ownPages} useDraft={(text,pages,lens)=>{
          const key='picked:'+uid(),sources=versions(pages)
          const value:Review={status:'pending',byAI:true,fromJournal:true,lens,text,sources,chosen:[pages.map(p=>p.id),[]]}
          store({...book,reviews:{...book.reviews,[key]:value}})
          toast('放入待确认画像，可继续修改')
          requestAnimationFrame(()=>{
            const card=Array.from(document.querySelectorAll<HTMLElement>('[data-observation]')).find(el=>el.dataset.observation===key)
            card?.focus({preventScroll:true})
            card?.scrollIntoView?.({block:'center',inline:'nearest',behavior:'instant'})
          })
        }}/>
        <Discover book={book} add={({key,chosen,text,sources,byAI,status})=>store({...book,reviews:{...book.reviews,[key]:{chosen,text,sources,byAI,status}}})}/>
        <div className="sy-setting">
          <button className="sy-row" role="switch" aria-label="观心可引用历史" aria-describedby="sy-history-hint"
            aria-checked={!!book.history} onClick={() => store({ ...book, history: !book.history })}>
            <span><strong>观心可引用历史</strong><small id="sy-history-hint">{!book.history
              ? '已关闭 · 观心只看本次内容，已有观察仍会保留。'
              : ownPatterns.some(p=>p.status==='accepted'&&p.confirmed)
                ? '已开启 · 在「相似经历」中，只引用你已确认的同类观察。'
                : '已开启 · 先确认自己的观察，观心才会在「相似经历」中引用。'}</small></span>
            <span className="sy-track" aria-hidden="true"><i/></span>
          </button>
        </div>
        <details className="sy-samples" open={sampleView !== 'closed'}
          onToggle={e=>{
            if (!e.currentTarget.open) setSampleView('closed')
            else if (sampleView === 'closed') setSampleView('return')
          }}>
          <summary>看看「周五改约」示例画像</summary>
          <small>点开原记录，看看这条观察是怎么来的。示例不会用于你的历史分析。</small>
          {samples.map(p=><Portrait key={p.key} pattern={p} inspect={e=>inspect(e,'profile')}
            review={()=>{setSampleView('return');setReview(p);setView('review')}}/>)}
          {!samples.length && sampleView !== 'closed' && <SamplePreview inspect={e=>inspect(e,'profile')} />}
        </details>
      </div>}

      {view === 'review' && review && <ReviewEditor pattern={review} onDelete={()=>{
        store(eraseObservation(book,review));setReview(undefined);setView('profile');toast('已删除观察，原手记仍保留')
      }} onSave={value => {
        store({ ...book, reviews: { ...book.reviews, [review.key]: value } })
        setView('profile')
      }} />}

      {view === 'pages' && <div className="sy-stack">
        <div className="sy-row">
          {action('回到自卷', 'profile', <History size={15}/>)}
          <button className="sy-link" onClick={() => start(blank())}><Plus size={16}/>新写一页</button>
        </div>
        {[false,true].map(demo=>{
          const drafts=book.drafts.filter(e=>!!e.demo===demo)
          const rows=[...drafts,...book.pages.filter(e=>!!e.demo===demo)].map((e,i)=>{
            const pending=i<drafts.length
            return <button className="sy-record" key={e.id + pending} onClick={() => pending ? start(e) : inspect(e, 'pages')}>
             <span><small>{pending ? '草稿 · ' : ''}{date(e.time)}{e.demo && ' · 示例'}{observed(e) && ' · 观心'}</small>
              {e.fact || '没写完的一页'}</span><ChevronRight size={18}/>
            </button>
          })
          return demo?rows.length>0&&<details key="samples" className="sy-samples"><summary>示例手记 · {rows.length} 页</summary>{rows}</details>:
           <div className="sy-stack" key="own">{rows.length?rows:<p className="sy-empty">写下的小事和没写完的草稿，都会留在这里。</p>}</div>
        })}
      </div>}

      {view === 'detail' && <div className="sy-stack">
        <div className="sy-row">
          <small>{date(entry.time)}{entry.demo && ' · 示例'}</small>
          {action('查看自卷', 'profile', <BookOpen size={16}/>)}
        </div>
        <Notes title="情境 · 发生的事">{entry.fact}{entry.context && <><br/>{entry.context}</>}</Notes>
        {entry.view && <Notes title="我当时的理解">{entry.view}</Notes>}
        {entry.ask && <Notes title="我想问">{entry.ask}</Notes>}
        {entry.answers.map((a, i) => a && <Notes key={i} title={'观心 · ' + rounds[i]+(entry.origins?.[i]?' · '+entry.origins[i]:'')}>{a}</Notes>)}
        {entry.after && <Notes title="后续变化">{entry.after}</Notes>}
        <Notes title={entry.editedByAI?'开场白 · 用过 AI 润色':'开场白'}>{entry.opener}</Notes>
        {invitation && (invitation.closed ? <small>上次邀请已结束，你可以继续修改自己的手记。</small>
          : <button className="sy-link" onClick={() => go('read', invitation.id)}>
            查看共读与分享状态<ChevronRight size={15} />
          </button>)}
        {previewOnly ? <div className="actions sy-foot">{action('返回示例画像', 'profile', <BookOpen size={16}/>)}</div> : <>
        <div className="actions sy-foot">
          <button className="btn primary" onClick={() => start(draft || entry)}><PencilLine size={16}/>{draft ? '继续修改' : '修改或补记'}</button>
          {!entry.demo&&<button className="btn" onClick={()=>shareOne([{label:'发生的事',text:entry.fact},...choices,{label:'后续变化',text:entry.after}])}>分享这一段</button>}
          <button className="btn" onClick={copy}><Copy size={16}/>复制开场白</button>
          {(!invitation || invitation.closed) && <button className="btn ghost" onClick={share}>邀请一起聊</button>}
        </div>
        {copyFailed && <small>请在上方选中开场白后手动复制。</small>}
        {discard(false)}
        </>}
      </div>}
    </div>
  </Panel>
}
