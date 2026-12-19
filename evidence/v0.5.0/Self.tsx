import {media} from './media'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, Check, ChevronRight, Copy, Eye, Feather, History, LockKeyhole, Mail, PencilLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { names, other, startRead, uid, type Props, type Role } from './shared'
import { Panel } from './ui'
import { blank, compose, example, observed, patterns, revise, rounds, seedBook, situation, statuses, suggest, type Book, type Entry, type Pattern, type Review } from './self-book'
import './self.css'

type View = 'write' | 'reflect' | 'result' | 'share' | 'preview' | 'profile' | 'pages' | 'detail' | 'review'
const titles: Record<View, string> = {
  write: '先理一理', reflect: '观心', result: '我的开场白', share: '选择分享内容',
  preview: '邀请预览', profile: '自卷', pages: '私人手记', detail: '手记一页', review: '重新审视'
}
const keyFor = (role: Role) => 'lingyu.self.v1.' + role
const date = (t?: number) => t ? new Date(t).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : '尚未确认'
const nonempty = (v: string) => v.trim().length > 0
const prepend = (page: Entry, pages: Entry[]) => [page, ...pages.filter(p => page.id !== p.id)]

function load(role: Role): Book {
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
  return <label className="sy-line">
    <span>{label}{optional && <small>选填</small>}</span>
    <textarea className="field" value={value} onChange={e => onChange(e.target.value)}
      placeholder={placeholder} maxLength={limit} rows={rows} />
  </label>
}

function Notes({ title, children }: { title: string, children: ReactNode }) {
  return <div className="sy-notes"><small>{title}</small><p>{children}</p></div>
}

function Reflection({ entry, book, finish, save }: {
  entry: Entry, book: Book, finish: (e: Entry) => void, save: (e: Entry) => void
}) {
  const [step, setStep] = useState(0)
  const [answer, setAnswer] = useState(entry.answers[0])
  const [manual, setManual] = useState(false)
  const { question, options } = suggest(entry, step)
  const prior = book.history && patterns(book).find(p => p.status === 'accepted' &&
    p.support.some(s => s.id !== entry.id && situation(s) === situation(entry) && !!s.demo === !!entry.demo))
  const commit = (advance: boolean, skip = false) => {
    const next = { ...entry, answers: entry.answers.map((a, i) => i === step && !skip ? answer.trim() : a) }
    if (!advance || step === rounds.length - 1) return finish(next)
    if (!skip) save(next)
    setAnswer(next.answers[step + 1])
    setStep(step + 1)
    setManual(false)
  }
  return <div className="sy-stack">
    <div className="sy-row">
      <span className="sy-accent">{rounds[step]}</span>
      <span className="sy-dots" aria-label={'第' + (step + 1) + '个问题'}>
        {rounds.map((r, i) => <i key={r} className={i === step ? 'is-current' : ''} />)}
      </span>
    </div>
    <blockquote className="sy-quote">{entry.fact}</blockquote>
    <h3>{question}</h3>
    {prior && step === 2 && <Notes title="来自你确认过的自卷">{prior.text}</Notes>}
    {options.length > 0 ? <>
      <small className="sy-tip">可能的读法 · 本地示例，确认后才会记下</small>
      <div className="sy-options">
        {options.map(option => <button type="button" key={option} aria-pressed={answer === option}
          onClick={() => { setAnswer(option); setManual(false) }}>
          <span>{option}</span><span>{answer === option ? <Check size={16}/> : '有点像'}</span>
        </button>)}
        <button type="button" aria-pressed={manual} onClick={() => { setAnswer(''); setManual(true) }}>
          都不像，自己写 <PencilLine size={16}/>
        </button>
      </div>
    </> : <small className="sy-tip">愿意的话，只写你想起的片段。想不到也可以跳过。</small>}
    <Line label="用自己的话改写" value={answer} onChange={setAnswer} placeholder="我当时……" />
    <div className="actions sy-foot">
      <button className="btn primary" disabled={!nonempty(answer)} onClick={() => commit(false)}>确认并看开场白</button>
      {step < rounds.length - 1 && <button className="btn" disabled={!nonempty(answer)} onClick={() => commit(true)}>确认，继续想想</button>}
      <button className="btn ghost" onClick={() => commit(step > 0, true)}>{step === 2 ? '想不到，跳过' : '跳过'}</button>
      {entry.answers[step] && <button className="sy-link" onClick={() => {
        save({ ...entry, answers: entry.answers.map((a, i) => i === step ? '' : a) })
        setAnswer('')
        setManual(false)
      }}>移除这条回答</button>}
    </div>
  </div>
}

function Portrait({ pattern, inspect, review }: {
  pattern: Pattern, inspect: (e: Entry) => void, review: () => void
}) {
  const { support, exceptions, status } = pattern
  return <article className="sy-portrait">
    <div className="sy-row">
      <strong>{pattern.title}</strong><small className="sy-state">{support[0].demo && '示例 · '}{statuses[status]}</small>
    </div>
    <p>{pattern.text}</p>
    {status === 'review' && <small className="sy-tip">依据有变化，请对照现在的记录重新确认。</small>}
    {status !== 'rejected' && <>
      {[...support, ...exceptions].map((s, i) => <button className="sy-index" key={s.id} onClick={() => inspect(s)}>
        <span className={i < support.length ? '' : 'sy-different'}>{i < support.length ? '依据' : '反例'}</span>
        <span>{s.fact}</span><ChevronRight size={16} />
      </button>)}
      {!exceptions.length && <small className="sy-tip">还没记录过不同的选择。</small>}
    </>}
    <div className="sy-row">
      <small>上次确认 · {date(pattern.confirmed)}</small>
      <button className="btn small" onClick={review}><PencilLine size={15}/>{status === 'pending' ? '修改或确认' : '重新审视'}</button>
    </div>
  </article>
}

function ReviewEditor({ pattern, onSave }: { pattern: Pattern, onSave: (r: Review) => void }) {
  const [text, setText] = useState(pattern.text)
  function change(rejected: boolean) {
    onSave({ text: rejected ? pattern.text : text.trim(), sources: pattern.sources,
      status: rejected ? 'rejected' : 'accepted', confirmed: rejected ? pattern.confirmed : Date.now() })
  }
  return <div className="sy-stack">
    <Line label="我认可的说法" rows={4} value={text} onChange={setText} />
    <small className="sy-tip">留意当时的场合和关系。你可以改写这句话，也可以拒绝这条归纳。</small>
    <div className="actions sy-foot">
      <button className="btn primary" disabled={!nonempty(text)} onClick={() => change(false)}>确认记入自卷</button>
      <button className="btn ghost" onClick={() => change(true)}>拒绝这条归纳</button>
    </div>
  </div>
}

export default function Self({ role, page, id, go, toast, put, stories }: Props) {
  const [book, setBook] = useState<Book>(() => load(role))
  const [entry, setEntry] = useState<Entry>(() => id === 'example' ? example() : blank())
  const [view, setView] = useState<View>(page === 'profile' ? 'profile' : 'write')
  const [origin, setOrigin] = useState<View>('pages')
  const [review, setReview] = useState<Pattern>()
  const [deleting, setDeleting] = useState(false)
  const [snapshot, setSnapshot] = useState('')
  const [selection, setSelection] = useState<string[]>([])
  const [agreed, setAgreed] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const [volatile, setVolatile] = useState(false)
  const [extras, setExtras] = useState(false)
  const privatePage = book.pages.find(e => e.id === entry.id)
  const draft = book.drafts.find(e => e.id === entry.id)
  const canWrite = nonempty(entry.fact)
  const partner = names[other(role)]
  const invitation = entry.invite && stories.find(s => s.id === entry.invite)
  const candidates = patterns(book)
  const choices = [
    { label: '开场白', text: entry.opener },
    { label: '我的理解', text: entry.view },
    { label: '想问的事', text: entry.ask },
    ...rounds.map((label, i) => ({ label, text: entry.answers[i] })),
  ].filter(piece => nonempty(piece.text))
  const selected = choices.filter(p => selection.includes(p.label))
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [view])

  function store(next: Book) {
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
    store({ ...book, drafts: any ? prepend(next, book.drafts) : book.drafts.filter(e => e.id !== entry.id) })
  }

  function start(e: Entry) {
    setExtras(!!(e.context || e.after))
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
    setDeleting(false)
    setEntry(e)
    setOrigin(from)
    setView('detail')
  }

  function remove(onlyDraft: boolean) {
    store(revise({ ...book, pages: onlyDraft ? book.pages : book.pages.filter(s => s.id !== entry.id),
      drafts: book.drafts.filter(s => s.id !== entry.id) }))
    setEntry(blank())
    setDeleting(false)
    setView(onlyDraft ? 'pages' : origin)
    toast(onlyDraft ? '已丢弃草稿' : '已删除这页，相关画像已重新检查')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(entry.opener)
      toast('开场白已复制')
      setCopyFailed(false)
    } catch {
      setCopyFailed(true)
      document.querySelector<HTMLTextAreaElement>('.sy-letter textarea')?.select()
    }
  }

  function share() {
    setSnapshot(entry.fact)
    setSelection([])
    setAgreed(false)
    setView('share')
  }

  function invite() {
    if (!agreed || !nonempty(snapshot) || !selected.length) return
    const story = startRead(role, snapshot.trim(), selected.map(p => ({
      id: uid(), label: p.label, text: p.text.trim(), time: Date.now(), shared: true
    })))
    story.demo = entry.demo
    save({ ...entry, invite: story.id })
    put(story)
    go('read', story.id)
  }

  function back() {
    if (view === 'preview') setView('share')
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
    <div className="sy">
      {volatile && <p role="alert">本机存储不可用，离开前请自行复制文字。</p>}
      {view === 'write' && <div className="sy-stack">
        <div className="sy-row">
          <small>{entry.demo && '示例 · '}{draft ? '已暂存草稿' : '写下一件小事，就可以开始。'}</small>
          {action('手记' + (book.drafts.length ? ' · ' + book.drafts.length + ' 份草稿' : ''), 'pages', <BookOpen size={16}/>)}
        </div>
        <Line label="发生了什么" value={entry.fact} onChange={fact => edit({ fact })}
          placeholder="例如，周五的晚饭改到了周日。" />
        <Line label="我当时怎么理解" optional value={entry.view} onChange={v => edit({ view: v })}
          placeholder="我以为你没那么想见我……" />
        <Line label="我想问清楚什么" optional value={entry.ask} onChange={ask => edit({ ask })}
          placeholder="你当时是怎么考虑的？" />
        {extras && <>
          <Line label="当时的关系与场合" value={entry.context} onChange={context => edit({ context })} rows={1} optional />
          <Line label="后来有什么变化" value={entry.after} onChange={after => edit({ after })} optional
            placeholder="我试着换了一种说法……" />
        </>}
        <div className="sy-row">
          {!draft && !entry.demo && !privatePage && <button className="sy-link" onClick={() => start(example())}>
            <Feather size={15}/>试试改约示例
          </button>}
          <button className="sy-link" onClick={() => setExtras(!extras)}>
            {extras ? '收起补记' : '补记场合与后来'}<ChevronRight size={14} style={{ transform: extras ? 'rotate(-90deg)' : 'rotate(90deg)' }}/>
          </button>
        </div>
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!canWrite} onClick={() => finish(entry)}>整理开场白<ArrowRight size={17}/></button>
          <button className="btn" disabled={!canWrite} onClick={() => { edit({}); setView('reflect') }}><Sparkles size={16}/>观心</button>
        </div>
        <small className="sy-tip">可以只写给自己。邀请前由你选好分享内容，对方可以晚些回复。</small>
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
            <small>可直接修改</small>
            <button className="sy-link" disabled={!nonempty(entry.opener)} onClick={copy}><Copy size={15}/>复制</button>
          </div>
        </div>
        {copyFailed && <small role="alert">浏览器未允许复制，请在上方选中文字后手动复制。</small>}
        {observed(entry) ? <>
          <small className="sy-tip">已确认的观心记录 · 只留给自己</small>
          {entry.answers.map((a, i) => a && <Notes key={i} title={rounds[i]}>{a}</Notes>)}
          {action('再看一次观心', 'reflect', <Sparkles size={15}/>)}
        </> : action('再想一想，去观心', 'reflect', <Sparkles size={15}/>)}
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!nonempty(entry.opener)} onClick={() => save(entry)}><LockKeyhole size={16}/>保存给自己</button>
          <button className="btn" disabled={!nonempty(entry.opener)} onClick={share}><Mail size={16}/>邀请一起聊</button>
        </div>
      </div>}

      {view === 'share' && <div className="sy-stack">
        <Line label={'邀请送达时，' + partner + '会看到这件事'} value={snapshot} onChange={setSnapshot} />
        <h3>两人都确认后，再翻开这些话</h3>
        <small>只分享你勾选的文字。原稿和自卷仍然私藏。</small>
        {choices.map(({ label, text }) => <label className="sy-check" key={label}>
          <input type="checkbox" checked={selection.includes(label)}
            onChange={e => setSelection(e.target.checked ? [...selection, label] : selection.filter(s => s !== label))}/>
          <span><small>{label}</small>{text}</span>
        </label>)}
        <div className="actions sy-foot">
          <button className="btn primary" disabled={!nonempty(snapshot) || !selected.length} onClick={() => { setAgreed(false); setView('preview') }}>
            <Eye size={17}/>预览邀请
          </button>
          <button className="btn ghost" onClick={() => save(entry)}>只保存给自己</button>
        </div>
      </div>}

      {view === 'preview' && <div className="sy-stack">
        <div className="sy-lead">
          <div><h3>写给{partner}</h3><small>对方可以稍后回应，也可以结束邀请。</small></div>
          <img src={media("./art/letter.svg")} alt=""/>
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
            <h3>我在怎样的时刻，会怎样选择</h3>
            <small>{book.pages.filter(observed).length} 条观察，含 {book.pages.filter(p => observed(p) && p.demo).length} 条示例</small>
          </div>
          <img src={media("./art/scroll.svg")} alt="" />
        </div>
        <div className="sy-row">
          {action('私人手记 · ' + book.pages.length + ' 页', 'pages', <BookOpen size={16}/>)}
          <button className="sy-link" onClick={() => start(blank())}><Plus size={16}/>添一页</button>
        </div>
        {candidates.map(p => <Portrait key={p.key} pattern={p} inspect={e => inspect(e, 'profile')}
          review={() => { setReview(p); setView('review') }} />)}
        {!candidates.length && <p className="sy-empty">每次观心后，确认你认可的说法，再保存给自己。不同事件里有两次相似的选择，就有机会在这里对照回看。</p>}
        <small className="sy-tip">本地按改约、回信与日常选择归纳。示例与自己的记录分开整理。</small>
        <div className="sy-row sy-setting">
          <div><strong>观心可引用历史</strong><small>仅引用你已确认的画像，用来回想相似经历。</small></div>
          <button role="switch" aria-label="观心可引用历史" aria-checked={book.history} onClick={() => store({ ...book, history: !book.history })}><i/></button>
        </div>
      </div>}

      {view === 'review' && review && <ReviewEditor pattern={review} onSave={value => {
        store({ ...book, reviews: { ...book.reviews, [review.key]: value } })
        setView('profile')
      }} />}

      {view === 'pages' && <div className="sy-stack">
        <div className="sy-row">
          {action('回到自卷', 'profile', <History size={15}/>)}
          <button className="sy-link" onClick={() => start(blank())}><Plus size={16}/>新写一页</button>
        </div>
        {[...book.drafts, ...book.pages].map((e, i) => {
          const pending = i < book.drafts.length
          return <button className="sy-record" key={e.id + pending} onClick={() => pending ? start(e) : inspect(e, 'pages')}>
            <span><small>{pending ? '草稿 · ' : ''}{date(e.time)}{e.demo && ' · 示例'}{observed(e) && ' · 观心'}</small>
              {e.fact || '没写完的一页'}</span>
            <ChevronRight size={18}/>
          </button>
        })}
        {!book.pages.length && !book.drafts.length && <p className="sy-empty">写下的小事和没写完的草稿，都会留在这里。</p>}
      </div>}

      {view === 'detail' && <div className="sy-stack">
        <div className="sy-row">
          <small>{date(entry.time)}{entry.demo && ' · 示例'}</small>
          {action('查看自卷', 'profile', <BookOpen size={16}/>)}
        </div>
        <Notes title="情境 · 发生的事">{entry.fact}{entry.context && <><br/>{entry.context}</>}</Notes>
        {entry.view && <Notes title="我当时的理解">{entry.view}</Notes>}
        {entry.ask && <Notes title="我想问">{entry.ask}</Notes>}
        {entry.answers.map((a, i) => a && <Notes key={i} title={'观心 · ' + rounds[i]}>{a}</Notes>)}
        {entry.after && <Notes title="后续变化">{entry.after}</Notes>}
        <Notes title="开场白">{entry.opener}</Notes>
        {invitation && (invitation.closed ? <small>上次邀请已结束，你可以继续修改自己的手记。</small>
          : <button className="sy-link" onClick={() => go('read', invitation.id)}>
            查看共读与分享状态<ChevronRight size={15} />
          </button>)}
        <div className="actions sy-foot">
          <button className="btn primary" onClick={() => start(draft || entry)}><PencilLine size={16}/>{draft ? '继续修改' : '修改或补记'}</button>
          <button className="btn" onClick={copy}><Copy size={16}/>复制开场白</button>
          {(!invitation || invitation.closed) && <button className="btn ghost" onClick={share}>邀请一起聊</button>}
        </div>
        {copyFailed && <small>请在上方选中开场白后手动复制。</small>}
        {discard(false)}
      </div>}
    </div>
  </Panel>
}
