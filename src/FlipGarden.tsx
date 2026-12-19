import {useEffect,useState,type ReactNode} from 'react'
import {ChevronLeft,ArrowRight,ArrowLeftRight,Feather} from 'lucide-react'
import {type Props,names,other,type Role} from './shared'
import {useLive} from './connected'
import {useDuets,type Duet,type Answer,type Slot} from './duets'
import {media} from './media'
import {feedback} from './sound'
import {DailyCards,dailyOptions,PeachBack,TwinCards} from './TurnCards'
import {CardRound,Waiting,Write,cardNames} from './FlipRound'
import './flip.css'

const question='难得一起空出半天，你想怎么过？'
const exampleOther={label:'小店喝茶',text:'今天有点累，想挨着你坐一会儿，不说话也好。'}
const tryKey='lingyu.sample.daily.v1'
const titles=['沿河走走','小店喝茶','窝着听歌']
const namesFor=(role:Role)=>({me:names[role],them:names[other(role)]})
function readExample(){
 try{const v=localStorage.getItem(tryKey);return v!==null&&titles[Number(v)]?Number(v):null}catch{return null}
}
type LinkRow=[string,string,()=>void,string?]
function List({rows}:{rows:LinkRow[]}){
 return <div className="ft-links">{rows.map(([name,image,click,note],i)=><button key={i} className={'ft-picture'+(name==='新手指南'?' hb-home':'')} onClick={()=>{feedback('paper');click()}}>
  <img alt="" src={media('./art/'+image+'.webp')}/><strong>{name}</strong>{note&&<small>{note}</small>}
 </button>)}</div>
}
export function Frame({p,back,children,top='',demo=false,exchange=false,variant='',corner}:{
 p:Props;back:()=>void;children:ReactNode;top?:string;demo?:boolean;exchange?:boolean;variant?:string;corner?:ReactNode
}){
 const {member}=useLive()
 return <main className={'ft-frame '+variant}>
  <div className="ft-bar">
   <button className="ft-back" onClick={back}><ChevronLeft size={18}/>返回</button>
   <h1 className="ft-bar-title">{demo?<>{variant==='ft-round'&&<span>周五改约 · </span>}体验示例，对方为预设回答</>:top}</h1>
   {corner??(exchange&&!member?<button className="ft-give" onClick={p.switchRole}><ArrowLeftRight size={15}/>交给{names[other(p.role)]}</button>:
    <button className="ft-menu" aria-label="园中菜单" onClick={()=>p.id==='menu'?p.go('home'):p.go('flip','menu')}>园</button>)}
  </div>
  {children}
 </main>
}
function Daily({p,round}:{p:Props;round?:Duet}){
 const sample=!round
 const {act}=useDuets(p.role)
 const view=round?.cards[0]
 const [preview,choose]=useState<number|null>(null)
 const [chosen,reveal]=useState<number|null>(p.id==='revisit'?readExample():null)
 const own=sample?(chosen!==null?dailyOptions[chosen]:null):view?.mine?.shared?view.mine:null
 const peer=sample?exampleOther:view?.peer
 const home=()=>p.go('home')
 const close=()=>{if(sample){reveal(null);choose(null)}else home()}
 const back=()=>{if(preview!==null&&!own)choose(null);else home()}
 useEffect(()=>{if(round&&view?.unread)act(round.id,{type:'seen',index:0})},[round?.id,view?.unread,act])
 useEffect(()=>{if(own&&peer)feedback('reveal')},[!!own,!!peer])
 function confirm(){
  if(preview===null)return
  if(round)act(round.id,{type:'share',index:0,...dailyOptions[preview]})
  else{reveal(preview);try{localStorage.setItem(tryKey,String(preview))}catch{}}
  choose(null)
 }
 return <Frame p={p} back={back} demo={sample} top={'桥边抽题 · '+names[p.role]} exchange={!sample} variant="ft-day">
  <div className="ft-scroll">
   {!own?<DailyCards real={!sample} preview={preview} onPreview={choose} onConfirm={confirm}/>:
    <article className="ft-reveal">
     <h1>{question}</h1>
     {peer?<TwinCards mine={own} peer={peer} {...(sample?{me:'小满',them:'云舟'}:namesFor(p.role))} role={sample?'a':p.role} onClose={close}/>:
      <Waiting mine={own} role={p.role} onClose={home}/>}
     <div className="ft-actions">
      {peer&&<button className="btn primary" onClick={()=>p.go('flip','start')}>聊聊我们那次 <ArrowRight size={16}/></button>}
      {sample?<button className="btn" onClick={()=>p.go('flip','friday')}>试读周五改约</button>:<button className="btn" onClick={()=>act(round.id,{type:'withdraw',index:0})}>撤回我的牌</button>}
      <button className="ft-plain" onClick={home}>{sample?'结束体验':'回到桥边'}</button>
     </div>
    </article>}
  </div>
 </Frame>
}

function Invite({p}:{p:Props}){
 const {member}=useLive()
 const {create}=useDuets(p.role)
 const key='lingyu.pending-title.'+(member?member.uid+':'+member.room:p.role)
 const [title,set]=useState(()=>{try{return sessionStorage.getItem(key)||''}catch{return ''}})
 function change(v:string){set(v);try{sessionStorage.setItem(key,v)}catch{}}
 function begin(){
  if(member&&!member.room){p.go('connect');return}
  const id=create('read',title)
  if(id){change('');feedback('paper');p.go('flip',id)}
 }
 return <Frame p={p} top="桃花共读" back={()=>p.go('home')}>
  <div className="ft-scroll"><section className="ft-paper ft-invite">
   <Feather size={24} strokeWidth={1.3}/><h1>想一起聊哪件小事？</h1>
   <Write value={title} change={change} max={100} label="共同题目" placeholder="给这件事起个名字"/>
   <p>只有题目会先让{names[other(p.role)]}看见。四张牌，各自决定要不要翻开。</p>
   <div className="ft-actions">
    <button className="btn primary" disabled={!title.trim()} onClick={begin}>{member?(member.room?'邀请'+member.peer:'去结伴'):'开启同机共读'}</button>
    <button className="btn" onClick={()=>p.go('flip','friday')}>试读周五改约</button>
   </div>
   {!member&&<small>本机双角色演示，共用浏览器。<button className="ft-plain" onClick={()=>p.go('connect')}>两台手机怎么用</button></small>}
  </section></div>
 </Frame>
}

export default function FlipGarden(p:Props){
 const {go,page,id,role}=p
 const {member}=useLive()
 const {rounds,create}=useDuets(role)
 const jump=(key:string)=>go('flip',key)
 const home=()=>go('home')
 const daily=()=>{const id=create('daily',question);if(id)jump(id)}
 const goRound=(d:Duet,i?:number)=>jump(d.id+(d.kind==='read'&&i!==undefined?'~'+i:''))
 const [path,num]=id?.split('~')||[]
 const active=rounds.find(r=>r.id===path)
 const index=num&&/^[0-3]$/.test(num)?Number(num):null
 const upcoming=rounds.find(r=>r.cards.some(c=>c.unread))||rounds.find(r=>r.author!==role&&r.cards.every(c=>!c.mine))
 const paired=!!member?.room
 const tried=readExample()!==null
 function enter(){
  feedback('paper')
  if(upcoming){
   const i=upcoming.cards.findIndex(s=>s.unread)
   goRound(upcoming,i>=0?i:undefined)
  }else if(paired)daily()
  else jump('try')
 }
 if(page==='home')return <main className="ft-first">
  <div className="ft-shores" aria-hidden="true"/>
  <span className="ft-name"><img src={media('./mark.svg')} alt="" width="34" height="34"/>灵语桥</span>
  <button aria-label="园中菜单" className="ft-menu" onClick={()=>jump('menu')}>园</button>
  <button className="ft-entry" aria-label={upcoming?'翻开未读回应':paired?'和对方抽题':'翻张牌，开始体验'} onClick={enter}>
   <PeachBack/>{upcoming&&<i aria-hidden="true"/>}
  </button>
  <div className="ft-writing">
   <h1>不用猜，一起翻张牌。</h1>
   {(paired||tried||!!rounds.length)&&<button className="ft-plain" onClick={()=>jump('start')}>聊件真事 <ArrowRight size={16}/></button>}
  </div>
 </main>
 if(path==='try'||path==='revisit'||active?.kind==='daily')return <Daily p={p} round={active}/>
 if(path==='start')return <Invite p={p}/>
 if(path==='friday'||active)return <CardRound p={p} round={active} initial={index}/>
 const history=path==='rounds',old=path==='treasures',profile=path==='profile'
 const sample=readExample()
 const list=(old?rounds.filter(r=>r.light?.accepted):rounds)
 const toCards=(r:Duet):LinkRow=>[old?r.light!.text:r.title,r.kind==='daily'?'guide-daily':old?'guide-lights':'guide-sharing',
  ()=>{const i=r.cards.findIndex(c=>c.unread);goRound(r,old?3:i<0?undefined:i)},
  r.cards.some(c=>c.unread)?'有回应':r.kind==='daily'?(r.cards[0].peer?'已揭晓':'桥边抽题'):r.cards.filter(c=>c.peer).length+' / 4 已揭晓']
 const rows:LinkRow[]=history?[
  ['聊件真事','guide-sharing',()=>jump('start')],['桥边抽题','guide-daily',daily],
  ...list.map(toCards),['以往的共读','guide-start',()=>go('read')],['以往的抽题','guide-solo',()=>go('daily')]
 ]:old?[
  ['桥灯','guide-lights',()=>go('lights')],['拾景相册','guide-memory',()=>go('album')],['西窗传笺','guide-sharing',()=>go('letters')],...list.map(toCards)
 ]:profile?[
  ['观心','guide-solo',()=>go('solo')],['自卷','guide-profile',()=>go('profile')],['园中回音','guide-memory',()=>go('echoes')],['两人同游','guide-together',()=>go('connect')],['设置','guide-start',()=>go('settings'),'昵称与乐声']
 ]:[
  ['桥边抽题','guide-daily',daily],['桃花共读','guide-sharing',()=>jump('start')],['我的牌局','guide-lights',()=>jump('rounds'),rounds.length?rounds.length+' 轮':'查看记录'],
  ['园中旧物','guide-memory',()=>jump('treasures')],['游园','guide-visits',()=>go('visits')],['个人页','guide-profile',()=>jump('profile'),names[role]],
  ['新手指南','guide-start',()=>go('guide')],['周五改约','guide-solo',()=>jump('friday'),'体验示例'],['翻牌示例','guide-together',()=>jump('try'),sample===null?'试一局':'再来一局']
 ]
 return <Frame p={p} top={history?'我的牌局':old?'园中旧物':profile?'个人页':'灵语桥'} exchange back={path==='menu'?home:()=>jump('menu')}>
  <div className="ft-scroll"><div className="ft-directory">
   <List rows={rows}/>
   <div className="ft-actions">
    {!member&&<small>本机双角色演示 · {names[role]}</small>}
    {path==='menu'&&<><button className="ft-plain" onClick={()=>go('settings')}>设置</button>
     <button className="ft-plain" onClick={()=>go('connect')}>两人同游</button>
     <button className="ft-plain" onClick={()=>go('classic')}>旧园子</button>
     {tried&&<button className="ft-plain" onClick={()=>jump('revisit')}>上次示例</button>}</>}
    <button className="ft-plain" onClick={home}>回到桥边</button>
   </div>
  </div></div>
 </Frame>
}
