import {useState} from 'react'
import {ChevronRight,RotateCcw} from 'lucide-react'
import {ChoiceDeck} from './ChoiceDeck'
import {VisitScene} from './VisitScene'
import {live,move} from './connected'
import {names,other,uid,type Props,type Role} from './shared'
import {riddles,type Visit} from './visits'
import {Panel} from './ui'
import {feedback} from './sound'

const motifs=[
 ['walk','tea','music'],['flower','moon','tea'],['water','home','guide-memory'],['letter','guide-together','gift']
]
type Pick={choice:string;guess:string;phase:'self'|'guess'|'review'}
const empty:Pick={choice:'',guess:'',phase:'self'}

export function GardenGame({role,go,toast,switchRole,active,history}:Props&{active?:Visit;history:Visit[]}){
 const peer=other(role)
 const account=live().member
 const mine=active?.from===role
 const done=!!active?.response
 const [nextRound]=useState(()=>((history[0]?.round??-1)+1)%riddles.length)
 const round=active?.round??nextRound
 const [question,...titles]=riddles[round]
 const storage='lingyu.guess.'+role+'.'+(active?.id??'new')+'.'+round
 const [pick,setPick]=useState<Pick>(()=>{
  if(!account){try{return JSON.parse(sessionStorage.getItem(storage)||'null')||empty}catch{}}
  return empty
 })
 const [ask,confirm]=useState(false)
 const [sent,wait]=useState(false)
 function edit(next:Pick){
  setPick(next)
  if(!account){try{sessionStorage.setItem(storage,JSON.stringify(next))}catch{}}
 }
 const back=()=>go('visits')
 const ready=pick.choice!==''&&pick.guess!==''
 function submit(){
  if(!ready||sent&&live().pending)return
  try{
   const id=active?.id||uid()
   const ok=move(role,{action:active?'respond':'start',id,kind:'game',round,option:Number(pick.choice),guess:Number(pick.guess)})
   if(!ok)return
   if(!account){try{sessionStorage.removeItem(storage)}catch{}}
   wait(true)
   feedback(active?'reveal':'paper')
   // A pending round may be opened from the generic game entrance.
   // Keep that round in the route when it stops being pending.
   go('visits',id)
  }catch(e){toast((e as Error).message)}
 }
 const myHit=active?.guess===active?.other
 const peerHit=active?.otherGuess===active?.option
 const reveal=(r:Role,choice:number,guess:number,hit:boolean)=><article key={r} className="visit-reply">
  <small>{names[r]}选的是</small><strong>{titles[choice]}</strong>
  <p>猜{names[other(r)]}会选「{titles[guess]}」</p>
  <em>{hit?'猜中了':'原来你喜欢另一张'}</em>
 </article>
 const waiting=!!active&&!done&&mine
 const guessing=pick.phase==='guess'
 const reviewing=pick.phase==='review'&&ready
 const hint=waiting?'心意已经封好':done?'两张心意，一起翻开':reviewing?'封好之前，再看一眼':guessing?'再猜猜'+names[peer]+'的选择':'先选自己的心意牌'
 return <Panel title="猜你会选哪张" sub={hint} back={back} className="visit game">
  <VisitScene view="game" lit={done} petals={done&&(myHit||peerHit)}/>
  <h3>{question}</h3>
  {done&&active?<div className="game-finish">
   <div className="visit-replies">
    {reveal(active.from,active.option!,active.guess!,myHit)}
    {reveal(other(active.from),active.other!,active.otherGuess!,peerHit)}
   </div>
   <p className="visit-echo">{myHit&&peerHit?'两个人都猜中了。一起收下这阵花雨吧。':'有点意外？可以问问，哪一点让你选了那张牌。'}</p>
   <div className="actions">
    <button className="btn primary" onClick={()=>go('visits','game~new')}>再来一局</button>
    {(!myHit||!peerHit)&&<button className="btn" onClick={()=>go('letters','ask-'+active.id)}>问一句原因</button>}
    <button className="btn ghost" onClick={back}>回游园</button>
   </div>
  </div>:waiting?<div className="visit-preview">
    <p>等{names[peer]}选好，两个人的牌会一起翻开。回到游园还能接着玩。</p>
    <div className="actions">
     {!account&&<button className="btn primary give-device" onClick={switchRole}>把手机交给{names[peer]}</button>}
     <button className="btn" onClick={back}>回园等候</button>
     {ask?<button className="btn ghost" onClick={()=>{if(move(role,{action:'cancel',id:active!.id}))back()}}>确认收回</button>:
      <button className="btn ghost" onClick={()=>confirm(true)}>收回邀请</button>}
    </div>
  </div>:reviewing?<div className="visit-preview">
   <article className="visit-reply">
    <strong>我想选「{titles[Number(pick.choice)]}」</strong>
    <p>我猜{names[peer]}会选「{titles[Number(pick.guess)]}」</p>
   </article>
   <small>只有两人都确认后，才会同时看到选择和猜测。</small>
   <div className="actions">
    <button className="btn primary" disabled={sent&&!!live().pending} onClick={submit}>{active?'确认我的选择':'确认并邀请'}</button>
    <button className="btn" onClick={()=>edit({...pick,phase:'self'})}>重新选牌</button>
   </div>
  </div>:<>
   <div className="guess-deck">
    <ChoiceDeck key={pick.phase} label={hint} value={guessing?pick.guess:pick.choice}
      options={titles.map((title,i)=>({title,id:String(i),art:motifs[round][i],text:(guessing?'我猜'+names[peer]+'会选':'我想选')+'「'+title+'」。'}))}
      onSelect={id=>edit({...pick,[guessing?'guess':'choice']:id})}/>
   </div>
   <div className="actions">
    <button className="btn primary" disabled={(guessing?pick.guess:pick.choice)===''} onClick={()=>edit({...pick,phase:guessing?'review':'guess'})}>{guessing?'看看两张牌':'猜对方的心意'}<ChevronRight size={16}/></button>
    {guessing&&<button className="btn ghost" onClick={()=>edit({...pick,phase:'self'})}><RotateCcw size={15}/>换我的牌</button>}
    {active&&<button className="btn ghost" onClick={back}>稍后再玩</button>}
   </div>
  </>}
  {!!history.length&&<details className="game-past"><summary>往日花亭</summary>
   {history.map(v=><button className="visit-row" key={v.id} onClick={()=>go('visits',v.id)}>
    <span>{riddles[v.round!][0]}</span><span>{v.response?'已揭晓':v.from===role?'等对方':'等你'}<ChevronRight size={16}/></span>
   </button>)}
  </details>}
 </Panel>
}

