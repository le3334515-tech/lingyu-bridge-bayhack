import {useEffect,useState} from 'react'
import {ArrowRight,Check,ChevronRight,Heart,RotateCcw,Send} from 'lucide-react'
import {getVisits,live,move,publicVisit} from './connected'
import {media} from './media'
import {type Props,names,other,uid} from './shared'
import {places,visibleVisits,type Move,type Visit} from './visits'
import {Panel} from './ui'
import Voice from './Voice'
import {ChoiceDeck} from './ChoiceDeck'
import {VisitScene} from './VisitScene'
import {GardenGame} from './GardenGame'
import {feedback} from './sound'
import './visits.css'

const prompts=['今晚想怎么相伴？','想什么时候再说？','想谢谢对方的哪一件事？','下次见面，做什么？']
const empty=['补一句想法，或只选上面的方式。','想告诉对方的话，可以留空。','那天你把伞挪向我的时候……','有没有哪件小事，想一起做？']
const verbs=['茶沏好了','已泊舟，等你回来','小桃已送出','已送出邀请']
const teaNames=['桂花乌龙','茉莉清茶','暖姜红茶']
const wishes=['一束花','一起散步','一封手写信']
const thanks=['记得提前说一声','耐心听我说完','留了时间陪我']
const moods=['想说说','安静坐会儿','想听你讲']
const cols=(items:readonly string[],art:string[],intro:string)=>items.map((title,i)=>({id:String(i),title,art:art[i],text:intro+title+'。'}))
const replies=['选好了，一起看','我愿意等你','收下这份心意','好，就这么约']
const status=(v:Visit,mine:boolean)=>v.finished?'已归来':v.response?({hearth:'茶已暖',boat:'已收到回应',jade:'已回礼',meet:'已约好',game:'已揭晓'}[v.kind]):v.kind==='jade'&&v.opened?'已收下':mine?'等对方回应':'等你回应'
function art(i:number,on:boolean){
 return <div className={'visit-pic place-'+i+(on?' lit':'')} aria-hidden="true"><i/><i/><i/></div>
}

export default function Visits(p:Props){
 const {id,go,role,toast,switchRole}=p
 const peer=other(role)
 const visits=visibleVisits(getVisits(),role)
 const {garden,pending,offline}=live()
 const active=visits.find(v=>v.id===id)||(garden&&id==='hearth'?visits.find(v=>v.kind==='hearth'&&!v.response&&v.from===peer):undefined)
 const [key,source]=id?.split('~')||[]
 const at=places.findIndex(x=>x.id===(active?.kind||key))
 const place=places[at]
 const [pick,choose]=useState<number>()
 const [tea,brew]=useState<number>()
 const [wish,want]=useState('')
 const [thank,appreciate]=useState('')
 const [giveBack,offer]=useState(false)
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
 const writing=!active||!mine&&!active.finished&&!active.response&&(active.kind!=='jade'||!!active.opened&&giveBack)
 const chooseOne=(!active||at===0)
 const value=pick===undefined?'':place?.choices[pick]
 const gift=[wish!==''?'下次约会想收到的心意 · '+wishes[Number(wish)]:'',thank!==''?'今天想谢谢你 · '+thanks[Number(thank)]:'',note.trim()].filter(Boolean).join('\n')
 const message=at===2?gift:note.trim()
 const valid=(at===2?!!gift:!chooseOne||!!value)&&(at!==0||tea!==undefined)&&!!(active||at!==3||when.trim())
 function act(event:Move){
  try{
   if(!move(role,event))return
   feedback(event.action==='cancel'||event.action==='unreply'?'paper':event.action==='start'?'touch':'reveal')
   if(event.action==='cancel'){go('visits');toast('已从两人园中收回')}
   if(event.action==='start'){go('visits',event.id);toast(verbs[at])}
   if(event.action==='respond'){if(event.id!==id)go('visits',event.id);look(false);write('');choose(undefined);toast('回应已放在这里')}
   if(event.action==='unreply'){offer(false);want('');appreciate('')}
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
 const games=visits.filter(v=>v.kind==='game')
 if(place?.id==='game'){
  const game=active||(!source||garden?games.find(v=>!v.response&&v.from===peer)||games.find(v=>!v.response):undefined)
  // Keep the deck mounted when the other player seals their card first.
  return <GardenGame key={garden?'room':game?.id||'fresh'} {...p} active={game} history={games.filter(g=>g!==game)}/>
 }
 if(!place)return <Panel title="游园" sub={id==='reward'?'共读奖励 · 选一个地方，继续同行。':'不赶时间，选个地方坐一坐。'} back={id==='reward'?()=>go('duo'):undefined} className="visit" wide>
  {garden?<div className="garden-presence" role="status">
   <img width="32" height="32" src={media('./art/'+peer+'.webp')} alt=""/>
   <span>{offline?'正在重连…':garden.online[peer]?names[peer]+'也在游园':'等'+names[peer]+'来游园'}</span>
   <small>{pending?'正在同步…':'你们的选择会在同一房间同步'}</small>
  </div>:publicVisit&&<button className="btn small" onClick={()=>go('duo')}>邀请同伴在线共读，一起游园</button>}
  <div className="garden-play">
   <button onClick={()=>go('visits',games.find(v=>!v.response&&v.from===peer)?.id||games.find(v=>!v.response)?.id||'game')}><b>一起玩</b><span>{games.some(v=>!v.response)?'接着上次那一局':'猜你会选哪张'}</span><ChevronRight size={17}/></button>
   <button onClick={()=>go('daily')}><b>桥边抽题</b><span>同一题，两种心意</span><ChevronRight size={17}/></button>
  </div>
  <div className="places">{places.map((x,i)=>{
   if(x.id==='game')return null
   const latest=visits.find(v=>v.kind===x.id&&!v.response&&!v.finished&&v.from===peer&&!(v.kind==='jade'&&v.opened))||
     visits.find(v=>v.kind==='boat'&&x.id==='boat'&&v.from===role&&!v.finished)
   return <button key={x.id} onClick={()=>go('visits',latest?.id||x.id)}>
    {art(i,!!latest)}<span><b>{x.title}</b>{latest?(latest.from===role?'回到上次停下的地方':'有一份心意等你'):x.tag}<ChevronRight size={17}/></span>
   </button>
  })}</div>
  <div className="actions around"><button className="btn" onClick={()=>go('letters')}>西窗传笺</button>
   <button className="btn" onClick={()=>go('album')}>同游拾景</button>
   <button className="btn" onClick={()=>go('lights')}>回望桥灯</button></div>
  {visits.length>0&&<><h3>留在园里的事</h3>{list(visits)}</>}
 </Panel>
 const article=(who:string,option?:number,text?:string,drink?:number)=><article className="visit-reply"><small>{who}</small>
  {option!=null&&<strong>{at===0&&drink!=null?moods[option]:at===2&&(!active||active.id.startsWith('jade_'))?'桃枝赠心意':place.choices[option]}</strong>}
  {drink!=null&&<small>{teaNames[drink]}</small>}{text&&<p>{text}</p>}</article>
 const held=active?.story&&p.stories.find(s=>s.id===active.story&&!s.closed)
 const minutes=active?Math.ceil((active.time+1800000-now)/60000):0
 const others=visits.filter(v=>v.kind===place.id&&v.id!==id)
 return <Panel title={place.title} sub={active?names[active.from]+' · '+status(active,mine):place.tag} className="visit" back={()=>{if(preview)look(false);else if(source)go('read',source);else go('visits')}}>
  <VisitScene view={place.id} lit={!!(active?.response||active?.finished||tea!==undefined)}/>
  {active&&<>
   {at===2&&!mine&&!active.opened?<button className="btn primary" onClick={()=>act({action:'open',id:active.id})}>解开绳结，看看心意</button>:
    at===0&&!mine&&!active.response?<p>{names[peer]}已经选好了，等你一起揭晓。</p>:
    <div className="visit-replies">
     {article(names[active.from],active.option,active.note,active.tea)}
     {active.response&&article(names[other(active.from)],active.other,at===0&&active.response==='茶已暖'?'':active.response,active.otherTea)}
    </div>}
   {at===0&&active.response&&<p className="visit-echo">{active.option===active.other?'今晚，刚好想做同一件事。':'两杯茶，两种心情。也可以轮流选。'}</p>}
   {at===1&&active.option===0&&!active.finished&&<p>{minutes>0?'约好在 '+minutes+' 分钟后再聊。':'到了约好的时间，准备好了再聊。'}</p>}
   {at===3&&<p className="visit-echo">{active.when}　{active.response?'已约好':'等待确认'}</p>}
   {!live().member&&mine&&!active.response&&!active.finished&&!(at===2&&active.opened)&&<button className="btn" onClick={switchRole}>把手机交给{names[peer]}</button>}
   <div className="actions">
    {at===2&&active.opened&&!mine&&!active.response&&!giveBack&&<>
     <button className="btn primary" onClick={()=>go('visits')}>收下心意</button>
     <button className="btn" onClick={()=>offer(true)}>回赠一枚小玉</button>
     <small>心意收到就好，不必回礼。</small>
    </>}
    {mine&&at===1&&!active.finished&&<button className="btn primary" onClick={()=>act({action:'return',id:active.id})}>我回来了</button>}
    {at===1&&active.finished&&<button className="btn primary" onClick={()=>held?go(held.kind,held.id):go(garden?'duo':'read')}>接着读 <ArrowRight size={16}/></button>}
    {active.response&&at===3&&<><button className="btn primary" onClick={()=>go('visits')}>一起游园</button><button className="btn" onClick={()=>go('album','new')}>给这次见面添一页</button>
    <button className="btn" onClick={()=>go('daily','new')}>一起抽题</button></>}
    {(mine||active.response)&&<button className="btn small ghost" onClick={()=>ask(mine?'cancel':'unreply')}><RotateCcw size={14}/>收回{mine?'这次邀请':'我的回应'}</button>}
    {!mine&&!active.response&&!active.finished&&!(at===2&&active.opened)&&<button className="btn ghost" onClick={()=>go('visits')}>稍后回应</button>}
   </div>
   {confirm&&<div className="visit-verify">{mine?'双方都将看不到这次互动及回应。':'只收回我的回应。'}
    <div className="actions"><button className="btn" onClick={()=>ask(undefined)}>取消</button><button className="btn primary" onClick={()=>act({action:confirm,id:active.id})}>确认收回</button></div></div>}
  </>}
  {writing&&(preview?<div className="visit-preview">
   <h3>{names[peer]}将看到</h3>{article(names[role],pick,message||(!active?'':replies[at]),tea)}
   {when&&<p>{when}</p>}
   {at===0&&!active&&<small>双方都选好后才能看到。</small>}
   <div className="actions">
    <button className="btn primary" onClick={()=>act(active?{action:'respond',id:active.id,option:pick,note:message,tea}:
     {action:'start',id:(at===2?'jade_':'')+uid(),kind:place.id,option:at===2?0:pick,note:message,tea,when:when.trim(),story:at===1?source:undefined})}>
     {active?<Check size={16}/>:<Send size={16}/>}{active?at===2?'确认回赠小玉':at===0?'确认我的选择':replies[at]:at===2?'确认送出小桃':'确认并邀请'}</button>
    <button className="btn" onClick={()=>look(false)}>再改改</button>
   </div></div>:<>
   {at===0&&<><h3>添一块炭，挑一盏茶</h3>
    <ChoiceDeck label="添炭选茶" options={cols(teaNames,['flower','tea','light'],'我想和你喝一盏')} value={tea==null?'':String(tea)} onSelect={id=>brew(Number(id))}/>
   </>}
   {at===2?<><small>可以只挑一张，也可以自己写。</small>
    <h3>下次约会想收到什么？</h3>
    <ChoiceDeck label="礼物心愿" options={cols(wishes,['flower','walk','letter'],'下次约会，我想要')} value={wish} onSelect={want}/>
    {wish!==''&&<button className="btn small ghost" onClick={()=>want('')}>不带心愿</button>}
    <h3>今天想谢谢你什么？</h3>
    <ChoiceDeck label="一句谢谢" options={cols(thanks,['letter','music','tea'],'谢谢你')} value={thank} onSelect={appreciate}/>
    {thank!==''&&<button className="btn small ghost" onClick={()=>appreciate('')}>不带谢意牌</button>}
   </>:chooseOne&&(at!==0||tea!==undefined)&&<><h3>{prompts[at]}</h3>
    <ChoiceDeck label={prompts[at]} value={pick==null?'':String(pick)} onSelect={id=>choose(Number(id))}
      options={cols(at===0?moods:place.choices,at===0?['letter','moon','music']:at===1?['water','light','flower','home']:['walk','tea','music','letter'],at===0?'今晚我':'我想')} />
   </>}
   {at===3&&!active&&<input className="field" placeholder="什么时候、在哪里见？" aria-label="见面时间和地点" value={when} maxLength={55} onChange={e=>time(e.target.value)}/>}
   <div className="voice-field"><textarea className="field" aria-label={active?'留一句回应':prompts[at]} maxLength={at===2?175:240} rows={2} placeholder={at===2?empty[2]:active?'留一句回应，也可以直接确认。':empty[at]} value={note} onChange={e=>write(e.target.value)}/><Voice text={note} write={write} max={at===2?175:240} label={place.title}/></div>
   <button className="btn primary" disabled={!valid} onClick={()=>look(true)}><Heart size={16}/>看看要送出的话</button>
  </>)}
  {active&&<button className="btn small ghost" onClick={()=>go('visits',place.id)}>再来一次</button>}
  {others.length>0&&<><h3>往日{place.title}</h3>{list(others)}</>}
 </Panel>
}
