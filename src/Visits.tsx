import {useEffect,useState} from 'react'
import {ArrowRight,Check,ChevronRight,Heart,RotateCcw,Send} from 'lucide-react'
import {getVisits,live,move} from './connected'
import {type Props,names,other,uid} from './shared'
import {places,visibleVisits,type Move,type Visit} from './visits'
import {Panel} from './ui'
import Voice from './Voice'
import {feedback} from './sound'
import './visits.css'

const prompts=['今晚想怎么相伴？','想什么时候再说？','想谢谢对方的哪一件事？','下次见面，做什么？']
const empty=['补一句想法，或只选上面的方式。','想告诉对方的话，可以留空。','那天你把伞挪向我的时候……','有没有哪件小事，想一起做？']
const verbs=['把茶沏好','告诉对方','把玉佩送出','送出邀请']
const replies=['选好了，一起看','我愿意等你','收下这份心意','好，就这么约']
const status=(v:Visit,mine:boolean)=>v.finished?'已归来':v.response?({hearth:'茶已暖',boat:'已收到回应',jade:'已回礼',meet:'已约好'}[v.kind]):mine?'等对方回应':'等你回应'
function art(i:number,on:boolean){
 return <div className={'visit-pic place-'+i+(on?' lit':'')} aria-hidden="true"><i/><i/><i/></div>
}

export default function Visits(p:Props){
 const {id,go,role,toast,switchRole}=p
 const peer=other(role)
 const visits=visibleVisits(getVisits(),role)
 const active=visits.find(v=>v.id===id)
 const [key,source]=id?.split('~')||[]
 const at=places.findIndex(x=>x.id===(active?.kind||key))
 const place=places[at]
 const [pick,choose]=useState<number>()
 const [note,write]=useState('')
 const [when,time]=useState('')
 const [preview,look]=useState(false)
 const [confirm,ask]=useState<Move['action']>()
 const [now,tick]=useState(Date.now)
 useEffect(()=>{
  if(active?.kind!=='boat')return
  const timer=setInterval(()=>tick(Date.now()),30000)
  return ()=>clearInterval(timer)
 },[active?.id])
 const mine=active?.from===role
 const writing=!active||!mine&&!active.finished&&!active.response&&(active.kind!=='jade'||!!active.opened)
 const chooseOne=(!active||at===0)
 const value=pick===undefined?'':place.choices[pick]
 const valid=(!chooseOne||value)&&!!(active||at!==2||note.trim())&&!!(active||at!==3||when.trim())
 function act(event:Move){
  try{
   move(role,event)
   feedback(event.action==='cancel'||event.action==='unreply'?'paper':event.action==='start'?'touch':'reveal')
   if(event.action==='cancel'){go('visits');toast('已从两人园中收回')}
   if(event.action==='start'){go('visits',event.id);toast(verbs[at]+'了')}
   if(event.action==='respond'){look(false);write('');choose(undefined);toast('回应已放在这里')}
   ask(undefined)
  }catch(e){toast((e as Error).message)}
 }
 const list=(items:Visit[])=><div className="visit-list">{items.map(v=>{
  const i=places.findIndex(x=>x.id===v.kind)
  return <button className="visit-row" key={v.id} onClick={()=>go('visits',v.id)}>
   {art(i,!!v.response)}<span><strong>{places[i].title}</strong><small>{names[v.from]} · {new Date(v.time).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}</small></span>
   <span>{status(v,v.from===role)}<ChevronRight size={15}/></span>
  </button>
 })}</div>
 if(!place)return <Panel title="游园" sub="不赶时间，选个地方坐一坐。" className="visit" wide>
  <div className="places">{places.map((x,i)=>{
   const latest=visits.find(v=>v.kind===x.id&&!v.response&&!v.finished&&v.from===peer)
   return <button key={x.id} onClick={()=>go('visits',latest?.id||x.id)}>
    {art(i,!!latest)}<span><b>{x.title}</b>{latest?'有一份心意等你':x.tag}<ChevronRight size={17}/></span>
   </button>
  })}</div>
  <div className="actions around"><button className="btn" onClick={()=>go('letters')}>西窗传笺</button>
   <button className="btn" onClick={()=>go('album')}>同游拾景</button>
   <button className="btn" onClick={()=>go('lights')}>回望桥灯</button></div>
  {visits.length>0&&<><h3>留在园里的事</h3>{list(visits)}</>}
 </Panel>
 const article=(who:string,option?:number,text?:string)=><article className="visit-reply"><small>{who}</small>
  {option!=null&&<strong>{place.choices[option]}</strong>}{text&&<p>{text}</p>}</article>
 const held=active?.story&&p.stories.find(s=>s.id===active.story&&!s.closed)
 const minutes=active?Math.ceil((active.time+1800000-now)/60000):0
 const others=visits.filter(v=>v.kind===place.id&&v.id!==id)
 return <Panel title={place.title} sub={active?names[active.from]+' · '+status(active,mine):place.tag} className="visit" back={()=>{if(preview)look(false);else if(source)go('read',source);else go('visits')}}>
  {art(at,!!(active?.response||active?.finished))}
  {active&&<>
   {at===2&&!mine&&!active.opened?<button className="btn primary" onClick={()=>act({action:'open',id:active.id})}>解开绳结，看看心意</button>:
    at===0&&!mine&&!active.response?<p>{names[peer]}已经选好了，等你一起揭晓。</p>:
    <div className="visit-replies">
     {article(names[active.from],active.option,active.note)}
     {active.response&&article(names[other(active.from)],active.other,at===0&&active.response==='茶已暖'?'':active.response)}
    </div>}
   {at===0&&active.response&&<p className="visit-echo">{active.option===active.other?'今晚，刚好想做同一件事。':'两杯茶，两种心情。也可以轮流选。'}</p>}
   {at===1&&active.option===0&&!active.finished&&<p>{minutes>0?'约好在 '+minutes+' 分钟后再聊。':'到了约好的时间，准备好了再聊。'}</p>}
   {at===3&&<p className="visit-echo">{active.when}　{active.response?'已约好':'等待确认'}</p>}
   {!live().member&&mine&&!active.response&&!active.finished&&<button className="btn" onClick={switchRole}>把手机交给{names[peer]}</button>}
   <div className="actions">
    {mine&&at===1&&!active.finished&&<button className="btn primary" onClick={()=>act({action:'return',id:active.id})}>我回来了</button>}
    {at===1&&active.finished&&<button className="btn primary" onClick={()=>held?go(held.kind,held.id):go('read')}>接着读 <ArrowRight size={16}/></button>}
    {active.response&&at===3&&<><button className="btn primary" onClick={()=>go('album','new')}>给这次见面添一页</button>
    <button className="btn" onClick={()=>go('daily','new')}>一起抽题</button></>}
    {(mine||active.response)&&<button className="btn small ghost" onClick={()=>ask(mine?'cancel':'unreply')}><RotateCcw size={14}/>收回{mine?'这次邀请':'我的回应'}</button>}
    {!mine&&!active.response&&!active.finished&&<button className="btn ghost" onClick={()=>go('visits')}>稍后回应</button>}
   </div>
   {confirm&&<div className="visit-verify">{mine?'双方都将看不到这次互动及回应。':'只收回我的回应。'}
    <div className="actions"><button className="btn" onClick={()=>ask(undefined)}>取消</button><button className="btn primary" onClick={()=>act({action:confirm,id:active.id})}>确认收回</button></div></div>}
  </>}
  {writing&&(preview?<div className="visit-preview">
   <h3>{names[peer]}将看到</h3>{article(names[role],pick,note||(!active?'':replies[at]))}
   {when&&<p>{when}</p>}
   {at===0&&!active&&<small>双方都选好后才能看到。</small>}
   <div className="actions">
    <button className="btn primary" onClick={()=>act(active?{action:'respond',id:active.id,option:pick,note:note.trim()}:
     {action:'start',id:uid(),kind:place.id,option:pick,note:note.trim(),when:when.trim(),story:source})}>
     {active?<Check size={16}/>:<Send size={16}/>}{active?replies[at]:verbs[at]}</button>
    <button className="btn" onClick={()=>look(false)}>再改改</button>
   </div></div>:<>
   {chooseOne&&<><h3>{prompts[at]}</h3>
    <div className="place-options">{place.choices.map((c,i)=><button aria-pressed={i===pick} key={i} onClick={()=>{choose(i);feedback('touch')}}>{c}{i===pick&&<Check size={16}/>}</button>)}</div>
   </>}
   {at===3&&!active&&<input className="field" placeholder="什么时候、在哪里见？" aria-label="见面时间和地点" value={when} maxLength={55} onChange={e=>time(e.target.value)}/>}
   <div className="voice-field"><textarea className="field" aria-label={active?'留一句回应':prompts[at]} maxLength={240} rows={2} placeholder={active?'留一句回应，也可以直接确认。':empty[at]} value={note} onChange={e=>write(e.target.value)}/><Voice text={note} write={write} max={240} label={place.title}/></div>
   <button className="btn primary" disabled={!valid} onClick={()=>look(true)}><Heart size={16}/>看看要送出的话</button>
  </>)}
  {active&&<button className="btn small ghost" onClick={()=>go('visits',place.id)}>再来一次</button>}
  {others.length>0&&<><h3>往日{place.title}</h3>{list(others)}</>}
 </Panel>
}
