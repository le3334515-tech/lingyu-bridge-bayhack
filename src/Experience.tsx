import {useState} from 'react'
import {clauses,joinParts} from './Excerpt'
import {ArrowRight,Check,Flame,LockKeyhole,RotateCcw} from 'lucide-react'
import {Board,Finish,chapters} from './Journey'
import Handoff from './Handoff'
import {feedback,forgetMusic} from './sound'
import {markPractice} from './Handbook'
import Voice from './Voice'
import {names,other,type Props} from './shared'

export function Segments({text,confirm,back,label,practice=false}:{practice?:boolean;text:string;confirm:(value:string)=>void;back:()=>void;label:string}){
 const parts=clauses(text)
 const [taken,choose]=useState<number[]>([])
 const [edited,edit]=useState('')
 const [modify,adjust]=useState(false)
 const chosen=joinParts(parts,taken)
 const value=modify?edited:chosen
 return <div className="piece-choice">
  <h2>只分享你选中的话</h2>
  {practice&&<Cue step={label.includes('云舟')?2:3}>{modify?'只编辑给对方看的版本。':value?'核对下方预览。其他句子不会带过去。':'轻点一句来勾选，再点一次可以去掉。'}</Cue>}
  {!modify&&parts.map((part,i)=><button key={i} className="part" aria-pressed={taken.includes(i)} onClick={()=>{
   choose(taken.includes(i)?taken.filter(k=>k!==i):[...taken,i]);feedback('touch')
  }}><i>{taken.includes(i)&&<Check size={16}/>}</i><span>{part}</span></button>)}
  {modify?<textarea className="field" aria-label="将要分享的文字" value={edited} rows={3} onChange={e=>edit(e.target.value)} maxLength={600}/>:
   <div className="j-preview"><small>双方确认后可见</small>{value?<p>{value}</p>:<p className="muted">还没有选中内容</p>}</div>}
  <div className="actions">
   <button className="btn primary" disabled={!value.trim()} onClick={()=>confirm(value.trim())}>{label}</button>
   <button className="btn ghost" onClick={()=>{if(!modify)edit(chosen);adjust(!modify)}}>{modify?'重新勾选':'自己改写'}</button>
   <button className="btn ghost" onClick={back}>返回</button>
  </div>
 </div>
}
const example=['周五的晚饭改到周日，我回了句「都行」，其实有点失落。','我也想见你，想把周日整个晚上留给你。']
const demonstration=['小满','云舟']
export function Exchange({a,b,pair=demonstration}:{a:string;b:string;pair?:string[]}){
 return <div className="exchange">
  <div className="echo-rings" aria-hidden="true"><i/><i/></div>
  {[a,b].map((v,i)=><article key={i}><small>{pair[i]}</small><p>「{v}」</p></article>)}
 </div>
}
function Cue({step,children}:{step:number;children:string}){
 return <div className="hb-cue" role="status"><strong>练习 {step}/5</strong><span>{children}</span></div>
}
export default function Experience({go,id,role,practice=false}:Props&{practice?:boolean}){
 const pair=practice?demonstration:[names[role],names[other(role)]]
 const [phase,set]=useState<'begin'|'handoff'|'reply'|'both'|'end'>('begin')
 const [index,select]=useState(0)
 const [text,write]=useState('')
 const [memo,keep]=useState('')
 const [quoteA,saveA]=useState('')
 const [quoteB,saveB]=useState('')
 const [preview,show]=useState(false)
 const [round,session]=useState(0)
 const leave=()=>practice?go('guide',id==='cards'?'sharing':'start'):go('home')
 function turn(i:number){show(false);select(i)}
 function start(){
  set('begin');turn(0);write('');keep('');saveA('');saveB('');session(v=>v+1)
 }
 if(phase==='handoff')return <Handoff practice={practice} name={pair[1]} accept={()=>{set('reply');turn(1)}} cancel={leave}/>
 if(phase==='end')return <Finish practice={practice} onDone={leave} again={start} caption={practice?'练习完成':undefined} inscription={practice?'你已学会选句、换位和结灯。练习没有发给任何人。':text.trim()}/>
 const second=phase==='reply'
 const together=phase==='both'
 const input=(!index&&phase==='begin')||(index===1&&second)
 const next=second?1:0
 const hint=together?{aim:3,hint:'练习 · 点结灯'}:second?{aim:1,hint:'练习 · 点听潮'}:{aim:0,hint:'练习 · 点落子'}
 function light(){
  if(practice){markPractice();write('')}
  set('end');keep('');saveA('');saveB('')
 }
 function accept(value:string){
  write('');keep('');show(false)
  if(second){
   saveB(value);set('both');feedback('reveal')
  }else{
   forgetMusic();saveA(value);set('handoff')
   if(history.state?.lyqLeaf)history.replaceState(null,'',location.href)
  }
 }
 const prompt=second?'再来一次，你还会这样选吗？':'这件事是从哪一步开始的？'
 return <Board key={round} leave={leave} select={turn} index={index} intro={phase==='begin'&&id!=='cards'} startFilm={id==='film'&&phase==='begin'}
  practice={practice?hint:undefined} allowFilm={!practice&&phase==='begin'}
  tapDismiss={!input&&index!==2&&!(index===3&&together)}>
   <div className="one-thought">
    {input?preview?<Segments practice={practice} text={text} back={()=>show(false)} confirm={accept} label={second?'确认分享并揭晓':'确认分享，交给'+pair[1]}/>:<>
     <small className="quiet-lock"><LockKeyhole size={15}/>观心 · 仅{pair[next]}可见，退出即清空</small>
     <h2>{prompt}</h2>
     {practice&&<Cue step={second?3:1}>{text?'点「选择分享片段」，只选想说的。':second?'换云舟说一句，也可以用改约示例。':'点「用改约示例」，也可以自己写。'}</Cue>}
     <div className="voice-field"><textarea className="field" rows={3} value={text} maxLength={600} aria-label={prompt} placeholder={second?'我也想见你……':'写一句，或用语音说。'} onChange={e=>write(e.target.value)}/>
      <Voice label="观心" max={600} text={text} write={write}/></div>
     <div className="actions">
      <button className="btn primary" disabled={!text.trim()} onClick={()=>show(true)}>选择分享片段 <ArrowRight size={17}/></button>
      {!text&&<button className="btn" onClick={()=>write(example[next])}>用改约示例</button>}
     </div>
    </>:index===0?<><h2>{second?'先写你的版本':'这一件小事'}</h2>
     <p>{second?'两个人都确认后，才会看见彼此的原话。':quoteA}</p>
     <button className="btn primary" onClick={()=>turn(1)}>去听潮</button>
    </>:index===1?together?<><h2>两岸各一句</h2>{practice&&<Cue step={4}>看看两边各自的期待。可选「回看自己」，也可直接「一起结灯」。</Cue>}<Exchange a={quoteA} b={quoteB} pair={pair}/>
     <div className="actions"><button className="btn primary" onClick={()=>turn(3)}>一起结灯</button><button className="btn" onClick={()=>turn(2)}>回看自己</button></div></>:<>
     <h2>两个人，先各自写一句</h2><p>确认分享后，原话会在这里相遇。</p><button className="btn primary" onClick={()=>turn(0)}>从落子开始</button>
    </>:index===2?<><small className="quiet-lock"><LockKeyhole size={15}/>只给自己看 · 交接或退出后清空</small>
     <h2>{chapters[2].words[1]}</h2>
     {practice&&<Cue step={together?4:next?3:1}>{together?'这一页只给自己。可以留空，直接点「去结灯」。':second?'只留给云舟。写完或跳过后，点「回到听潮」。':'只留给小满。写完或跳过后，点「回到落子」。'}</Cue>}
     <div className="voice-field"><textarea className="field" rows={3} maxLength={600} aria-label="只给自己看的话" value={memo} placeholder="想不到也没关系。" onChange={e=>keep(e.target.value)}/><Voice label="寻根" text={memo} write={keep} max={600}/></div>
     <button className="btn" onClick={()=>turn(together?3:next)}>{together?'去结灯':second?'回到听潮':'回到落子'}</button>
    </>:together?<><h2>下次，我们想一起试试什么？</h2>
     {practice&&<Cue step={5}>{text?'点「点亮桥灯」，一起完成这次练习。':'试试「改约示例」，让下次做什么更具体。'}</Cue>}
     <div className="voice-field"><textarea className="field" aria-label="一起留一句话" value={text} maxLength={120} placeholder="一起留一句话，也可以直接点灯。" rows={2} onChange={e=>write(e.target.value)}/><Voice text={text} write={write} max={120} label="约定"/></div>
     <div className="actions"><button className="btn primary" onClick={light}><Flame size={18}/>点亮桥灯</button>
      <button className="btn ghost" onClick={()=>write(chapters[3].words[0])}><RotateCcw size={16}/>改约示例</button></div>
    </>:<><h2>等两句话相遇</h2><p>两个人都确认了，再回来点灯。</p>
     <button className="btn primary" onClick={()=>turn(next)}>{second?'去听潮':'从落子开始'}</button></>}
   </div>
 </Board>
}
