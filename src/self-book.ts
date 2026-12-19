import { uid, type Role } from './shared.ts'

export const rounds = ['当时的选择', '感受与期待', '相似经历', '自我保护']
export type Entry = {
  id: string
  time: number
  fact: string
  view: string
  ask: string
  opener: string
  answers: string[]
  context: string
  after: string
  demo?: boolean
  invite?: string
  origins?: string[]
  editedByAI?:boolean
}
type ModeStatus = 'pending' | 'accepted' | 'rejected' | 'review' | 'removed'
export type Review = { text: string, status: ModeStatus, confirmed?: number, sources: string, byAI?: boolean, lens?:string, chosen?:string[][], fromJournal?:boolean }
export type Book = {
  pages: Entry[]
  drafts: Entry[]
  reviews: Record<string, Review>
  history: boolean
}

export function blank(): Entry {
  return { id: uid(), time: Date.now(), fact:'', view:'', ask:'', opener:'',
    answers: ['', '', '', ''], context:'', after:'' }
}

export function example(): Entry {
  return { ...blank(), demo: true, fact: '周五的晚饭改到了周日，我回了一句「都行」。',
    view: '我有点失落，以为你没那么想见我。', ask: '你当时是怎么考虑的？' }
}

const sentence = (s: string, end = '。') => /[？。！!?…]$/.test(s.trim()) ? s.trim() : s.trim() + end

// Keep memories and suggested interpretations out of the invitation by default.
export function compose(e: Entry) {
  let start = sentence(e.fact)
  let view = e.view.trim()
  if (e.fact === '周五的晚饭改到了周日，我回了一句「都行」。') {
    start = '你说改到周日的时候，'
    if (view === '我有点失落，以为你没那么想见我。') view = '我有点失落。'
    if (!view) start += '我回了一句「都行」。'
  }
  if (view) start += sentence(/^(我|那|当时|其实|有点|心里)/.test(view) ? view : '我当时的理解是，' + view)
  return start + (e.ask.trim() ? sentence(e.ask, '？') : '我想听听你当时是怎么想的。')
}

export function seedBook(role: Role): Book {
  const page = (days: number, fact: string, context: string, choice: string, after: string) => {
    const note = { ...blank(), fact, context, after, demo: true,
      time: Date.now() - days * 86400000, answers: [choice, '', '', ''] }
    note.opener = compose(note)
    return note
  }
  return {
    history: true, drafts: [], reviews: {},
    pages: role === 'a' ? [
      page(2, '同事要改会议时间。', '工作伙伴，周四要交稿', '我直接问了新的时间。', '有交稿期限时，我愿意马上确认。'),
      page(5, '周末去看展的约定临时改期了。', '刚开始约会', '我先说「都行」，怕显得太着急。', '我还是希望早点敲定下一次见面。'),
      page(10, '周五晚饭要改到周日。', '刚开始约会', '我说「都行」，想体谅对方。', '我希望早点知道周日几点见面。'),
    ] : [],
  }
}

export function situation(e: Entry) {
  if (/改[至成在约为期到天日]|改.{0,7}时间|临时有事|取消|推迟|另约|爽约|延期|变卦|鸽了/.test(e.fact)) return '改约'
  if (/没回|才回|不回|迟回|晚回|回复慢|已读|未回|消息/.test(e.fact)) return '回信'
  if (/都行|随便|都可以|你定/.test(e.fact)) return '选择'
  return '小事'
}

// A local writing aid. No childhood or personal history is guessed from the event.
export function suggest(e: Entry, step: number) {
  const kind = situation(e)
  const gentle=/我(?:当时|先|就|还|又|也|只|却){0,3}(?:说|答|回|回复|讲)(?:了|句|一句|的是){0,3}[「『“"]?都行/.test(e.fact+e.answers[0])
  if (step === 1) return {
    question: kind==='改约'&&gentle?'你更想快点定下时间，还是想知道对方也盼着见面？':'那一刻，你最希望对方知道什么？',
    options: kind === '改约' ? ['我有一点失落，也依然期待见面。', '我希望能早点确定新时间。']
      : kind === '回信' ? ['我有点担心，也想知道你过得怎样。', '我希望忙的时候也能收到一句简短的回应。']
      : ['我希望自己说的话被认真听见。', '我想听听对方的想法。'],
  }
  if (step === 2) return { question: '以前有没有哪一次，也让你有这种感觉？', options: [] }
  if (step === 3) return {
    question: gentle?'如果那句「都行」像一层壳，它替你挡住了什么？':'如果那一刻有层保护壳，它帮你挡住了什么？',
    options: ['我不想让人看到自己有多在意。', '我只是想体谅对方。'],
  }
  const light = /都行|随便|都可以|没事|没关系/.test(e.fact + e.view)
  return { question: gentle?'你回「都行」时，心里是怎么想的？':'哪一种更接近当时的你？',
    options: light ? ['我想体谅对方，让这件事轻松一点。', '我不想让自己显得太期待。']
      : kind === '改约' ? ['我想给对方留一点余地。', '我想知道对方是不是也期待见面。']
      : kind === '回信' ? ['我想等对方忙完再开口。', '我想确认自己的话有没有被看到。']
      : ['我想给自己留点时间，想清楚再说。', '我想先听听对方的解释。'] }
}

export function reaction(e: Entry) {
  const choice = e.answers[0] || e.answers[1] || e.answers[3] || ''
  if (!choice) return ''
  if (/^(?:我(?:当时|先|就|也|又|却){0,3})?(?:直接问|当场问|马上问|立刻问|直接说|主动问|马上确认|当面问)/.test(choice.trim())) return '直接问'
  // A partner saying “都行” is not evidence of the author's own behavior.
  const response = /我(?:就|先|也|又|只|当时|随口|却){0,3}(?:说|答|回|回复|讲)(?:了|句|一句|的是){0,3}[「『“"]?(?:都行|随便|都可以|你定|没关系)/
  if (response.test(choice) || response.test(e.fact) || /^(?:先说|先回|回了|说了|回答)?[「『“"]?(?:都行|随便|都可以|你定|没关系)[」』”"]?[。，！!\s]*$/.test(choice.trim())) return '先说都行'
  if (/体谅|留一点余地|不想让自己显得|留点时间|再开口|先等等|没说|先不说|没问/.test(choice)) return '缓一缓'
  if (/失落|期待|担心|着急|在意/.test(choice)) return '在意'
  return ''
}
export const observed = (e: Entry) => e.answers.some(a => a.trim())
export const distinctEntry = (e:Entry) => JSON.stringify([e.fact.trim(),e.context.trim()])
export const versions = (pages:Entry[]) => pages.map(s=>s.id+'.'+s.time).sort().join('|')
export const statuses = { pending: '待确认', accepted: '已确认', rejected: '这不像我', review: '待复核', removed:'已删除' }

export type Pattern = Review & {
  key: string
  support: Entry[]
  exceptions: Entry[]
  title: string
}

// Re-derive source membership on every save, edit or deletion. A disappearing
// basis withdraws the suggestion. Edited or added evidence requires a review.
export function patterns(book: Book, includeRemoved=false): Pattern[] {
  const groups = new Map<string, Entry[]>()
  for (const e of book.pages) {
    if (!observed(e) || !reaction(e) || situation(e) === '小事') continue
    const key = (e.demo ? 'demo' : 'own') + ':' + situation(e) + ':' + reaction(e)
    const group = groups.get(key) || []
    if (!group.some(g => distinctEntry(g) === distinctEntry(e))) group.push(e)
    groups.set(key, group)
  }
  const result: Pattern[] = []
  for (const [key, support] of groups) {
    if (support.length < 2) continue
    const [sample, topic, act] = key.split(':')
    const exceptions = [...groups].filter(([k]) => k !== key && k.startsWith(sample + ':' + topic + ':')).flatMap(([, v]) => v)
    const sources = versions([...support,...exceptions])
    const previous = book.reviews[key]
    const title = topic === '改约' ? '约定临时有变时' : topic === '回信' ? '等消息的时候' : '轮到我做选择时'
    const wording = act === '先说都行' ? '我有时先说「都行」，过后才想说出自己的期待。'
      : act === '直接问' ? '我有时愿意当场问清楚。'
      : act === '缓一缓' ? '我有时想先缓一缓，给彼此一点余地。' : '我有时会比说出口的更在意。'
    // A deleted observation leaves only its source versions. It may reappear if those change.
    if(previous?.status==='removed'&&previous.sources===sources&&!includeRemoved)continue
    const cached=previous?.status==='removed'?undefined:previous
    const context=support[0].context.trim()
    const common=context&&support.every(p=>p.context.trim()===context)
    const scope=common?'在「'+context.slice(0,20)+'」这样的场合，':''
    const text = cached?.text || (scope||title+'，')+wording
    const status = cached ? (cached.sources === sources ? cached.status : 'review') : 'pending'
    result.push({ key, title, text, support, exceptions, sources, status, confirmed: previous?.confirmed, byAI:previous?.byAI })
  }
  for(const [key,review] of Object.entries(book.reviews)){
    if(!key.startsWith('picked:')||!review.chosen||review.status==='removed')continue
    // Journal selection can use saved facts before a reflection has answers.
    // A later local rewrite changes the lens label, not the chosen sources.
    const fromJournal=review.fromJournal||!!review.lens
    const [support,exceptions]=review.chosen.map(set=>book.pages.filter(p=>
      !p.demo&&set.includes(p.id)&&(observed(p)||(fromJournal&&!!p.fact.trim()))))
    if(new Set(support.map(distinctEntry)).size<2)continue
    const sources=versions([...support,...exceptions])
    result.push({...review,key,title:'我在相似情境中的取舍',status:sources===review.sources?review.status:'review',sources,support,exceptions})
  }
  return result
}

export function revise(book: Book): Book {
  const live = new Set(patterns(book,true).map(p => p.key))
  const reviews = Object.fromEntries(Object.entries(book.reviews).filter(([key]) => live.has(key)))
  return { ...book, reviews }
}

export function eraseObservation(book:Book,pattern:Pattern):Book {
  const reviews={...book.reviews}
  if (pattern.chosen) delete reviews[pattern.key]
  else reviews[pattern.key]={status:'removed',sources:pattern.sources,text:'已删除'}
  return {...book,reviews}
}

export function historyFor(book:Book,entry:Entry) {
  if(!book.history||entry.demo)return undefined
  return patterns(book).find(p=>p.status==='accepted'&&!!p.confirmed&&[...p.support,...p.exceptions].every(s=>!s.demo&&s.id!==entry.id)&&
    p.support.some(s=>situation(s)===situation(entry)))
}

export function observationPrompt(p:Pattern) {
  if(p.key.endsWith(':先说都行')&&p.support.every(e=>/刚开始约会/.test(e.context)))return '刚开始约会时，你是不是更怕显得着急？'
  if(p.exceptions.length)return '换了场合或关系，你在意的事有什么不同？'
  return '这句话和你经历的两次选择，有多贴近？'
}

// On the single-page path, do not include later answers or the private follow-up.
export function passage(entry:Entry,step?:number) {
  const lines=step===undefined?[...entry.answers,entry.after]:entry.answers.slice(0,step)
  return [entry.fact,entry.context,entry.view,...lines]
    .map(s=>s?.trim()).filter(Boolean).join('\n').slice(0,1200).trim()
}
