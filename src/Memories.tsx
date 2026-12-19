import {gesturePoint} from './landscape'
import Voice from './Voice'
import {lastTrip} from './outing'
import {getVisits,live,putDraft} from './connected'
import {riddles} from './visits'
import {ChoiceDeck} from './ChoiceDeck'
import {VisitScene} from './VisitScene'
import {media} from './media'
import { useState,useRef } from 'react'
import type { ComponentType } from 'react'
import {
  ChevronLeft, ChevronRight, Plus, Send, MailOpen, Mail, Reply, ImagePlus, Trash2,
  Gem, Flame, Sailboat, Flower2, BookOpen, Check, PenLine, X,
} from 'lucide-react'
import { Panel } from './ui'
import { names, other, uid } from './shared'
import type { Props, Role } from './shared'
import { change, compressPhoto, useBook } from './memory-store'
import type { CardName, Letter, Leaf, Entry } from './memory-store'
import './memories.css'

export { unread } from './memory-store'
const cards: Record<CardName, { line: string; icon: ComponentType<{size: number}> }> = {
  赠玉: { line: '想认真地对你说声谢谢。', icon: Gem },
  围炉: { line: '今晚，想和你坐一会儿。', icon: Flame },
  归舟: { line: '先歇一歇，等你有空再聊。', icon: Sailboat },
  重逢: { line: '好久不见，想和你再走一程。', icon: Flower2 },
}
function letterTime(stamp: number) {
  const d = new Date(stamp)
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
    [d.getHours(), d.getMinutes()].map(v => String(v).padStart(2, '0')).join(':')
}
function today() {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-')
}
function formatDate(value: string) {
  const [year, month, day] = value.split('-')
  return year + ' 年 ' + Number(month) + ' 月 ' + Number(day) + ' 日'
}
function Stamp({ name }: { name: CardName }) {
  const Icon = cards[name].icon
  return <div className="lym-card"><Icon size={23} /><b>{name}</b><span>{cards[name].line}</span></div>
}
function Withdraw({ onConfirm, prompt }: { onConfirm: () => void; prompt: string }) {
  const [asking, setAsking] = useState(false)
  return asking ? <div className="lym-recall" role="group" aria-label="确认撤回">
    <span>{prompt}</span>
    <button className="btn small ghost" onClick={() => setAsking(false)}>取消</button>
    <button className="btn small primary" onClick={onConfirm}>确认撤回</button>
  </div> : <button className="btn ghost small" onClick={() => setAsking(true)}>
    <Trash2 size={15} />撤回{prompt.includes('信笺') ? '信笺' : '我的内容'}
  </button>
}

function Mailbox({ role, go, id }: Props) {
  const { mail } = useBook()
  const out = id === 'sent'
  const letters = mail.filter(m => (m.from === role) === out)
  const incoming = mail.filter(m => m.from !== role && !m.opened).length
  return <Panel title="西窗传笺" className="lym" back={lastTrip('letters')?()=>go('visits'):undefined}>
    <VisitScene view="letter"/>
    <div className="lym-intro">
      <div><p>写给{names[other(role)]}，等有空时再拆。</p>
        <div className="actions">
         <button className="btn primary" onClick={() => go('letters', 'note')}><Send size={16}/>捎句话</button>
         <button className="btn" onClick={() => go('letters', 'new')}><PenLine size={17} />写封信</button>
        </div>
      </div>
      <i aria-hidden="true" className="study-scene letter"/>
    </div>
    <nav aria-label="信匣" className="lym-tabs">
      <button aria-pressed={!out} onClick={() => go('letters')}>收到的{incoming > 0 && <em>{incoming} 封未拆</em>}</button>
      <button aria-pressed={out} onClick={() => go('letters', 'sent')}>寄出的</button>
    </nav>
    {letters.length === 0 && <p className="lym-empty">{out ? '还没寄出过信笺。' : '暂时没有来信。'}</p>}
    {letters.map(m => {
      const sealed = !out && !m.opened
      const Icon = sealed ? Mail : out ? Send : MailOpen
      return <button key={m.id} className={'lym-row' + (sealed ? ' is-sealed' : '')}
        onClick={() => go('letters', m.id)}>
        <span className="lym-icon"><Icon size={21} /></span>
        <span className="lym-text">
          <b>{out ? '寄给' + names[other(role)] : names[m.from] + '的' + (m.reply ? '回信' : '来信')}{m.demo && <small>示例</small>}</b>
          <span>{sealed ? '尚未拆阅' : m.note || (m.card && cards[m.card].line)}</span>
        </span>
        <span className="lym-meta">{letterTime(m.sent)}</span><ChevronRight size={16} />
      </button>
    })}
  </Panel>
}
function LetterPaper({ role, note, card, sent, signedBy }: { role: Role; note: string; card?: CardName; sent?:number; signedBy?:string }) {
  const sign=signedBy||names[role]
  return <article className="lym-paper">
    {card && <Stamp name={card} />}
    {note && <p>{note}</p>}
    <footer>{sent&&<small>{letterTime(sent)} 寄出</small>}{sign}<span aria-hidden="true">{Array.from(sign).at(-1)}</span></footer>
  </article>
}
function OpenLetter({ m, role, go, toast }: Props & { m: Letter }) {
  const { mail } = useBook()
  const mine = m.from === role
  const sealed = !mine && !m.opened
  const parent = m.reply && mail.find(item => item.id === m.reply)
  const back = () => go('letters', mine ? 'sent' : undefined)
  const unseal = () => change(book => ({ ...book, mail: book.mail.map(item =>
    item.id === m.id && item.from !== role ? { ...item, opened: true, openedAt:item.openedAt||Date.now() } : item) }), toast)
  const remove = () => {
    if (change(book => ({ ...book, mail: book.mail.filter(item =>
      item.id !== m.id || item.from !== role) }), toast)) {
      toast('已撤回，对方的信匣中不再显示')
      back()
    }
  }
  return <Panel title={mine ? '寄给' + names[other(role)] : names[m.from] + (m.reply ? '的回信' : '的来信')}
    sub={letterTime(m.sent) + (m.demo ? ' · 示例' : '')} back={back} className="lym">
    {sealed ? <div className="lym-seal">
      <button className="study-scene letter sealed" aria-label="轻点信封拆信" onClick={unseal}><i/></button>
      <button className="btn primary" onClick={unseal}><MailOpen size={18} />现在拆</button>
      <button className="btn ghost small" onClick={back}>晚点读</button>
    </div> : <>
      <LetterPaper role={m.from} note={m.note} card={m.card} signedBy={m.signedBy} sent={m.sent}/>
      <p className="lym-help">{m.openedAt?letterTime(m.openedAt)+' 拆阅':m.opened?'已拆阅':'等对方拆阅'}</p>
      {parent && <button className="lym-link" onClick={() => go('letters', parent.id)}>
        回看原信 <ChevronRight size={15} /></button>}
      <div className="actions lym-actions">
        {mine ? <Withdraw prompt="撤回后，双方的信匣都会移除这封信笺。" onConfirm={remove} />
          : <button className="btn primary" onClick={() => go('letters', 'reply-' + m.id)}><Reply size={17} />回信</button>}
        <button className="btn" onClick={back}>回到信匣</button>
      </div>
    </>}
  </Panel>
}

type Draft = { note: string; card?: CardName; greeting?:string }
function loadDraft(key: string): Draft {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || { note: '' } }
  catch { return { note: '' } }
}
function Compose({ role, go, toast, reply,id }: Props & { reply?: Letter }) {
  const to = names[other(role)]
  const account=live().member
  const game=id?.startsWith('ask-')?getVisits().find(item=>item.kind==='game'&&item.response&&item.id===id.slice(4)):undefined
  const quick=id==='note'||!!game
  const slot=reply?.id||(game?'ask-'+game.id:quick?'short-note':'new')
  const key = account ? slot : 'lingyu.letter.' + role + '.' + slot
  const [draft, setDraft] = useState<Draft>(() => {
    const stored=account?live().drafts[key]:loadDraft(key)
    if(game&&!stored?.note&&!stored?.card){
      const picked=game.from===role?game.other!:game.option!
      return {note:'刚才那局，你为什么选了「'+riddles[game.round!][picked+1]+'」？'}
    }
    return stored||{note:''}
  })
  const greeting=!quick&&draft.greeting?.trim()
  const content=(greeting?greeting+'，\n':'')+draft.note.trim()
  const canSend=!!(draft.card||draft.note.trim())&&content.length<=600
  const [preview, setPreview] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const edit = (next: Draft) => {
    setDraft(next)
    try {
      if(account)putDraft(key,next);else localStorage.setItem(key, JSON.stringify(next))
      setStorageError(false)
    } catch { setStorageError(true) }
  }
  const send = () => {
    if (!canSend) return
    const m: Letter = {
      from: role, id: uid(), note: content, card: draft.card, sent: Date.now(), reply: reply?.id, signedBy:names[role],
    }
    if (change(book => ({ ...book, mail: [m, ...book.mail] }), toast)) {
      try { if(account)putDraft(key,null);else localStorage.removeItem(key) } catch { /* Draft storage unavailable */ }
      toast('已放进' + to + '的信匣'+(account?'，等对方拆阅':'，切换角色就能拆阅'))
      go('letters', 'sent')
    }
  }
  const back = () => preview ? setPreview(false) : game?go('visits',game.id):go('letters', reply?.id)
  return <Panel title={preview ? '寄出前看一看' : reply ? '给' + to + '回信' : quick?'给'+to+'捎句话':'写给' + to}
    back={back} className="lym">
    <VisitScene view="letter" lit={preview}/>
    {preview ? <>
      <LetterPaper role={role} note={content} card={draft.card} />
      <p className="lym-help">寄出后，{to}可以{account?'在自己的设备上':'在本机'}拆阅。你随时可以撤回。</p>
      <div className="actions">
        <button className="btn primary" onClick={send}><Send size={16} />确认寄出</button>
        <button className="btn" onClick={back}>再改一改</button>
      </div>
    </> : <>
      {reply && <p className="lym-quote">{to}写道「{reply.note || (reply.card && cards[reply.card].line)}」</p>}
      {!quick&&<label className="lym-field">称呼（可不填）
        <input className="field" value={draft.greeting||''} placeholder={to} maxLength={24} onChange={e=>edit({...draft,greeting:e.target.value})}/>
      </label>}
      <div className="voice-field"><label className="lym-field">想说的话
        <textarea className="field" rows={quick?2:4} maxLength={quick?120:600} value={draft.note}
          placeholder="刚才路过花店，忽然想起了你。"
          onChange={e => edit({ ...draft, note: e.target.value })} />
      </label><Voice text={draft.note} write={note=>edit({...draft,note})} max={quick?120:600} label="想说的话"/></div>
      <p className="lym-label">也可以送一张牌</p>
      <ChoiceDeck options={(Object.keys(cards) as CardName[]).map((name,i)=>({title:name,id:name,text:cards[name].line,art:['gift','tea','water','walk'][i]}))}
       value={draft.card||''} label="随信附牌" onSelect={id=>edit({...draft,card:id as CardName})}/>
      {draft.card&&<button className="btn ghost small" onClick={()=>edit({...draft,card:undefined})}>取下附牌</button>}
      <p className="lym-help">{draft.card ? cards[draft.card].line : '写一句话、选一张牌，或把它们一起寄出。'}</p>
      <div className="actions">
        <button className="btn primary" disabled={!canSend} onClick={() => setPreview(true)}>预览信笺</button>
        {content.length>600&&<span role="alert">含称呼在内请再减去 {content.length-600} 个字</span>}
        <span className="lym-meta">{storageError ? '草稿保存失败' : '寄出前只有自己可见'}</span>
      </div>
    </>}
  </Panel>
}

function Album({ role, go }: Props) {
  const { album } = useBook()
  return <Panel title="拾景相册" className="lym" back={lastTrip('album')?()=>go('visits'):undefined}>
    <VisitScene view="album"/>
    <div className="lym-intro">
      <div>
        <p>同一天的记忆，两个人各写一半。</p>
        <button className="btn primary" onClick={() => go('album', 'new')}><Plus size={17} />新添一页</button>
      </div>
      <i aria-hidden="true" className="study-scene album"/>
    </div>
    {!album.length && <p className="lym-empty">从一张照片或一句话开始，记下你们的第一段共同回忆。</p>}
    {album.map(leaf => {
      const image = leaf.entries[leaf.author]?.image || leaf.entries[other(leaf.author)]?.image
      const both = leaf.entries.a && leaf.entries.b
      return <button key={leaf.id} className="lym-row lym-leaf" onClick={() => go('album', leaf.id)}>
        <span className="lym-cover">{image ? <img src={media(image)} alt="" /> : <BookOpen size={26} />}</span>
        <span className="lym-text">
          <b>{leaf.title}{leaf.demo && <small>示例</small>}</b>
          <span>{formatDate(leaf.date)}</span>
          <span>{both ? '两个人的记忆' : leaf.entries[role] ? '等' + names[other(role)] + '添一笔' : '等你添一笔'}</span>
        </span>
        <ChevronRight size={18} />
      </button>
    })}
  </Panel>
}

function AlbumPage({ role, go, toast, leaf }: Props & { leaf: Leaf }) {
  const back = () => go('album')
  const edit = () => go('album', 'edit-' + role + '-' + leaf.id)
  const remove = () => {
    if (change(book => ({ ...book, album: book.album.flatMap(page => {
      if (page.id !== leaf.id) return [page]
      const peer = other(role)
      const entry = page.entries[peer]
      if (!entry) return []
      // The creator's title is their own contribution as well.
      return [{ ...page, author: peer, title: page.author === role ? '那一天' : page.title, entries: { [peer]: entry } }]
    }) }), toast)) {
      toast('已从相册撤回自己的内容')
      back()
    }
  }
  return <Panel title={leaf.title} sub={formatDate(leaf.date) + (leaf.demo ? ' · 示例' : '')} back={back} className="lym" wide>
    <div className="lym-spread">
      {([leaf.author, other(leaf.author)] as Role[]).map(r => {
        const entry = leaf.entries[r]
        return <article key={r} className={'lym-half' + (!entry ? ' is-empty' : '')}>
          <h3>{names[r]}{r === role && <small>我</small>}</h3>
          {entry ? <>
            {entry.image && <img className="lym-photo" src={media(entry.image)} alt={names[r] + '留下的照片'} />}
            {entry.caption && <p>{entry.caption}</p>}
            <span className="lym-meta">{letterTime(entry.updated)} 留下</span>
          </> : <div className="lym-invite">
            <Flower2 size={30} />
            {r === role ? <button className="btn primary" onClick={edit}><PenLine size={16} />添一笔</button>
              : <span>给{names[r]}留了一页空白</span>}
          </div>}
        </article>
      })}
    </div>
    {leaf.entries[role] && <div className="actions lym-actions">
      <button className="btn" onClick={edit}><PenLine size={16} />修改我的这页</button>
      <Withdraw prompt={leaf.author === role ? '撤回你的页名、文字和照片，对方的记录会保留。' : '撤回自己的文字和照片，对方的记录会保留。'} onConfirm={remove} />
    </div>}
  </Panel>
}
function EditLeaf({ role, go, toast, leaf }: Props & { leaf?: Leaf }) {
  const [title, setTitle] = useState(leaf?.title || '')
  const [date, setDate] = useState(leaf?.date || today())
  const [caption, setCaption] = useState(leaf?.entries[role]?.caption || '')
  const previous=leaf?.entries[role]?.image
  const [photos,setPhotos]=useState<string[]>(previous?[previous]:[])
  const [index,select]=useState(0)
  const image=photos[index]
  const [dragging,drag]=useState(false)
  const finger=useRef<number|null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const pageTitle=title.trim()||'那一天'
  const canSave = !!(date && date<=today() && (caption.trim() || image) && !busy)
  const back = () => preview ? setPreview(false) : go('album', leaf?.id)
  const upload = async (files:File[]) => {
    if (!files.length || busy) return
    setBusy(true)
    setError('')
    // Decode one at a time. Only the chosen preview is sent to the album.
    const next:string[]=[]
    for(const file of files){
      try {
        next.push(await compressPhoto(file))
        if(next.length===1)select(0)
        setPhotos([...next])
      } catch (e) { setError((e as Error).message) }
    }
    setBusy(false)
  }
  const slide=(by:number)=>select(i=>(i+by+photos.length)%photos.length)
  const save = () => {
    if (!canSave) return
    const entry: Entry = { caption: caption.trim(), image, updated: Date.now() }
    const id = leaf?.id || uid()
    const ok = change(book => {
      if (leaf) return { ...book, album: book.album.map(page => page.id !== id ? page : {
        ...page, title: page.author === role ? pageTitle : page.title, date:page.author===role?date:page.date,
        entries: { ...page.entries, [role]: entry },
      }) }
      const page: Leaf = { id, title: pageTitle, date, author: role, entries: { [role]: entry } }
      return { ...book, album: [page, ...book.album] }
    }, toast)
    if (ok) {
      toast('已放入你们的相册')
      go('album', id)
    }
  }
  return <Panel title={preview ? '放入相册前看一看' : !leaf ? '新添一页' : leaf.title}
    sub={leaf && formatDate(leaf.date)} back={back} className="lym">
    <VisitScene view="album" lit={preview}/>
    {preview ? <>
      <article className="lym-half">
        <h3>{pageTitle}</h3>
        <span className="lym-meta">{formatDate(date)} · {names[role]}</span>
        {image && <img className="lym-photo" src={media(image)} alt="待分享的照片" />}
        {caption.trim() && <p>{caption.trim()}</p>}
      </article>
      <p className="lym-help">放入后，{names[other(role)]}也能{live().member?'在自己的设备上':'在本机'}看到这一页。</p>
      <div className="actions">
        <button className="btn primary" onClick={save}><Check size={17} />放入相册</button>
        <button className="btn" onClick={back}>再改一改</button>
      </div>
    </> : <>
      {(!leaf || leaf.author === role) && <label className="lym-field">这页叫什么（可不填）
        <input className="field" value={title} maxLength={24} placeholder="比如，雨后散步" onChange={e => setTitle(e.target.value)} />
      </label>}
      {(!leaf || leaf.author===role) && <label className="lym-field">哪一天
        <input className="field" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} />
      </label>}
      <div className="voice-field"><label className="lym-field">那天你留意到什么？（可不填）
        <textarea className="field" rows={3} value={caption} maxLength={400} placeholder="比如，月亮倒映在水里。"
          onChange={e => setCaption(e.target.value)} />
      </label><Voice text={caption} write={setCaption} max={400} label="那天你留意到什么"/></div>
      <div className={'lym-drop'+(dragging?' is-dragging':'')}
        onDragOver={e=>{e.preventDefault();drag(true)}}
        onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))drag(false)}}
        onDrop={e=>{e.preventDefault();drag(false);void upload(Array.from(e.dataTransfer.files))}}>
        {image&&<div className="lym-strip">
          <img className="lym-photo" src={media(image)} alt="已选的照片" draggable={false}
            onPointerDown={e=>{finger.current=gesturePoint(e)[0];e.currentTarget.setPointerCapture?.(e.pointerId)}}
            onPointerCancel={()=>{finger.current=null}}
            onPointerUp={e=>{const x=finger.current;finger.current=null;if(x!=null&&Math.abs(gesturePoint(e)[0]-x)>32)slide(gesturePoint(e)[0]<x?1:-1)}}/>
          {photos.length>1&&<div className="actions">
            <button className="btn small" aria-label="上一张照片" onClick={()=>slide(-1)}><ChevronLeft size={16}/></button>
            <span aria-live="polite">{index+1} / {photos.length}　左右滑动挑一张</span>
            <button className="btn small" aria-label="下一张照片" onClick={()=>slide(1)}><ChevronRight size={16}/></button>
          </div>}
        </div>}
        <div className="actions">
          <label className="btn lym-upload">
            <ImagePlus size={17} />{busy ? '处理中…' : image ? '换一张' : '添一张照片'}
            <input type="file" multiple disabled={busy} accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              onChange={e => { void upload(Array.from(e.target.files||[])); e.target.value = '' }} />
          </label>
          {image ? <button className="btn ghost small" disabled={busy} onClick={()=>{setPhotos([]);select(0)}}>
            <X size={14} />移除照片</button> : <span>也可以把照片拖到这里</span>}
        </div>
      </div>
      {error && <p className="lym-error" role="alert">{error}</p>}
      <p className="lym-help">照片和文字至少留一样。照片{live().member?'压缩后仅向对方共享':'会在本机压缩保存'}。</p>
      {date>today()&&<p className="lym-error" role="alert">请选今天或以前的日期。</p>}
      <button className="btn primary" disabled={!canSave} onClick={() => setPreview(true)}>预览这一页</button>
    </>}
  </Panel>
}

export default function Memories(props: Props) {
  const { page, id, role } = props
  const { mail, album } = useBook()
  if (page === 'letters') {
    if (id === 'new'||id==='note'||id?.startsWith('ask-')) return <Compose {...props} />
    if (id?.startsWith('reply-')) {
      const reply = mail.find(m => m.id === id.slice(6) && m.from !== role && m.opened)
      if (reply) return <Compose {...props} reply={reply} />
    }
    const m = mail.find(letter => letter.id === id)
    return m ? <OpenLetter {...props} m={m} /> : <Mailbox {...props} />
  }
  if (id === 'new') return <EditLeaf {...props} />
  const leaf = album.find(item => item.id === id?.replace(/^edit-[ab]-/, ''))
  if (!leaf) return <Album {...props} />
  if (id?.startsWith('edit-' + role + '-')) return <EditLeaf {...props} leaf={leaf} />
  return <AlbumPage {...props} leaf={leaf} />
}
