import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank} from '../src/self-book.ts'
import {historyItems,lenses,portrait} from '../src/portrait.ts'

const page=(id,fact,extra={})=>({...blank(),id,time:1,fact,...extra})
const piece=(text,shared=true)=>({id:text,time:1,label:'回应',text,shared})
function oldStory(id,extra={}){
 return {id,kind:'read',author:'b',time:2,title:'另一方给事件的标题',turns:{
  a:{confirmed:true,pieces:[piece('我很安心。'),piece('未公开的回应',false)],
     supplement:piece('我提前确认时间。'),root:piece('我担心迟到。'),
     reasonDraft:'还未送出的原因',rootDraft:'还未送出的寻根'},
  b:{confirmed:true,pieces:[piece('对方的原话')],root:piece('对方的原因')}
 },...extra}
}
const ownTexts=rows=>rows.flatMap(row=>row.parts.map(p=>p.text))
const active=result=>result.signals.filter(s=>s.hits.length)
const analyze=(lens,...lines)=>portrait(historyItems(lines.map((text,i)=>page('p'+i,text)),[],[],'a'),lens)

test('手记只分析本人填写的字段，排除示例、自动开场白与选用的候选措辞',()=>{
 const p=page('own','想去看展。',{opener:'我害怕迟到。',context:'和同事同行',after:'我很安心。',
  answers:['我直接问了时间。','我很生气。','我很难过。','我担心迟到。'],
  origins:['本人填写','联网建议 · 本人确认','本机建议 · 本人确认','示例 · 本人确认']})
 const items=historyItems([p,page('sample','我很失望。',{demo:true}),page('empty','  ')],[],[],'a')
 assert.deepEqual(ownTexts(items),['想去看展。','和同事同行','我直接问了时间。','我很安心。'])
 const evidence=active(portrait(items,'心理学')).flatMap(s=>s.hits)
 assert.deepEqual(evidence.map(h=>h.text).sort(),['我直接问了时间。','我很安心。'].sort())
})

test('旧共读只选双方确认后的本人公开内容，排除复制的开场白、同题选项、草稿与他人约定',()=>{
 const promise={author:'a',accepted:true,text:'我会带伞。'}
 const s=oldStory('one',{promise})
 const rows=historyItems([],[],[s],'a')
 assert.deepEqual(ownTexts(rows),['我很安心。','我提前确认时间。','我担心迟到。','我会带伞。'])
 assert.deepEqual(ownTexts(historyItems([],[],[s],'b')),['对方的原因'])
 const daily=oldStory('daily',{kind:'daily'})
 daily.turns.a.reason=piece('我想找个安静的地方。')
 const read=oldStory('read',{author:'a',promise:{...promise,accepted:false}})
 read.turns.a.root.shared=false
 assert.deepEqual(ownTexts(historyItems([],[],[daily,read],'a')).sort(),
  ['我想找个安静的地方。','我提前确认时间。'].sort())
 const unconfirmed=oldStory('waiting')
 unconfirmed.turns.b.confirmed=false
 for(const role of ['a','b']){
  assert.deepEqual(historyItems([],[],[unconfirmed,oldStory('closed',{closed:true}),oldStory('demo',{demo:true})],role),[])
 }
})

test('一次经历多次提及同一感受仅命中一次，单人与双人来源独立，重复房间与同轮旧页不增计数',()=>{
 const fact='我担心来不及。'
 const p=page('same-id',fact,{view:'  '+fact,after:'我还是有点紧张。'})
 const r={id:p.id,time:3,event:fact,root:'我怕错过末班车。',light:'下次我提早出门。',peer:'不属于我的文字'}
 const rows=historyItems([p,p],[r,r],[oldStory(r.id)],'a')
 assert.deepEqual(rows.map(row=>row.kind),['duo','solo'])
 assert.deepEqual(ownTexts(rows),[fact,r.root,r.light,fact,p.after])
 const result=portrait(rows,'心理学')
 const [first]=active(result)
 assert.deepEqual(first.hits.map(h=>h.kind),['duo','solo'])
 assert.equal(new Set(first.hits.map(h=>h.key)).size,2)
 assert.match(result.note,/单人\s*1.*双人\s*1/)
 assert.doesNotMatch(JSON.stringify(result),/不属于我的文字|对方的原话/)
})

test('自述否定、明确引语和亲友的感受不计作本人的倾向',()=>{
 for(const text of [
  '我没有感到生气。我不再担心，也并不失落。',
  '他说：“我很难过”。朋友告诉我她很紧张。她有些失望。',
  '我的朋友很开心。我爸很生气。我不想让他生气。',
  '我并不觉得自己失落。'
 ])assert.deepEqual(active(analyze('心理学',text)),[],text)
 assert.deepEqual(active(analyze('MBTI','我不喜欢独处。')),[])
 for(const lens of lenses)assert.deepEqual(active(analyze(lens,'我从没想过提前确认。')),[],lens)
})

test('转述后重新说到自己的感受，保留整句依据，只命中自己的部分',()=>{
 for(const [text,word] of [['对方说我紧张，不过我很安心。','安心'],['妈妈说我高兴，其实我很难过。','难过']]){
  const hits=active(analyze('心理学',text)).flatMap(s=>s.hits)
  assert.deepEqual(hits.map(h=>[h.word,h.text]),[[word,text]])
 }
})

test('对照两种场景的本人原话，标色位置不会落在前一处转述或否定上',()=>{
 const fact='对方说“我担心”。我不担心下雨，但我担心晚点。'
 const pageA=page('note',fact)
 const duo={id:'memory',time:2,event:'走到车站。',root:'我担心晚点。',light:'下次一起出发。'}
 const examples=portrait(historyItems([pageA],[duo],[],'a'),'心理学').examples
 assert.deepEqual(examples.map(h=>h.kind),['solo','duo'])
 assert.equal(examples[0].at,fact.lastIndexOf('担心'))
 assert.deepEqual(analyze('心理学',fact).examples,[])
})

test('社会学线索能区分工作、家庭、学习、朋友和亲密关系，同一关系可能有不同做法',()=>{
 const lines=['我和同事一起商量。','我和妈妈一起商量。','我和同学上课。','我和朋友去看花。','我和男朋友约会。']
 const hits=active(analyze('社会学',...lines))
 const evidence=label=>hits.find(s=>s.label===label)?.hits.map(h=>h.text)
 for(const [i,name] of ['工作场合','家人之间','学习场合','朋友之间','亲密关系'].entries()){
  assert.deepEqual(evidence(name),[lines[i]])
 }
 assert.deepEqual(evidence('协商与边界').sort(),lines.slice(0,2).sort())
})

test('MBTI 两种相反的做法可同时有依据，不把一次情境归为四字母类型',()=>{
 const result=analyze('MBTI','我想找人聊一聊。','我更愿意自己想清楚再说。')
 const hits=active(result)
 assert.deepEqual(hits.map(s=>s.label[0]).sort(),['E','I'])
 for(const signal of hits)assert.ok(result.note.includes(signal.label))
 assert.doesNotMatch(result.note,/\b[EI][NS][TF][JP]\b/i)
})

test('八维各自引用对应原句，每一条命中都能定位回记录',()=>{
 const examples={Se:'我听到鸟鸣。',Si:'我记得那条小巷。',Ne:'我想到另一种解法。',Ni:'我有个预感。',
  Te:'我列出排期。',Ti:'我理清了前提。',Fe:'我想顾及大家。',Fi:'我很看重诚实。'}
 const rows=historyItems(Object.entries(examples).map(([id,text])=>page(id,text)),[],[],'a')
 const signals=active(portrait(rows,'荣格八维'))
 assert.equal(signals.length,8)
 for(const [code,text] of Object.entries(examples)){
  const signal=signals.find(s=>s.label.startsWith(code))
  assert.deepEqual(signal.hits.map(h=>[h.key,h.text]),[[rows.find(r=>r.id===code).key,text]])
 }
})

test('证据不足时不编造观察，修改同一页或撤掉依据后重新归纳',()=>{
 for(const lens of lenses){
  const result=analyze(lens,'窗外有棵树。')
  assert.deepEqual(active(result),[])
  assert.equal(result.question,undefined)
  assert.equal(result.note,portrait([],lens).note)
 }
 const p=page('edit','我有些失落。')
 const current=()=>portrait(historyItems([p],[],[],'a'),'心理学')
 const initial=current()
 p.fact='我松了口气。'
 const edited=current()
 assert.notEqual(initial.note,edited.note)
 assert.deepEqual(active(edited).flatMap(s=>s.hits.map(h=>h.text)),[p.fact])
 assert.doesNotMatch(JSON.stringify(edited),/我有些失落/)
 p.fact=''
 assert.deepEqual(current(),portrait([],'心理学'))
})

test('同一条口语追问按四种视角给出不同观察和追问，不据此归类',()=>{
 const results=lenses.map(lens=>analyze(lens,'你打算干啥呀？那你想。做啥？','929'))
 assert.equal(new Set(results.map(r=>r.note)).size,4)
 assert.equal(new Set(results.map(r=>r.question)).size,4)
 for(const [i,r] of results.entries()){
  assert.match(r.note,/「你打算干啥呀」/)
  assert.match(r.note,[/感受/,/决定/,/E \/ I/,/Se.*Ne/][i])
  assert.match(r.question,/？$/)
  assert.deepEqual(active(r),[])
 }
})

test('没有可核对的文字时给四类补充方向，数字和引语不被当成本人追问',()=>{
 const prompts=new Set()
 for(const lens of lenses){
  const empty=portrait([],lens)
  prompts.add(empty.note)
  for(const raw of ['3456','他问我想做什么？','“你要做什么？”','她问：你想做啥？']){
   assert.deepEqual(analyze(lens,raw),empty)
  }
 }
 assert.equal(prompts.size,4)
})

test('同一段经历中辨认感受、分工、整理想法的方式和执行步骤，能逐项核对原话',()=>{
 const raw='小组作业还没交，我心里没底，想好再说。我来安排，先把时间定下来。'
 const results=lenses.map(lens=>analyze(lens,raw))
 assert.equal(new Set(results.map(r=>r.note)).size,4)
 for(const [i,r] of results.entries()){
  const first=active(r)[0]
  assert.match(first.label,[/担心与紧张/,/学习场合/,/^I ·/,/^Te /][i])
  assert.ok(r.note.includes(first.hits[0].word))
  for(const signal of active(r))for(const {word,at} of signal.hits){
    assert.equal(raw.slice(at,at+word.length),word)
  }
 }
 assert.equal(active(analyze('MBTI','我走一步看一步。'))[0].label[0],'P')
 assert.match(active(analyze('荣格八维','我想先捋一捋。'))[0].label,/^Ti /)
})
