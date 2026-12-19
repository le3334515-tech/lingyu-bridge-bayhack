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
type Rule=[label:string,phrase:RegExp,question:string,step:string]
const rules:Record<Lens,Rule[]>={
  心理学:[
    ['担心与紧张',/担心|害怕|焦虑|忐忑|紧张|不安|有点慌|心里没底|怕.{0,6}(?:错过|让|给|显得|来不及|打扰|迟到|误会|失去)/,'当时最怕发生什么？后来有哪些细节支持或改变了这个想法？',
      '在纸上分两栏写「我担心会发生的事」和「已经发生的事」，圈出还需要确认的一点。'],
    ['失落与委屈',/失落|失望|难过|伤心|委屈|沮丧|心酸|心里.{0,3}难受|心里.{0,3}不好受/,'这份失落背后，你最希望对方知道哪件事？',
      '把原先期待的回应和实际得到的回应各写一句，挑出你最想让对方知道的那个差别。'],
    ['生气与不满',/生气|恼火|愤怒|气愤|不满|烦躁|有点烦|火大|气死我了/,'哪一刻让你觉得不舒服？你希望下一次有什么不同？',
      '用「刚才发生了……，下次能不能……」重说一遍，把后半句换成对方能做的具体动作。'],
    ['安心与喜悦',/开心|高兴|欣喜|幸福|放松|安心|踏实|松了口气|感动/,'当时发生了什么，让这件事变得好了一点？',
      '记下一件让你觉得舒服的小事。下次谈起时，具体告诉对方哪一个举动帮到了你。'],
    ['推测原因',/我以为|我猜|我觉得.{0,4}(?:你|对方|[他她])|或许|是不是|可能是/,'把你亲眼见到的和猜到的分开，还有哪种解释也说得通？',
      '试着用「我看到……，我理解成了……，是这个意思吗？」核对一次，给对方留出解释的机会。'],
    ['说出需要',/我(?:很|还是|其实|也)?(?:希望|需要|盼着|期待|想要)|想让对方知道|对我很重要/,'如果只提一个具体请求，你会怎么说？',
      '把愿望写成一个对方可以答应、拒绝或另提方案的请求，带上具体的时间和做法。'],
    ['主动确认',/直接问|问清|先问|问一问|问一下|确认(?:一下|时间|分工)|提前确认|核实|问了|商量|说清楚/,'问过以后，你对这件事的理解发生了哪些变化？',
      '把提问前的猜测和得到的回答各写一句。还没得到回应的部分，先留空。'],
    ['留点时间',/先缓|静一静|静静|等一等|先等等|先不说|先冷静|想一想再|晚点再|独自消化|让我缓缓|自己待会/,'停一停之后，你还想继续说什么？',
      '下次想暂停时，说出一个愿意再聊的时间。到时回看，哪些话仍然值得说出口。']
  ],
  社会学:[
    ['工作场合',/同事|上司|领导|客户|同组|项目|加班|交稿|工作|开会|会议|排班/,'工作中的时间或分工要求，影响了你怎么开口吗？',
      '写下已经明确的交付时间和负责人，再核对一次哪些事只是你以为需要自己做。'],
    ['家人之间',/父母|家人|爸爸|妈妈|家里人|兄弟姐妹|孩子|长辈|亲戚/,'家里通常由谁来协调？这一次，你想怎样分担？',
      '挑一件家里习惯由同一个人做的事，看看谁在提醒、谁在动手，再商量一次能否轮换。'],
    ['朋友之间',/朋友|好友|闺蜜|发小|室友/,'和朋友相处时，有哪些默认的约定值得说清楚？',
      '把默认的约定说出来，例如「如果临时有变化，我们提前多久告诉彼此合适？」'],
    ['亲密关系',/伴侣|爱人|恋人|对象|约会|男友|女友|[男女]朋友|丈夫|妻子|恋爱/,'这段关系里，你们对同一件事的期待是否说开了？',
      '请彼此各说一句「我当时以为我们已经说好了……」，再把有出入的地方重新约定。'],
    ['学习场合',/同学|老师|小组作业|考试|课堂|课程|导师|学校/,'在这次合作里，彼此分别负责什么？',
      '把任务拆成「谁先做、交给谁、何时核对」三步，找出还没有说好的那一步。'],
    ['角色与责任',/应当|应该|不得不|必须|轮到我|责任|职责|负责|分工|截止|赶不上|来不及|都得我|我来做|交给我|我来安排/,'这是谁的要求？哪些责任可以重新分配？',
      '在每个「应该」旁边标出要求来自谁。选一件还没说定的事，问问是否能换种分工。'],
    ['顾及他人',/添麻烦|为难|体谅|照顾.{0,5}感受|顾及|留.{0,4}余地|不好意思|怕.{0,5}打扰|给.{0,5}面子/,'为对方留余地时，你自己的安排有没有被听见？',
      '把你为对方调整的事写下来，也补一句自己的限制，例如「我能配合到这个时间」。'],
    ['协商与边界',/一起商量|一起决定|轮流|各自|分担|拒绝|说不(?!定|清|通|出)|底线|没法答应|不方便|我的时间|自己的安排|听你的|你来定|谁来定|各退一步/,'哪一部分可以一起商量，哪一部分需要自己决定？',
      '各写一件可以商量的事和一件希望自己决定的事，先从双方都能调整的地方谈起。']
  ],
  MBTI:[
    ['E · 交流中整理',/边(?:说|聊)边想|聊一聊|找.{0,5}(?:聊聊|人聊|商量)|一起讨论|一起商量|说出来才|聊完才|越聊越清楚/,'你会在交谈中慢慢想清楚，还是先自己想好？',
      '聊之前先记一句初步想法，聊完再写一句。看看哪句话帮你发现了原来没想到的选项。'],
    ['I · 独自整理',/独处|独自|自己想|自己先想|一个人(?:静|待|想|消化)|安静的地方|静一静|静静|想清楚再|想好再说|自己消化/,'独处之后再开口，和边说边想有什么不同？',
      '给自己几分钟写下最想说的一句话，讲给对方听后，再看哪里需要补充。'],
    ['S · 具体细节',/实际情况|亲眼|看到|听到|看见|听见|具体|细节|几点|上次|以前|当时的时间|原话|核对时间/,'做判断时，你先看具体经过，还是先想背后的联系？',
      '挑出一处具体细节，试着把它换成另一种情况，再看你是否还会作出同样的选择。'],
    ['N · 联系与可能',/可能性|另一种|也许|联想|意味着|预感|想象|规律|说不定|还有别的|换个角度|另一(?:个|条)办法|好几种/,'哪些细节让你想到其他可能？',
      '列出两个可能的解释，为每个解释各找一条能核实的细节。'],
    ['T · 逻辑与标准',/逻辑|原则|标准|证据|效率|分析|利弊|权衡|成本|合理性|公平|讲道理|有没有道理|划不划算|算了算/,'这个标准放在不同的人身上，你会怎样使用？',
      '用同一个标准比较两个方案，再把双方的位置换过来，看标准是否仍然合适。'],
    ['F · 价值与感受',/感受|在意|体谅|为难|看重|重视|对我很重要|违心|顾及|添麻烦|怕.{0,5}(?:伤心|难过|打扰)|换位思考/,'这次决定中，你在意谁的感受、哪种价值？',
      '给两个方案各补一句「这样做，谁会受到什么影响」。拿不准的感受可以直接问本人。'],
    ['J · 提前安排',/计划|提前|截止|敲定|确认时间|确定时间|早点确定|列出|安排好|先定(?:好|下|个)|先把.{1,8}定下|定个时间|列(?:了|个)?清单/,'早点定下来和多留些余地，何时各有帮助？',
      '在计划中圈出最需要先确定的一项，给其他部分留一次调整机会，看看是否更容易推进。'],
    ['P · 保留选择',/到时(?:候)?再|再看看|随机应变|临时决定|留.{0,4}余地|先试试|灵活|看情况|都可以再改|走一步看一步|随时调整|看着办/,'留有余地时，哪些事情仍需要提前说好？',
      '先保留两个可行方案，约好最晚什么时候决定，以及到时根据什么来选。']
  ],
  荣格八维:[
    ['Se 外倾感觉',/亲眼|眼前|当场|我(?:刚刚?|当时)?(?:看到|听到|看见|听见)|注意到|当下看到|现场/,'你当下留意到的声音或动作，改变了什么？',
      '像回放一段画面那样，写下当时的一个动作或声音，再单独写出你给它的解释。'],
    ['Si 内倾感觉',/记得|上次|从前|以前|往常|以往|过去也|和之前|又一次|想起(?:来|了|当时)|跟过去一样/,'这次和过去的经历，有哪一点其实不同？',
      '把这次和你想起的那次并排写下，各找一个相同点和不同点，再看旧经验还能用多少。'],
    ['Ne 外倾直觉',/另一种|还有别的|也可以|不妨|也许可以|要不(?:然|咱|我|先|试)|或者|说不定|换个角度|好几种|换个办法/,'如果再多一个选项，还能怎么处理？',
      '多想一个和第一反应不同的解释，问一句能帮助分辨这两种解释的话。'],
    ['Ni 内倾直觉',/预感|规律|这意味着|一直觉得|长远看|隐约觉得|背后是|反复出现|这样下去|早晚会/,'有什么具体的例外，会改变你看到的规律？',
      '把预想的走向写成「如果……，我猜会……」。提前记下哪件事发生时，你会改变这个判断。'],
    ['Te 外倾思维',/排期|列出|截止|效率|分工|行动计划|安排好|提前确认|定个时间|先把.{1,8}定下|列(?:了|个)?清单|分成几步/,'把想法变成行动，最先能落实哪一步？',
      '选一个今天能完成的小步骤，写清谁来做、何时做，以及怎样知道已经做完。'],
    ['Ti 内倾思维',/逻辑|推理|矛盾|前提|理清|弄明白|想不通|说不通|想弄清|本质区别|前后不一|捋一捋|搞清楚原因/,'你的解释里，哪一个前提还需要核实？',
      '选出推断里最关键的一个词，试着用一个具体例子说明它，再找一个例外看看。'],
    ['Fe 外倾情感',/体谅|顾及|怕.{0,6}(?:打扰|伤心|难过)|照顾.{0,5}感受|大家都(?:能接受|舒服|满意)|对方为难|添麻烦|给.{0,5}留.{0,4}余地|换位思考/,'你顾及的这份感受，对方自己是怎么说的？',
      '把你猜到的感受改成一句询问，例如「刚才那样说，你听起来是什么感觉？」听完再决定怎么回应。'],
    ['Fi 内倾情感',/我(?:很|最|真|更|特别|挺|一直)?(?:看重|在意|珍惜|重视)|对我很重要|我的底线|违心|真实想法|忠于自己|过不了自己这关/,'即使别人意见不同，你最想保留的原则是什么？',
      '补完「即使做法可以换，我仍想保留……」，再想一个既守住这点、又便于沟通的做法。']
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

const prompts:Record<Lens,string>={
  心理学:'先写下发生了什么，再补一句「那一刻我感到……，我希望……」。把感受和愿望分开，看看哪一部分你还想告诉对方。',
  社会学:'可以补一句当时在和谁说话、谁在等谁回应。再回忆原先的约定，看看哪些事彼此说过，哪些只是自己以为。',
  MBTI:'可以写一次具体的选择。你先找人聊还是自己想？你注意到哪些信息，凭什么做决定，最后又怎样安排？四组偏好可以分别对照。',
  荣格八维:'可以补上一个让你改变想法的细节。你当时看到了什么，想起了什么，又是怎样理解它的？把最先冒出的念头和最后采取的行动分开写。'
}

// A direct question gives us words to reflect on, but supplies no evidence
// for a personality preference, cognitive function or the listener's intent.
function reflectOnQuestion(lens:Lens,quote:string){
  const anchor='「'+quote+'」'
  switch(lens){
    case '心理学':return {
      note:anchor+'问的是对方的想法。这句里还没说出你自己的感受。想弄清情况和想得到安慰时，都可能这样开口。',
      step:'在原来的问话前试着加一句「我有点……，想先确认……」，读一遍，看有没有更接近你的本意。',
      question:'问出口之前，你心里是什么感觉？你希望听到怎样的回答？'
    }
    case '社会学':return {
      note:anchor+'把话递给了对方。听取意见和请对方做决定，接下来需要的回应会不同。',
      step:'给原话各补一个结尾。「我想听听你的看法」和「这次你来定好吗」，哪一个更贴近当时的分工？',
      question:'当时你们各自能决定什么，哪些事需要一起商量？'
    }
    case 'MBTI':return {
      note:anchor+'可以从 E / I 这组偏好回看。单看一句提问，还分不出你在哪个环节理清了想法。',
      step:'分别写下开口前和聊完后的想法。看看交谈帮你发现了新选项，还是帮你确认了原来的判断。',
      question:'你是边聊边想清楚的，还是先自己想好再开口的？'
    }
    case '荣格八维':return {
      note:anchor+'可以沿着 Se（当下的细节）和 Ne（不同的可能）回想这次提问。',
      step:'先写一件当场能看到或听到的事，再给它想两种解释。找一句话，让对方有机会补上你没看到的部分。',
      question:'问这句之前，你听到了哪句话或看到了什么动作？它可能有哪些解释？'
    }
  }
}

function observation(lens:Lens,i:number,label:string,word:string){
  const anchor='「'+word+'」'
  switch(lens){
    case '心理学':
      return anchor+[
        '里可能有一件还没确定的事。先看看当时已知的情况，再看看自己最怕出现的结果。',
        '让人想回头看看原来的期待。事情没按预想发生，和自己的心意没被听见，带来的感受可能很像。',
        '值得放回当时的经过里看。让你介意的可能是事情本身，也可能是彼此谈这件事的方式。',
        '是个值得停留的时刻。可以回想一下，发生了什么变化，谁的哪句话或哪个动作对你有帮助。',
        '里有你对事情的解释。可以把这个猜想和亲眼见到的经过分开。',
        '点出了你想要的东西。接下来可以把它说成一件能做到的小事。',
        '提到了确认的动作。可以对照开口前的猜测和后来得到的信息。',
        '给回应留了一点时间。可以比较停下来前后的感受。'
      ][i]
    case '社会学':
      if(i<5)return '你提到'+anchor+'。'+[
        '工作里的时间安排往往牵动好几个人。可以看看谁能调整计划，谁需要等通知。',
        '在家里，一件事做得久了，大家可能就默认由同一个人负责。可以回忆最初是怎样分配的。',
        '朋友之间有些约定靠默契维持。换一次时间或地点，彼此默认的安排就可能显出差异。',
        '关系越熟悉，有些期待越容易被当作默契。可以找找哪些事双方确实谈过，哪些还没说出口。',
        '在学习或合作中，提出要求、分配任务、检查结果的可能是不同的人。可以看看你处在哪一环。'
      ][i]
      return anchor+[
        '牵涉到谁承担这件事。可以区分双方已经说好的分工和自己默认要做的部分。',
        '涉及相处时如何顾及别人。可以看看谁在为这件事调整自己的安排。',
        '涉及怎么分配决定权。可以看看谁提出选择，谁有机会拒绝。'
      ][i-5]
    case 'MBTI':
      return '从「'+['精力从何而来','留意哪些信息','如何做判断','怎样安排生活'][Math.floor(i/2)]+'」来看，'+anchor+'对应「'+label+'」。'+[
        '可以观察交谈前后，想法有没有变得清楚。','可以回想一个人思考时，你理顺了什么。',
        '可以看看哪个细节左右了选择。','可以看看你从经过中想到了什么可能。',
        '可以找出你衡量不同选项的标准。','可以找出决定背后你想照顾的人或在意的事。',
        '可以回看提前定下的部分给你带来了什么。','可以回看保留选择后，你根据什么调整了做法。'
      ][i]
    case '荣格八维':
      return '从「'+label+'」回看「'+word+'」，'+[
        '关注此刻能看到或听到的变化。','关注过去的经验怎样影响了这一次。','关注同一件事能引出哪些不同的可能。',
        '关注你怎样把多个细节连成一个判断。','关注怎样把决定拆成可以执行的步骤。','关注你的解释前后是否说得通。',
        '关注一次回应怎样影响彼此相处的气氛。','关注这次选择与你内心认同的价值是否一致。'
      ][i]
  }
}

export function portrait(rows:HistoryItem[],lens:Lens){
  const prepared=rows.map(row=>({row,lines:row.parts.map(p=>({...p,phrases:phrases(p.text)}))}))
  const signals=rules[lens].map(([label,re,question,step],index)=>{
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
    return {label,question,hits,step}
  })
  const ranked=signals.filter(s=>s.hits.length).sort((a,b)=>b.hits.length-a.hits.length)
  const first=ranked[0]
  let note=prompts[lens]
  let question=first?.question
  let step=first?.step
  if(!first){
    const inquiry=prepared.flatMap(p=>p.lines.flatMap(l=>l.phrases))
      .find(({phrase})=>/^(?:那|所以|到底)?(?:你|你们)?(?:到底|是)?(?:打算|想要|想|要|在)?(?:干嘛|干吗|干啥|做什么|做啥|怎么想的|怎么做|怎么办|什么意思|想什么|想啥)[啊呀呢吗嘛]*$/.test(phrase))
    if(inquiry){
      const reflection=reflectOnQuestion(lens,inquiry.phrase)
      note=reflection.note
      question=reflection.question
      step=reflection.step
    }
  }else{
    const count=first.hits.length,solo=first.hits.filter(h=>h.kind==='solo').length
    const keys=new Set(first.hits.map(h=>h.key))
    const paired=ranked.slice(1).map(s=>({s,shared:s.hits.filter(h=>keys.has(h.key))}))
      .sort((a,b)=>b.shared.length-a.shared.length)[0]
    // Quote two phrases from the same entry when suggesting a link between them.
    const second=paired?.shared[0]
    const example=first.hits.find(h=>h.key===second?.key)??first.hits[0]
    note=observation(lens,signals.indexOf(first),first.label,example.word)
    if(count>1)note+='共 '+count+' 条记录提到这一点。'
    if(solo&&count>solo)note+='其中单人 '+solo+' 条，双人 '+(count-solo)+' 条。'
    if(second){
      note+=(count===1?'同一条记录里': '其中有 '+paired.shared.length+' 条记录')+'还写到「'+second.word+'」，也可以从「'+paired.s.label+'」的角度回看。'
      if(lens==='社会学'&&signals.indexOf(first)<5){
        question=signals.indexOf(paired.s)<5?'这两个场合对你的要求，有没有互相冲突的地方？':paired.s.question
        if(signals.indexOf(paired.s)>=5)step=paired.s.step
      }
      if(lens==='心理学'&&signals.indexOf(first)<4){
        if(paired.s===signals[5])question='回到那一刻，你写下的需要，后来有没有说给对方听？'
        if(paired.s===signals[6])question='确认情况以后，你当时的感受有没有变化？'
        if(paired.s===signals[5]||paired.s===signals[6])step=paired.s.step
      }
    }else if(ranked[1])note+='另有 '+ranked[1].hits.length+' 条涉及「'+ranked[1].label+'」，比如「'+ranked[1].hits[0].word+'」。可以对照当时的情境。'
    if(lens==='MBTI'){
      const i=signals.indexOf(first),other=signals[i%2===0?i+1:i-1]
      if(other.hits.length)note='「'+first.hits[0].word+'」对应「'+first.label+'」，「'+other.hits[0].word+'」对应「'+other.label+'」。可以对照两种做法各自出现的场合。'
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
  return {signals,note,question,step,examples:examples.length===2?examples:[]}
}
