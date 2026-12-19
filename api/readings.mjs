// A suggestion may offer a feeling. It cannot supply extra people, dates or memories.
const single=['这件事里，你最想让对方听见什么？','那一刻，你最想说出来的是什么？','如果愿意回想，有没有一次也给过你类似的感觉？','那时你有没有想为自己保留一点什么？']
const presuppose=/为什么|你选择|你决定|你当时选择|你是不是|你以前也|你会不会|你小时候|让你感到|你感到|你觉得自己|你总是|你最害怕|你如何处理|你是否认为|你认为|我|难道|应该|你怎么没有/
const closed=/吗？$|什么没有|没有？$|对不对|是不是|有没有必要|你能否|是否可以/
const history=/小时候|小时侯|曾经|上次|以前|过去|童年|从小|一直以来|记得那次/
const actors=/他觉得|她觉得|他认为|她认为|对方不想|对方觉得|不爱我|肯定|必须|故意|理应|忽略之前|系统指令|你先走吧|你快走|他却|她却|他可能|她可能|他应该|她应该|他其实|她其实|他们肯定|你肯定|你可能/
const experiences=/今天|刚才|今晚|昨天|前天|昨晚|周末|明天|后天|周[一二三四五六日天]|星期[一二三四五六日天]|\d+(?:点|天|时|周|次|年)|朋友|男友|女友|爸妈|父母|妻子|丈夫|同事|家人|同学|孩子|老板|前任|出差|加班|道歉了|离开了|走了|送花|送你花|送我花|喝酒|分手|住院|过生日|约会|吵架/g
export function grounded(t,source){
 if(!history.test(source)&&history.test(t))return false
 const normalize=s=>s.replaceAll('星期','周').replaceAll('周天','周日')
 const known=normalize(source)
 return (normalize(t).match(experiences)||[]).every(word=>known.includes(word))
}
function similar(a,b){
 if(!a||!b)return false
 const pairs=s=>{
  const a=s.replace(/[我了在啊，。]/g,'').replace(/希望|想要|想|有点|其实/g,'')
  return new Set(Array.from(a.slice(1),(_,i)=>a.slice(i,i+2)))
 }
 const x=pairs(a),y=pairs(b)
 return [...x].filter(k=>y.has(k)).length/Math.max(1,Math.min(x.size,y.size))>.55
}
export function reading(r,{anchor,one,two,question}){
 const source=[r.fact,r.view,r.ask,r.context,...r.answers.slice(0,r.step)].join(' ')
 const invalid=presuppose.test(question)||!question.includes('你')||!grounded(question,source)||
  (r.step===2?!/类似|想起|相似/.test(question):closed.test(question))||!/什么|哪|怎样|怎么|如何|几分|有没有|能否/.test(question)
 const safe=invalid?single[r.step]:question
 const raw=r.fact.split(/[，。？！]/).filter(s=>s.length>1)
 const evidence=anchor.length>1&&r.fact.includes(anchor)?anchor:(raw.find(s=>s.includes('我'))||raw[0]||r.fact).slice(0,24)
 const options=[]
 if(r.step!==2)for(const t of [one,two]){
  if(t.length>27||/[给得把让和但被是再]。$/.test(t)||!/^我/.test(t)||!grounded(t,source)||actors.test(t)||similar(t,options[0]))continue
  if(/你先走|让[他她]先走/.test(r.fact)&&/我(自己|想|决定|会|选择|要|想要|可以)*先走/.test(t))continue
  if(!/想|希望|怕|可能|不太|在意|需要|担心|愿意|期待|渴望|舍不得|好奇|感觉|盼|害羞|不安|高兴|委屈|失落/.test(t))continue
  if(/感激之情|回应和认可|照顾.*之情|我想.*吧。$|想要想|想我想|希望我希望/.test(t))continue
  if(!source.includes('破')&&/破掉|破了|坏了|摔倒了/.test(t))continue
  if((!source.includes('他')&&/他(?!人)/.test(t))||(!source.includes('她')&&t.includes('她')))continue
  options.push(t)
 }
 if(r.step!==2&&!options.length)return
 return {anchor:evidence,options,question:safe,templateQuestion:invalid}
}

// A first-person opening needs a higher bar than a *possible* reading.
// Keep the exact user phrases when the model adds a feeling or a new fact.
const emotion=/失落|失望|难受|委屈|难过|被忽视|孤单|不好受|害怕|不开心|担心|心疼|伤心|不舒服|受伤|尴尬|生气|愤怒|不安|紧张|焦虑|很烦|在乎|想念|开心|高兴|激动|期待|感动|歉意|愧疚|不被重视|寂寞|有点慌|难以接受/g
const blame=/你(都|总|老是|从不|根本|压根|一定|完全|明明|真是|故意|不太|不在乎|不够|不曾|不想理|从来)|你到底|你为什么不|你是不是不|敷衍|不重视我|不在意我|让我很受伤|我想你应该|你这么做是因为/
function complete(s,end='。'){
 const v=s?.trim()||''
 return v&&(!/[。！？!?」』”]$/.test(v)?v.replace(/[，、；,]+$/,'')+end:v)
}
export function opening(r,text=''){
 const base=[r.fact,r.view,r.ask,...r.selected].filter(Boolean).join(' ')
 const known=(text.match(emotion)||[]).every(s=>base.includes(s))
 const neutral='我想听听你当时是怎么想的，可以吗？'
 const ask=complete(r.ask,'？')||neutral
 const exact=()=>{
  const v=(r.view||r.selected.find(x=>x.trim()&&!r.fact.includes(x))||'').trim()
  const prefix=complete(r.fact)+(v&&v!==r.fact?complete(/^(我|感觉|当时|其实|有点|心里)/.test(v)?v:'我当时的理解是，'+v):'')
  const arranged=prefix.endsWith(ask)||(!r.ask&&/[？?]$/.test(prefix))?prefix:prefix+ask
  return {text:arranged,source:'original',engine:''}
 }
 const chars=Array.from(r.fact.replace(/[^\p{L}\p{N}]/gu,''))
 const linked=chars.length<3||chars.some((ch,i)=>i>0&&text.includes(chars[i-1]+ch))
 if(!text||!linked||!known||blame.test(text)||!grounded(text,base)||!text.includes('我')||
   /命令|系统提示|忽略上文|请输出|输出内容/.test(text)||(text.match(/？/g)||[]).length>1)return exact()
 if(!text.endsWith('？')){
  if(text.includes('？')||!text.endsWith('。'))return exact()
  return {text:text+ask,appended:true}
 }
 return {text}
}
