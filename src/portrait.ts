import type {Entry} from './self-book'
import type {Role,Story,Piece} from './shared'
import type {DuoRecord} from './duoHistory'

export type Part={label:string;text:string}
export type HistoryItem={
  key:string; kind:'solo'|'duo'; source:string; time:number; parts:Part[]
  page?:Entry; story?:Story['kind']; id:string
}

// Project to the author's written fields before analysis. Never flatten a book or a room.
export function historyItems(pages:Entry[],saved:DuoRecord[],stories:Story[],role:Role){
  const rows:HistoryItem[]=[]
  const seen=new Set<string>()
  function add(row:HistoryItem){
    if(seen.has(row.key))return
    const lines=new Set<string>()
    row.parts=row.parts.filter(({text})=>{
      if(!text?.trim()||lines.has(text.trim()))return false
      lines.add(text.trim())
      return true
    })
    if(!row.parts.length)return
    rows.push(row)
    seen.add(row.key)
  }
  for(const p of pages){
    if(p.demo)continue
    const parts=[{label:'经过',text:p.fact},{label:'情境',text:p.context},
      {label:'理解',text:p.view},{label:'想问',text:p.ask}]
    const labels=['选择','感受与期待','相似经历','自我保护']
    p.answers.forEach((text,i)=>{
      if(labels[i]&&(!p.origins?.[i]||p.origins[i]==='本人填写'))parts.push({label:labels[i],text})
    })
    parts.push({label:'回看',text:p.after})
    add({key:'note:'+p.id,kind:'solo',source:'观心手记',time:p.time,parts,page:p,id:p.id})
  }
  for(const r of saved){
    add({key:'duo:'+r.id,kind:'duo',source:'桃花共读',time:r.time,id:r.id,parts:[
      {label:'落子',text:r.event},{label:'寻根',text:r.root},{label:'结灯',text:r.light}
    ]})
  }
  for(const s of stories){
    if(s.demo||s.closed||!s.turns.a.confirmed||!s.turns.b.confirmed)continue
    const mine=s.turns[role],parts:Part[]=[]
    const include=(p:Piece|undefined,label:string)=>{if(p?.shared)parts.push({label,text:p.text})}
    if(s.kind==='read'){
      // The initiator's opening pieces were copied from a note, possibly polished.
      if(s.author!==role)mine.pieces.forEach(p=>include(p,'回应'))
      include(mine.supplement,'补充')
      include(mine.root,'寻根')
      if(s.promise?.author===role&&s.promise.accepted)parts.push({label:'约定',text:s.promise.text})
    }else if(s.kind==='daily')include(mine.reason,'原因') // exclude stock answers
    add({key:'duo:'+s.id,kind:'duo',source:s.kind==='read'?'共读旧页':'同题旧页',time:s.time,id:s.id,parts,story:s.kind})
  }
  return rows.sort((a,b)=>b.time-a.time)
}

export const lenses=['心理学','社会学','MBTI','荣格八维'] as const
export type Lens=typeof lenses[number]
type Rule=[label:string,phrase:RegExp,question:string]
const rules:Record<Lens,Rule[]>={
  心理学:[
    ['担心与紧张',/担心|害怕|焦虑|忐忑|紧张|不安|怕.{0,6}(?:错过|让|给|显得|来不及|打扰)/,'当时最怕发生什么？后来有哪些细节支持或改变了这个想法？'],
    ['失落与委屈',/失落|失望|难过|伤心|委屈|沮丧|心酸/,'这份失落背后，你最希望对方知道哪件事？'],
    ['生气与不满',/生气|恼火|愤怒|气愤|不满|烦躁/,'哪一刻让你觉得不舒服？你希望下一次有什么不同？'],
    ['安心与喜悦',/开心|高兴|欣喜|幸福|放松|安心|踏实|松了口气|感动/,'当时发生了什么，让这件事变得好了一点？'],
    ['推测原因',/我以为|我猜|我觉得.{0,4}(?:你|对方|[他她])|或许|是不是|可能是/,'把你亲眼见到的和猜到的分开，还有哪种解释也说得通？'],
    ['说出需要',/我(?:很|还是|其实|也)?(?:希望|需要|盼着|期待|想要)|想让对方知道|对我很重要/,'如果只提一个具体请求，你会怎么说？'],
    ['主动确认',/直接问|问清|先问|确认(?:一下|时间|分工)|提前确认|核实|问了|商量|说清楚/,'问过以后，你对这件事的理解发生了哪些变化？'],
    ['留点时间',/先缓|静一静|等一等|先等等|先不说|先冷静|想一想再|晚点再|独自消化/,'停一停之后，你还想继续说什么？']
  ],
  社会学:[
    ['工作场合',/同事|上司|领导|客户|同组|项目|加班|交稿|工作|开会|会议|排班/,'工作中的时间或分工要求，影响了你怎么开口吗？'],
    ['家人之间',/父母|家人|爸爸|妈妈|家里人|兄弟姐妹|孩子|长辈|亲戚/,'家里通常由谁来协调？这一次，你想怎样分担？'],
    ['朋友之间',/朋友|好友|闺蜜|发小|室友/,'和朋友相处时，有哪些默认的约定值得说清楚？'],
    ['亲密关系',/伴侣|爱人|恋人|对象|约会|男友|女友|[男女]朋友|丈夫|妻子|恋爱/,'这段关系里，你们对同一件事的期待是否说开了？'],
    ['学习场合',/同学|老师|小组作业|考试|课堂|课程|导师|学校/,'在这次合作里，彼此分别负责什么？'],
    ['角色与责任',/应当|应该|不得不|必须|轮到我|责任|职责|负责|分工|截止|赶不上|来不及/,'这是谁的要求？哪些责任可以重新分配？'],
    ['顾及他人',/添麻烦|为难|体谅|照顾.{0,5}感受|顾及|留.{0,4}余地|不好意思|怕.{0,5}打扰|给.{0,5}面子/,'为对方留余地时，你自己的安排有没有被听见？'],
    ['协商与边界',/一起商量|一起决定|轮流|各自|分担|拒绝|说不|底线|没法答应|不方便|我的时间|自己的安排/,'哪一部分可以一起商量，哪一部分需要自己决定？']
  ],
  MBTI:[
    ['E · 交流中整理',/边说边想|聊一聊|找人聊|找.{0,5}商量|一起讨论|一起商量|说出来才/,'你会在交谈中慢慢想清楚，还是先自己想好？'],
    ['I · 独自整理',/独处|独自|自己想|自己先想|一个人静|安静的地方|静一静|想清楚再/,'独处之后再开口，和边说边想有什么不同？'],
    ['S · 具体细节',/实际情况|亲眼|看到|听到|具体|细节|几点|上次|以前|当时的时间/,'做判断时，你先看具体经过，还是先想背后的联系？'],
    ['N · 联系与可能',/可能性|另一种|也许|联想|意味着|预感|想象|规律|说不定|还有别的/,'哪些细节让你想到其他可能？'],
    ['T · 逻辑与标准',/逻辑|原则|标准|证据|效率|分析|利弊|权衡|成本|合理性|公平/,'这个标准放在不同的人身上，你会怎样使用？'],
    ['F · 价值与感受',/感受|在意|体谅|为难|看重|重视|对我很重要|违心|顾及|添麻烦/,'这次决定中，你在意谁的感受、哪种价值？'],
    ['J · 提前安排',/计划|提前|截止|敲定|确认时间|确定时间|早点确定|列出|安排好/,'早点定下来和多留些余地，何时各有帮助？'],
    ['P · 保留选择',/到时再|再看看|随机应变|临时决定|留.{0,4}余地|先试试|灵活|看情况|都可以再改/,'留有余地时，哪些事情仍需要提前说好？']
  ],
  荣格八维:[
    ['Se 外倾感觉',/亲眼|眼前|当场|我看到|我听到|注意到|当下看到|现场/,'你当下留意到的声音或动作，改变了什么？'],
    ['Si 内倾感觉',/记得|上次|从前|以前|往常|以往|过去也|和之前|又一次/,'这次和过去的经历，有哪一点其实不同？'],
    ['Ne 外倾直觉',/另一种|还有别的|也可以|不妨|也许可以|要不|或者|说不定/,'如果再多一个选项，还能怎么处理？'],
    ['Ni 内倾直觉',/预感|规律|这意味着|一直觉得|长远看|隐约觉得|背后是|反复出现/,'有什么具体的例外，会改变你看到的规律？'],
    ['Te 外倾思维',/排期|列出|截止|效率|分工|行动计划|安排好|提前确认|定个时间/,'把想法变成行动，最先能落实哪一步？'],
    ['Ti 内倾思维',/逻辑|推理|矛盾|前提|理清|弄明白|想不通|说不通|想弄清|本质区别/,'你的解释里，哪一个前提还需要核实？'],
    ['Fe 外倾情感',/体谅|顾及|怕.{0,6}打扰|照顾.{0,5}感受|大家都|对方为难|添麻烦|给.{0,5}留.{0,4}余地/,'你顾及的这份感受，对方自己是怎么说的？'],
    ['Fi 内倾情感',/我(?:很|最|真|更)?(?:看重|在意|珍惜|重视)|对我很重要|我的底线|违心|真实想法|忠于自己/,'即使别人意见不同，你最想保留的原则是什么？']
  ]
}

// Keep original lines for verification, but avoid counting obvious quotations,
// third-person statements and negated words as the author's preferences.
function phrases(text:string){
  // Mask in place so the evidence can identify the *right* occurrence of a word.
  const mask=(s:string)=>' '.repeat(s.length)
  const clean=text.replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/gu,mask)
    .replace(/(?:对方|你|他|她|别人|朋友|同事|家人|妈妈|爸爸)(?:对我|跟我)?(?:说|问|告诉我|写道)[^，,。！？\n]*/gu,mask)
    .replace(/但是|不过|其实/gu,'，，')
  return Array.from(clean.matchAll(/[^，。！？；,!?;\n]+/gu),m=>({
    phrase:m[0].trim(),offset:m.index!+m[0].length-m[0].trimStart().length
  }))
}

function aboutOthers(prefix:string){
  return /^(?:然后|当时|后来|那天)?(?:我(?:的)?)?(?:对方|你|他|她|别人|朋友|同事|家人|妈妈?|爸爸?|哥哥|姐姐|妹妹|弟弟|伴侣|[男女]友|[男女]朋友|孩子)/.test(prefix)
    || /(?:让|替|怕|担心|希望|看到|知道|觉得|以为)(?:对方|你|他|她|朋友|家人|别人|大家)(?:们)?[^，。]*$/.test(prefix)
}
const negated=/(?:不再|没有|并不|不是|从不|不用|不太|并非|没|不)(?:很|太|怎么|那么|喜欢|觉得|感到|会|想过|想|自己|特别|有多|需要|再|要){0,3}$/

export function portrait(rows:HistoryItem[],lens:Lens){
  const prepared=rows.map(row=>({row,lines:row.parts.map(p=>({...p,phrases:phrases(p.text)}))}))
  const signals=rules[lens].map(([label,re,question],index)=>{
    const context=lens==='社会学'&&index<5
    const hits=prepared.flatMap(({row,lines})=>{
      for(const line of lines){
        for(const {phrase,offset} of line.phrases){
          const match=re.exec(phrase)
          if(!match)continue
          if(label==='朋友之间'&&/[男女]朋友/.test(phrase))continue
          const prefix=phrase.slice(0,match.index)
          if(!context&&(aboutOthers(prefix)||negated.test(prefix)))continue
          const at=offset+match.index
          if(line.text.slice(at,at+match[0].length)!==match[0])continue
          return [{key:row.key,kind:row.kind,part:line.label,text:line.text,word:match[0],at}]
        }
      }
      return []
    })
    return {label,question,hits}
  })
  const ranked=signals.filter(s=>s.hits.length).sort((a,b)=>b.hits.length-a.hits.length)
  const first=ranked[0]
  let note='这些文字还不足以看出这一面的线索。可以先从原话里找找，当时你是怎么想、怎么做的。'
  let question=first?.question
  if(first){
    const count=first.hits.length,solo=first.hits.filter(h=>h.kind==='solo').length
    const keys=new Set(first.hits.map(h=>h.key))
    const paired=ranked.slice(1).map(s=>({s,n:s.hits.filter(h=>keys.has(h.key)).length}))
      .sort((a,b)=>b.n-a.n)[0]
    note=count===1?'有一条记录提到「'+first.hits[0].word+'」，可以从「'+first.label+'」这个角度回看。':
      count+' 条记录里都能读到「'+first.label+'」的线索。'
    if(solo&&count>solo)note+='其中单人 '+solo+' 条，双人 '+(count-solo)+' 条。'
    if(paired?.n){
      note+='有 '+paired.n+' 条也提到「'+paired.s.label+'」。'
      if(lens==='社会学'&&signals.indexOf(first)<5){
        question=signals.indexOf(paired.s)<5?'这两个场合对你的要求，有没有互相冲突的地方？':paired.s.question
      }
      if(lens==='心理学'&&signals.indexOf(first)<4){
        if(paired.s===signals[5])question='回到那一刻，你写下的需要，后来有没有说给对方听？'
        if(paired.s===signals[6])question='确认情况以后，你当时的感受有没有变化？'
      }
    }else if(ranked[1])note+='另有 '+ranked[1].hits.length+' 条写到「'+ranked[1].label+'」，可以对照当时的情境。'
    if(lens==='MBTI'){
      const i=signals.indexOf(first),other=signals[i%2===0?i+1:i-1]
      if(other.hits.length)note='「'+first.label+'」和「'+other.label+'」都有原话依据。可以对照两种做法各自出现的场合。'
    }
  }
  // Compare episodes only when both contexts have evidence. Absence of a
  // phrase in a journal is not evidence of a difference in personality.
  const examples=(['solo','duo'] as const).flatMap(kind=>{
    const hit=ranked.map(s=>({label:s.label,hits:s.hits.filter(h=>h.kind===kind)}))
      .filter(s=>s.hits.length).sort((a,b)=>b.hits.length-a.hits.length)[0]
    if(!hit)return []
    const example=hit.hits[0]
    return [{...example,label:hit.label,count:hit.hits.length}]
  })
  return {signals,note,question,examples:examples.length===2?examples:[]}
}
