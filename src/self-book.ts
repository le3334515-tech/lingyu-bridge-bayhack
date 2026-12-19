import { uid, type Role } from './shared'

export const rounds = ['当时的取舍', '感受与期待', '类似经历', '自我保护']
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
type ModeStatus = 'pending' | 'accepted' | 'rejected' | 'review'
export type Review = { text: string, status: ModeStatus, confirmed?: number, sources: string, byAI?: boolean, chosen?:string[][] }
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
  if (step === 1) return {
    question: '那一刻，你最希望对方知道什么？',
    options: kind === '改约' ? ['我有一点失落，也依然期待见面。', '我希望能早点确定新时间。']
      : kind === '回信' ? ['我有点担心，也想知道你过得怎样。', '我希望忙的时候也能收到一句简短的回应。']
      : ['我希望自己说的话被认真听见。', '我想听听对方的想法。'],
  }
  if (step === 2) return { question: '想起过类似的一刻吗？', options: [] }
  if (step === 3) return {
    question: '如果那一刻有层保护壳，它帮你挡住了什么？',
    options: ['我不想让人看到自己有多在意。', '我只是想体谅对方。'],
  }
  const light = /都行|随便|都可以|没事|没关系/.test(e.fact + e.view)
  return { question: '哪一种更接近当时的你？',
    options: light ? ['我想体谅对方，让这件事轻松一点。', '我不想让自己显得太期待。']
      : kind === '改约' ? ['我想给对方留一点余地。', '我想知道对方是不是也期待见面。']
      : kind === '回信' ? ['我想等对方忙完再开口。', '我想确认自己的话有没有被看到。']
      : ['我想给自己留点时间，想清楚再说。', '我想先听听对方的解释。'] }
}

function reaction(e: Entry) {
  const choice = e.answers[0] || e.answers[1] || e.answers[3] || ''
  if (!choice) return ''
  if (/直接问|当场问|马上问|立刻问|直接说|主动问|马上确认|当面问/.test(choice)) return '直接问'
  // A partner saying “都行” is not evidence of the author's own behavior.
  const response = /我(?:就|先|也|又|只|当时|随口|却){0,3}(?:说|答|回|回复|讲)(?:了|句|一句|的是){0,3}[「『“"]?(?:都行|随便|都可以|你定|没关系)/
  if (response.test(choice) || response.test(e.fact)) return '先说都行'
  if (/体谅|留一点余地|不想让自己显得|留点时间|再开口|先等等|没说|先不说|没问/.test(choice)) return '缓一缓'
  if (/失落|期待|担心|着急|在意/.test(choice)) return '在意'
  return ''
}
export const observed = (e: Entry) => e.answers.some(a => a.trim())
export const statuses = { pending: '待确认', accepted: '已确认', rejected: '已拒绝', review: '待复核' }

export type Pattern = Review & {
  key: string
  support: Entry[]
  exceptions: Entry[]
  title: string
}

// Re-derive source membership on every save, edit or deletion. A disappearing
// basis withdraws the suggestion. Edited or added evidence requires a review.
export function patterns(book: Book): Pattern[] {
  const groups = new Map<string, Entry[]>()
  for (const e of book.pages) {
    if (!observed(e) || !reaction(e) || situation(e) === '小事') continue
    const key = (e.demo ? 'demo' : 'own') + ':' + situation(e) + ':' + reaction(e)
    const group = groups.get(key) || []
    if (!group.some(g => g.fact.trim() === e.fact.trim() && g.context.trim() === e.context.trim())) group.push(e)
    groups.set(key, group)
  }
  const result: Pattern[] = []
  for (const [key, support] of groups) {
    if (support.length < 2) continue
    const [sample, topic, act] = key.split(':')
    const exceptions = [...groups].filter(([k]) => k !== key && k.startsWith(sample + ':' + topic + ':')).flatMap(([, v]) => v)
    const sources = [...support, ...exceptions].map(e => e.id + '.' + e.time).sort().join('|')
    const previous = book.reviews[key]
    const title = topic === '改约' ? '约定临时有变时' : topic === '回信' ? '等消息的时候' : '轮到我做选择时'
    const wording = act === '先说都行' ? '我有时先说「都行」，过后才想说出自己的期待。'
      : act === '直接问' ? '我有时愿意当场问清楚。'
      : act === '缓一缓' ? '我有时想先缓一缓，给彼此一点余地。' : '我有时会比说出口的更在意。'
    const text = previous?.text || title + '，' + wording
    const status = previous ? (previous.sources === sources ? previous.status : 'review') : 'pending'
    result.push({ key, title, text, support, exceptions, sources, status, confirmed: previous?.confirmed, byAI:previous?.byAI })
  }
  for(const [key,review] of Object.entries(book.reviews)){
    if(!key.startsWith('picked:')||!review.chosen)continue
    const [support,exceptions]=review.chosen.map(set=>book.pages.filter(p=>!p.demo&&observed(p)&&set.includes(p.id)))
    if(new Set(support.map(p=>p.fact.trim()+p.context.trim())).size<2)continue
    const sources=[...support,...exceptions].map(e=>e.id+'.'+e.time).sort().join('|')
    result.push({...review,key,title:'我在相似情境中的取舍',status:sources===review.sources?review.status:'review',sources,support,exceptions})
  }
  return result
}

export function revise(book: Book): Book {
  const live = new Set(patterns(book).map(p => p.key))
  const reviews = Object.fromEntries(Object.entries(book.reviews).filter(([key]) => live.has(key)))
  return { ...book, reviews }
}
