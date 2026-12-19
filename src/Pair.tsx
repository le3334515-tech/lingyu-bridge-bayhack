import {gesturePoint} from './landscape'
import Voice from './Voice'
import {ChoiceDeck} from './ChoiceDeck'
import {VisitScene} from './VisitScene'
import Keepsake from './Keepsake'
import {Excerpt} from './Excerpt'
import {lastTrip} from './outing'
import {gather,live} from './connected'
import { useRef, useState, useEffect } from 'react'
import { ArrowRight, Bookmark, Check, ChevronRight, Flame, LockKeyhole, Mail, RefreshCw, Repeat2, RotateCcw } from 'lucide-react'
import { names, other, uid, isLight, type Piece, type Role, type Props, type Story, type Turn } from './shared'
import { Panel } from './ui'
import {Board,Finish} from './Journey'
import {feedback} from './sound'
import './pair.css'

const cards = [
  ['luo', '落子', '这件事是从哪一步开始的？'],
  ['chao', '听潮', '再来一次，你还会这样选吗？'],
  ['gen', '寻根', '以前也有过这样的感觉吗？'],
  ['deng', '结灯', '下次，我们想一起试试什么？'],
]
const questions = [
  ['难得一起空出半天，想怎么过？','想和你沿着河边慢慢走。','想找一间小店，坐下喝杯茶。','想和你窝在沙发上听歌。'],
  ['临时改约时，你更想先听到什么？', '为什么要改时间', '下次什么时候见', '一句「我也很想见你」'],
  ['难得一起放空的下午，你会怎么过？', '沿着河边一直走', '找间小店喝茶', '窝在沙发上听歌'],
  ['忙了一天才看到消息，你会先说什么？', '说说今天忙了什么', '先问问对方怎么样', '打个电话慢慢说'],
  ['下雨了，伞只够一个半人撑，你会？', '靠近一点慢慢走', '先去屋檐下躲雨', '再去买一把伞'],
  ['收到一份惊喜，你会怎样表达喜欢？', '当下就说出来', '悄悄准备一份回礼', '拍张照好好收藏'],
  ['有一点不开心的时候，你想要怎样的陪伴？', '一起把话聊开', '安静地坐在身边', '给我一点独处时间'],
  ['聊天好像停住了，你会怎么重启？','发张刚拍的照片','把没说完的接着说','问一句今天过得好吗'],
  ['一起去陌生的城市，第一站去哪儿？','当地人爱去的小馆','能看见整座城的高处','坐上第一班路过的车'],
  ['对方做了一顿很用心的饭，你想怎么回应？','认真说最喜欢哪一道','收拾好厨房','下回轮到我掌勺'],
  ['如果把今天存成一张照片，你会拍什么？','回家路上的天空','我们坐过的地方','你笑起来的样子'],
  ['你会怎样给忙碌的对方留一句话？','忙完再回，别着急','给你留了吃的','等你来讲今天的事'],
  ['散步到路口，走哪条路回家？','灯火最旺的一条','平时走惯的那条','没走过的那条'],
  ['你最容易记住一个人的什么？','说话的声音','下意识的小动作','对我说过的一句话'],
  ['周日的早晨，哪件事让你觉得被惦记？','醒来有一句早安','有人把早餐带回来','对方记得让我睡个懒觉'],
  ['意见不一样时，你更想先做什么？','把各自的理由讲完','停一停，换个时间再聊','先找双方都愿意试的小事'],
  ['想给很多年后的彼此留一样东西，你会选？','写了一半的信','两人哼过的歌','一张拍糊了的合照'],
  ['你最喜欢怎么分享一个好消息？','马上打电话','见面再慢慢讲','发一张不带文字的图'],
  ['安静坐在一起时，你更享受什么？','各看各的书','听同一张唱片','看窗外的人来人往'],
]
const fridayText = '周五的晚饭改到周日，我回了一句「都行」。'
const shortPicks=[
 ['沿河走走','小店喝茶','窝着听歌'],['听听原因','再约时间','想念彼此'],['沿河走走','小店喝茶','窝着听歌'],
 ['说说今天','问问近况','通个电话'],['挨近一点','屋檐听雨','再买把伞'],['当面说','悄悄回礼','拍照留念'],
 ['聊一聊','陪着坐','独处一会'],['发张照片','接着聊','问声好'],['尝尝当地菜','登高望远','随车走走'],
 ['夸一道菜','收拾厨房','下回掌勺'],['晚霞','老地方','你的笑脸'],['不着急','留点吃的','听你讲'],
 ['有灯火的路','熟悉的路','一条新路'],['声音','小动作','一句话'],['一句早安','一份早餐','多睡一会'],
 ['说完理由','晚点再聊','一起试试'],['半封信','一首歌','一张合照'],['打电话','见面说','分享照片'],
 ['各自看书','同听唱片','看窗外']
]
const pickArt=[
 ['walk','tea','music'],['letter','light','guide-together'],['walk','tea','music'],
 ['letter','guide-together','music'],['guide-together','home','walk'],['letter','gift','guide-profile'],
 ['guide-together','tea','moon'],['guide-profile','letter','light'],['tea','water','walk'],
 ['gift','home','tea'],['water','walk','guide-together'],['moon','tea','letter'],
 ['light','walk','water'],['music','guide-together','letter'],['letter','tea','moon'],
 ['letter','moon','walk'],['letter','music','guide-profile'],['music','guide-together','guide-profile'],
 ['guide-profile','music','moon']
]
const reply = '我也想见你，想把周日整个晚上留给你。'
const piece = (text:string, label:string, shared=true, time=Date.now()):Piece =>
  ({ id:uid(), text:text.trim(), shared, time, label })

export function seedStories():Story[] {
  const now=Date.now(), past=now-7*86400000
  const first = (time:number) => piece('我回了『都行』，其实挺期待今晚见你。','我的理解',true,time)
  return [
    {id:'friday',kind:'read',time:now,author:'a',demo:true,title:fridayText,
      turns:{a:{pieces:[first(now)],confirmed:true},b:{pieces:[]}}},
    {id:'old',kind:'read',time:past,author:'a',demo:true,title:'周五改约',revealed:true,
      turns:{a:{pieces:[first(past)],supplement:piece(fridayText,'那天的事',true,past),confirmed:true,done:true,save:true},
        b:{pieces:[piece(reply,'我的理解',true,past)],confirmed:true,done:true,save:true}},
      promise:{author:'b',accepted:true,text:'下次改约时，顺手说一下原因，再一起定个新时间。'}},
  ]
}

type Active = Props & {story:Story}
const when = (t:number) => new Date(t).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})
const both = (s:Story) => !!(s.turns.a.confirmed && s.turns.b.confirmed)
const titleFor = (s:Story,role:Role) => s.titleHidden && s.author!==role ? '对方已撤回事件' : s.title
const art = (name:string) => <i className={'lyp-print print-'+name} aria-hidden="true"/>
const update = ({story,put,role}:Active, fields:Partial<Turn>, extra:Partial<Story>={}) => {
  put({...story,...extra,turns:{...story.turns,[role]:{...story.turns[role],...fields}}})
}
const privateText = (t:Turn, key:string) => typeof t[key]==='string' ? t[key] : ''

function Stories({p,items,lights=false}:{p:Props;items:Story[];lights?:boolean}) {
  return <div className="lyp-list">{items.map(s=>{
    const me=s.turns[p.role], peer=s.turns[other(p.role)]
    const status = isLight(s) ? (me.item && peer.item ? '小桌已点亮' : me.item ? '等对方添一件' : peer.item ? '等你添一件' : '灯下小桌') :
      !me.confirmed ? '等你回应' : !peer.confirmed ? '等对方回应' :
      peer.save && !me.save ? '待你收藏' : me.save ? '等对方收藏' :
      peer.done && me.done ? '已结束' : s.revealed ? '继续回看' : '一起揭晓'
    return <button type="button" key={s.id} className="lyp-row" onClick={()=>p.go(lights?'lights':s.kind,s.id)}>
      {art(lights?'deng':s.kind==='daily'?'daily':'luo')}
      <span><strong>{lights&&s.titleHidden?'原事件已撤回':titleFor(s,p.role)}</strong>
        <small>{s.demo?'示例 · ':''}{when(s.time)} · {lights?(s.kind==='read'?'桃花共读':'桥边抽题'):names[s.author]+'发起'}</small>
      </span>
      <span className="lyp-row-status">{status}<ChevronRight size={16}/></span>
    </button>
  })}</div>
}

export default function Pair(p:Props) {
  const {page,go,id,stories}=p
  const lights=page==='lights', daily=page==='daily'
  const list=stories.filter(s=>lights?isLight(s):s.kind===page&&!s.closed)
  const s=list.find(s=>s.id===id)
  if(s){
    const active={...p,story:s}
    if(lights) return <Light {...active}/>
    return daily?<Daily {...active}/>:<Reading {...active}/>
  }
  if(daily){
    const incoming = list.find(item=>!item.turns[p.role].confirmed)
    if(!id && incoming) return <Daily {...p} story={incoming} inList/>
    return <Panel title="桥边抽题" sub="选同一道题，各自落笔，再一起翻牌。"
      back={live().garden||lastTrip('daily')?()=>go('visits'):id?()=>go('daily'):undefined}>
      <div className="lypair"><Question {...p}/>
        {!id && list.length>0 && <><h3 className="lyp-sep">往日同题</h3><Stories p={p} items={list}/></>}
      </div>
    </Panel>
  }
  return <Panel title={lights?'桥灯':'桃花共读'} back={lights&&lastTrip('lights')?()=>go('visits'):undefined}
    sub={lights?'每一盏灯，都留着两个人愿意收藏的原话。':'从一件小事开始，翻开两个人的不同读法。'}>
    <div className="lypair">
      {lights?<VisitScene view="lights"/>:<div className="lyp-banner" aria-hidden="true"><i/><i/></div>}
      {!lights && <div className="actions"><button type="button" className="btn primary" onClick={()=>go('solo')}>先理一理，发起共读 <ArrowRight size={16}/></button>{live().member?<button type="button" className="btn" onClick={()=>go('story','film')}>看看共读示例</button>:<button type="button" className="btn" onClick={()=>go('scroll')}>同机体验五幕</button>}</div>}
      {list.length?lights?(['read','daily'] as const).map(kind=>{
        const group=list.filter(story=>story.kind===kind).sort((a,b)=>b.time-a.time)
        return group.length?<section key={kind}><h2 className="lyp-sep">{kind==='read'?'桃花共读':'同题收藏'}</h2><Stories p={p} items={group} lights/></section>:null
      }):<Stories p={p} items={list}/>:<p className="muted">{lights?'两人都同意收藏后，就能在这里重温那段对话。':'暂时没有进行中的共读。'}</p>}
    </div>
  </Panel>
}

function Switch(p:Props){
  if(live().member)return <span className="arrival"><i/>等{names[other(p.role)]}回应，可先离开</span>
  return <button className="btn small" onClick={p.switchRole}><Repeat2 size={15}/>切换到{names[other(p.role)]}</button>
}

function Cancel(p:Active) {
  const [ask,setAsk]=useState(false)
  const creator=p.story.author===p.role
  const label=creator?'取消邀请':'结束邀请'
  if(!ask) return <button className="lyp-text" onClick={()=>setAsk(true)}>{label}</button>
  return <div className="lyp-ask"><span>结束后双方都将退出这次邀请，私人卡仍保留。</span>
    <button className="btn small" onClick={()=>setAsk(false)}>返回</button>
    <button className="btn small primary" onClick={()=>{p.put({...p.story,closed:true}); p.go('home');p.toast('邀请已结束')}}>确认{label}</button>
  </div>
}

let pendingCard:{room:string;title:string;choice:string}|undefined
function Question(p:Props & {story?:Story}){
  const {garden,member}=live()
  const room=garden?member?.room:null
  const draw=garden?.focus?.page==='daily'?garden.focus.question:undefined
  const [index,setIndex]=useState(()=>{
    if(draw!==undefined&&questions[draw])return draw
    const past=p.stories.filter(s=>s.kind==='daily').map(s=>s.title)
    const fresh=questions.findIndex(([title])=>!past.includes(title))
    return fresh>=0?fresh:(questions.findIndex(([title])=>title===past[0])+1)%questions.length
  })
  const s=p.story, [title,...options]=s?[s.title,...s.options!]:questions[index]
  const [choice,setChoice]=useState(()=>room&&pendingCard?.room===room&&pendingCard.title===title?pendingCard.choice:'')
  useEffect(()=>{
    if(!s&&draw!==undefined&&questions[draw]&&draw!==index){
      pendingCard=undefined;setChoice('');setIndex(draw)
    }
  },[draw,garden?.focus?.stamp])
  const group=questions.findIndex(([q])=>q===title)
  function changeQuestion(){
    const next=(index+1)%questions.length
    feedback('paper');pendingCard=undefined;setChoice('');setIndex(next)
    if(room)gather('daily','new',next)
  }
  function submit(){
    if(!choice) return
    pendingCard=undefined
    const next:Story=s??{id:uid(),kind:'daily',time:Date.now(),author:p.role,title,options,turns:{a:{pieces:[]},b:{pieces:[]}}}
    update({...p,story:next},{pieces:[piece(choice,'我的选择')],confirmed:true})
    if(p.id!==next.id)p.go('daily',next.id)
  }
  return <>
    <VisitScene view="daily"/>
    <div className="lyp-qhead daily-heading"><h2>{title}</h2>
      {!s&&<button className="lyp-text" onClick={changeQuestion}><RefreshCw size={14}/> 换一题</button>}
    </div>
    <div className="daily-deck" key={title}>
      <ChoiceDeck label="选择答案" value={choice} onSelect={value=>{setChoice(value);if(room)pendingCard={room,title,choice:value}}}
        options={options.map((text,i)=>({id:text,title:shortPicks[group]?.[i]||text,
         text,art:pickArt[group]?.[i]}))}/>
    </div>
    <p className="lyp-hint"><LockKeyhole size={14}/>双方确认后才能翻开答案。{!s&&'确认即发起同题邀请。'}</p>
    <div className="actions">
      <button className="btn primary" disabled={!choice} onClick={submit}>{s?'确认我的选择':'确认并邀请'+names[other(p.role)]}</button>
      {s&&<><button className="btn" onClick={()=>p.go('home')}>稍后再回</button><Cancel {...p} story={s}/></>}
    </div>
  </>
}

// Only render the other author's confirmed and currently shared fragments.
function Fragments({p,owner,field,publicOnly=false}:{p:Active;owner:Role;field:'pieces'|'root'|'reason'|'supplement';publicOnly?:boolean}){
  const turn=p.story.turns[owner], own=p.role===owner
  const entries=field==='pieces'?turn.pieces:[turn[field]]
  const visible=entries.filter((f):f is Piece=>!!f&&(f.shared||(own&&!publicOnly)))
  const revoke=(id:string)=>{
    if(!own) return
    if(field==='pieces') update(p,{pieces:turn.pieces.map(item=>item.id===id?{...item,shared:false}:item)})
    else if(turn[field]) update(p,{[field]:{...turn[field],shared:false}})
    p.toast('已撤回，对方无法再看到这段话')
  }
  return <>{visible.map(item=><div className="lyp-frag" key={item.id}>
    <small>{item.label}{own&&' · '+(item.shared?(field==='pieces'&&!both(p.story)?'待揭晓':'已共享'):'仅自己可见')}</small>
    <p>{item.text}</p>
    {own && item.shared && <button className="lyp-text" onClick={()=>revoke(item.id)}><RotateCcw size={12}/> 撤回{item.label}</button>}
  </div>)}</>
}

function Views({p,lamp=false}:{p:Active;lamp?:boolean}){
  const {story:s,role,put}=p
  const origin=useRef<number|null>(null)
  if(!both(s)) return null
  const open=()=>{feedback('reveal');put({...s,revealed:true})}
  if(!s.revealed && !lamp) return <div className="lyp-reveal">
    <button className="lyp-backs" onClick={open} aria-label="滑开两岸的牌"
      onPointerDown={e=>{origin.current=gesturePoint(e)[0];e.currentTarget.setPointerCapture?.(e.pointerId)}}
      onPointerUp={e=>{if(origin.current!==null && Math.abs(gesturePoint(e)[0]-origin.current)>30) open();origin.current=null}}
      onPointerCancel={()=>{origin.current=null}}>
      {([s.author,other(s.author)]).map(r=><span key={r}>{art('chao')}{names[r]}</span>)}
    </button>
    <button className="btn primary" onClick={open}>翻开两岸的牌</button>
    <p className="lyp-hint">两人都已确认，也可以左右滑开牌面。</p>
  </div>
  return <div className="lyp-views">
    <div className="lyp-ripples" aria-hidden="true"><i/><i/></div>
    {([s.author,other(s.author)]).map(r=>{
      const t=s.turns[r], own=r===role
      return <article key={r}>
        <h2>{names[r]}<small>{own?'我':'对岸'}</small></h2>
        {lamp&&<Fragments p={p} owner={r} publicOnly field="supplement"/>}
        {!t.pieces.some(x=>x.shared||(own&&!lamp)) && <p className="lyp-hint">暂无共享回答</p>}
        <Fragments p={p} owner={r} publicOnly={lamp} field="pieces"/>
        <Fragments p={p} owner={r} publicOnly={lamp} field="reason"/>
        {lamp&&<Fragments p={p} owner={r} publicOnly field="root"/>}
      </article>
    })}
  </div>
}

function Draft({p,field,label,placeholder,onSend,sample}:{p:Active;field:string;label:string;placeholder:string;onSend:(text:string)=>void;sample?:string}){
  const [preview,show]=useState(false)
  const [copy,revise]=useState('')
  const value=privateText(p.story.turns[p.role],field)
  const change=(v:string)=>update(p,{[field]:v})
  return <div className="lyp-draft">
    {preview ? <>
      <small>{names[other(p.role)]}{field==='answerDraft'?'揭晓后':'将'}看到的内容</small>
      <blockquote>{copy.trim()||'选择一小段或写下分享内容'}</blockquote>
      <Excerpt label={label} text={value} value={copy} onChange={revise} limit={600}/>
      <div className="actions"><button className="btn primary" disabled={!copy.trim()} onClick={()=>{onSend(copy.trim());show(false)}}>确认分享</button>
        <button className="btn" onClick={()=>show(false)}>继续修改</button></div>
    </>:<>
      <div className="voice-field"><label>{label}<textarea className="field" placeholder={placeholder} value={value} maxLength={600} rows={3} onChange={e=>change(e.target.value)}/></label><Voice text={value} write={change} max={600} label={label}/></div>
      <div className="actions"><button className="btn primary" disabled={!value.trim()} onClick={()=>{revise(value);show(true)}}>预览分享</button>
        {sample&&<button className="lyp-text" onClick={()=>change(sample)}>填入示例</button>}
        {!!value&&<small>草稿仅自己可见</small>}</div>
    </>}
  </div>
}

function ShowMine(p:Active){
  return <>
    <div className="lyp-note"><Fragments p={p} owner={p.role} field="pieces"/></div>
    <p className="lyp-hint"><LockKeyhole size={14}/>等待{names[other(p.role)]}作答，双方确认后才能揭晓。</p>
    <div className="actions"><Switch {...p}/><button className="btn ghost small" onClick={()=>p.go('home')}>回园等候</button><Cancel {...p}/></div>
  </>
}

function Daily(p:Active & {inList?:boolean}){
  const {story:s,go,role}=p
  const me=s.turns[role], [adding,setAdding]=useState(false)
  const remaining=p.stories.filter(item=>item.kind==='daily'&&!item.closed&&item.id!==s.id)
  const show=both(s)&&!!s.revealed
  return <Panel title="桥边抽题" sub={me.confirmed?s.title:names[s.author]+' 邀你回答一道日常题。'} back={()=>go(live().garden||lastTrip('daily')?'visits':p.inList?'home':'daily')}>
    <div className="lypair">
      {me.confirmed&&<VisitScene view="daily" lit={show}/>}
      {!me.confirmed?<Question {...p}/>:!both(s)?<ShowMine {...p}/>:<Views p={p}/>}
      {show&&<>
        {!me.reason?.shared && (adding?<Draft p={p} field="reasonDraft" label="我这样选，是因为…" placeholder="写一句你愿意告诉对方的原因" onSend={v=>{update(p,{reason:piece(v,'原因'),reasonDraft:''});setAdding(false)}}/>:
          <button className="lyp-text" onClick={()=>setAdding(true)}>补一句原因 <ChevronRight size={15}/></button>)}
        <Together {...p}/>
        <div className="actions lyp-more">
          <button className="lyp-text" onClick={()=>go('letters','new')}><Mail size={15}/>写信问一句</button>
          <button className="lyp-text" onClick={()=>go('solo')}>聊聊我们那次</button>
          <button className="lyp-text" onClick={()=>go('daily','new')}><RefreshCw size={14}/>再抽一题</button>
        </div>
      </>}
      {p.inList&&<><h3 className="lyp-sep">其他同题</h3><button className="lyp-text" onClick={()=>go('daily','new')}>另抽一题 <ArrowRight size={15}/></button><Stories p={p} items={remaining}/></>}
    </div>
  </Panel>
}

function EventTitle(p:Active){
  const {story:s,role}=p
  return <div className="lyp-event">
    <strong>{titleFor(s,role)}</strong>
    {role===s.author && (s.titleHidden?<small>事件仅自己可见</small>:<button className="lyp-text" onClick={()=>{p.put({...s,titleHidden:true});p.toast('已撤回事件描述')}}><RotateCcw size={12}/> 撤回事件</button>)}
  </div>
}

function Reading(p:Active){
  const {story:s,role,go}=p
  const peer=other(role), me=s.turns[role], them=s.turns[peer], author=s.author===role
  const started=author||!!me.joined||!!me.confirmed
  const [step,setStep]=useState(()=>both(s)?(s.revealed&&(me.done||them.done||s.promise)?3:1):me.joined?1:0)
  const [more,setMore]=useState(false)
  const unlocked=both(s)&&!!s.revealed
  const canAnswer=step===1&&started
  const status = !started?'点开落子，查看邀请':!me.confirmed?'点开听潮，写下想法':!them.confirmed?'等'+names[peer]+'回应':
    !unlocked?'都已确认，点听潮揭晓':isLight(s)?'已收进桥灯':them.save&&!me.save?'对方想收藏，点结灯确认':'点牌回看两岸的心意'
  const [ending,end]=useState(false)
  const illuminated=isLight(s), alreadyLit=useRef(illuminated)
  const synced=!live().pending
  useEffect(()=>{
    if(!synced)return
    if(!alreadyLit.current&&illuminated&&step===3){
      if(history.state?.lyqLeaf)history.replaceState(null,'',location.href)
      end(true)
    }
    alreadyLit.current=illuminated
    if(!illuminated)end(false)
  },[illuminated,synced,step])
  if(ending&&illuminated)return <Finish caption="收进桥灯" inscription={s.promise?.accepted?s.promise.text:undefined} onDone={()=>go('lights',s.id)}/>
  return <Board index={step} select={setStep} leave={()=>go('read')}
   tools={<>{!live().member&&<button className="j-tool skip give-device" onClick={p.switchRole}>交给{names[peer]}</button>}
    <button className="j-tool skip" onClick={()=>go('visits','boat~'+s.id)}>归舟</button></>}
   invitation={(s.demo?'示例 · ':'')+status}
   slot={<>{!live().member&&<button type="button" className="lyp-text give-device" onClick={p.switchRole}>交给{names[peer]}</button>}<EventTitle {...p}/></>}>
      <section className="lyp-stage" key={step}>
        <h3 aria-level={2}>{cards[step][2]}</h3>
        {step===0&&<>
          {([s.author,other(s.author)]).map(owner=><Fragments key={owner} p={p} owner={owner} field="supplement"/>)}
          {!author&&!me.supplement?.shared&&(more?
            <Draft p={p} field="extraDraft" label="补充一件事实" placeholder="还有什么是你们都记得的？" onSend={v=>{update(p,{supplement:piece(v,names[role]+'的补充'),extraDraft:''});setMore(false)}}/>:
            <button className="lyp-text" onClick={()=>setMore(true)}>补充一句事实 <ChevronRight size={15}/></button>)}
          {!started?<><p className="lyp-hint">{names[s.author]}想听听你的看法。可以晚些再来，只有你确认分享的话会传到对岸。</p>
            <div className="actions"><button className="btn primary" onClick={()=>{update(p,{joined:true});setStep(1)}}>愿意聊聊 <ArrowRight size={16}/></button>
              <button className="btn" onClick={()=>go('home')}>稍后再回</button><Cancel {...p}/></div></>:
            author&&!them.confirmed?<><p className="lyp-hint">邀请已送到{names[peer]}一侧。对方可以晚些回应，私人卡会一直留在你这里。</p>
              <div className="actions"><Switch {...p}/><button className="btn ghost small" onClick={()=>setStep(1)}>查看我的听潮牌</button><Cancel {...p}/></div></>:
            <button className="btn primary" onClick={()=>setStep(1)}>去听潮 <ArrowRight size={16}/></button>}
        </>}
        {(step===1&&!started||step>1&&!unlocked)&&<>
          <p className="lyp-hint">{!started?'先读一读对方的邀请，再决定要不要加入。':'等两人翻开听潮牌后，就能继续这一步。'}</p>
          <button className="btn" onClick={()=>setStep(started?1:0)}>{started?'回到听潮':'查看邀请'}</button>
        </>}
        {canAnswer&&(!me.confirmed?<><Draft p={p} label="我当时的选择和想法" field="answerDraft" placeholder="那天，我其实是这样想的…" sample={s.demo?reply:undefined}
          onSend={v=>update(p,{pieces:[piece(v,'我的理解')],confirmed:true,answerDraft:''})}/>
          <div className="actions"><button className="lyp-text" onClick={()=>go('home')}>稍后再回</button><Cancel {...p}/></div></>:
          !both(s)?<ShowMine {...p}/>:<><Views p={p}/>
          {unlocked&&<div className="actions"><button className="btn primary" onClick={()=>setStep(2)}>继续寻根 <ArrowRight size={15}/></button>
            <button className="btn" onClick={()=>setStep(3)}>直接结灯</button>
            <button className="lyp-text" onClick={()=>{update(p,{done:true});go('home');p.toast('已结束，可随时回来')}}>到此为止</button></div>}</>)}
        {step===2 && unlocked && <RootNote p={p} next={()=>setStep(3)}/>}
        {step===3 && unlocked && <><Agreement {...p}/><Together {...p}/></>}
      </section>
    </Board>
}

function RootNote({p,next}:{p:Active;next:()=>void}){
  const me=p.story.turns[p.role], peer=other(p.role), theirs=p.story.turns[peer].root
  const text=privateText(me,'rootDraft')
  const [excerpt,choose]=useState<string|null>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  function select(){
    const field=input.current
    choose(field?text.slice(field.selectionStart,field.selectionEnd)||text:text)
  }
  return <>
    {theirs?.shared && <div className="lyp-note"><Fragments p={p} owner={peer} field="root"/></div>}
    {me.root?.shared && <Fragments p={p} owner={p.role} field="root"/>}
    {excerpt===null?<><div className="voice-field"><label>我的私密笔记<textarea ref={input} className="field" rows={3} maxLength={1200} placeholder="想不到也没关系，可以跳过。" value={text} onChange={e=>update(p,{rootDraft:e.target.value})}/></label><Voice text={text} write={rootDraft=>update(p,{rootDraft})} max={1200} label="我的私密笔记"/></div>
      <p className="lyp-hint"><LockKeyhole size={14}/>原稿自动私藏。选中一段文字，可以只分享那一段。</p>
      <div className="actions"><button className="btn primary" onClick={next}>{text.trim()?'保留笔记，去结灯':'跳过去结灯'}</button>
        <button className="btn" disabled={!text.trim()} onClick={select}>{me.root?.shared?'修改分享':'选择分享'}</button></div></>:
      <><label>只有以下文字会分享给{names[peer]}<textarea className="field" rows={3} maxLength={1200} value={excerpt} onChange={e=>choose(e.target.value)}/></label>
        <div className="actions"><button className="btn primary" disabled={!excerpt.trim()} onClick={()=>{update(p,{root:piece(excerpt,names[p.role]+'的寻根')});choose(null);p.toast('已分享所选文字，原稿仍为私密')}}>确认分享</button>
          <button className="btn" onClick={()=>choose(null)}>取消</button></div></>}
  </>
}

function Agreement(p:Active){
  const {story:s,put,role}=p, agreement=s.promise
  const [editing,edit]=useState(false)
  if(!agreement) return editing ? <Draft p={p} field="promiseDraft" label="想邀请对方一起试试…" placeholder="比如，下次改约时也给一个备选时间。"
    onSend={v=>{update(p,{promiseDraft:''},{promise:{author:role,text:v,accepted:false}});edit(false)}}/>:
    <button className="lyp-text" onClick={()=>edit(true)}>写一个小约定 <ChevronRight size={15}/></button>
  const own=agreement.author===role
  return <div className="lyp-note">
    <small>{agreement.accepted?'两人确认的小约定':names[agreement.author]+'的提议 · 待'+names[other(agreement.author)]+'确认'}</small>
    <p>{agreement.text}</p>
    <div className="actions">
      {!own&&!agreement.accepted&&<button className="btn primary small" onClick={()=>put({...s,promise:{...agreement,accepted:true}})}>同意约定</button>}
      {(own||agreement.accepted)&&<button className="lyp-text" onClick={()=>{put({...s,promise:undefined});p.toast('已从双方视图撤回')}}>撤回{agreement.accepted?'约定':'提议'}</button>}
      {!agreement.accepted && own&&<Switch {...p}/>}
    </div>
  </div>
}

function Together(p:Active){
  const {story:s,role,go}=p, peer=other(role), me=s.turns[role], them=s.turns[peer]
  const lit=isLight(s)
  return <section className="lyp-together">
    {lit?<div className="actions">
      <button className="btn primary" onClick={()=>go('lights',s.id)}><Flame size={17}/>打开这盏桥灯</button>
      <button className="lyp-text" onClick={()=>update(p,{save:false})}>撤回收藏同意</button>
    </div>:<>
      <p className="lyp-hint">{me.save?'已同意收藏，等待'+names[peer]+'同意。':them.save?names[peer]+'想与你一起留下这盏灯。':'两人都同意后，只把已共享的内容收进桥灯。'}</p>
      <div className="actions">
        {me.save?<><Switch {...p}/><button className="lyp-text" onClick={()=>update(p,{save:false})}>撤回收藏同意</button></>:
          <button className="btn primary" onClick={()=>{update(p,{done:true,save:true});if(!them.save)p.toast('已同意，等另一人确认')}}><Bookmark size={16}/>同意收藏为桥灯</button>}
        {!me.done?<button className="btn" onClick={()=>{update(p,{done:true});p.toast('已结束，之后仍可回来收藏')}}>只结束，不收藏</button>:
          <button className="btn ghost small" onClick={()=>go('home')}>回园</button>}
      </div>
    </>}
    {me.done&&them.done&&!lit&&<TeaTable {...p}/>}
  </section>
}

function Light(p:Active){
  const {story:s,go,role}=p
  return <Panel title="桥灯" sub={(s.demo?'示例 · ':'')+when(s.time)+' · '+(s.kind==='daily'?'桥边抽题':'桃花共读')} back={()=>go('lights')}>
    <div className="lypair">
      {s.kind==='daily'?<h3 aria-level={2}>{s.title}</h3>:s.titleHidden?<h3 aria-level={2}>原事件已撤回</h3>:<EventTitle {...p}/>}
      <Views p={p} lamp/>
      {s.promise?.accepted && <Agreement {...p}/>}
      <TeaTable {...p}/>
      <div className="actions lyp-more">
        <button className="lyp-text" onClick={()=>go(s.kind,s.id)}>回到这次{s.kind==='daily'?'同题':'共读'} <ChevronRight size={14}/></button>
        <button className="lyp-text" onClick={()=>{update(p,{save:false});go('lights');p.toast('桥灯已收起，原交流仍可回看')}}>撤回{names[role]}的收藏同意</button>
      </div>
    </div>
  </Panel>
}

function TeaTable(p:Active){
  const {story:s,role}=p
  const lantern=!!s.turns[s.author].item, cup=!!s.turns[other(s.author)].item
  const done=lantern&&cup, placed=!!s.turns[role].item, item=role===s.author?'桥灯':'茶盏'
  const waiting=lantern?'添一盏茶':'放一盏灯'
  const wasLit=useRef(done)
  useEffect(()=>{
   if(done&&!wasLit.current)feedback('lit')
   wasLit.current=done
  },[done])
  function place(){
   if(placed)return
   update(p,{item})
   if(!lantern&&!cup)feedback('touch')
   p.toast(cup||lantern?'灯火亮了，茶也暖了':'已放好，等另一人来添一件')
  }
  return <section className={'lyp-table'+(done?' is-lit':'')}>
    <Keepsake key={s.id} lantern={lantern} cup={cup} time={s.time} mine={item} put={placed?undefined:place} promise={s.promise?.accepted?s.promise.text:undefined}/>
    <div className="lyp-scenery" aria-live="polite">
      <div><h3>灯下小桌</h3>
       <p>{done?names[s.author]+'和'+names[other(s.author)]+'，一灯一茶，坐在一起。':placed?'已放好'+item+'，等'+names[other(role)]+waiting+'。':cup||lantern?names[other(role)]+'已放好'+(cup?'茶盏':'桥灯')+'，等你'+waiting+'。':'你放'+item+'，谁先来都好。也可以下次再来。'}</p>
      </div>
      {done?<span className="lyp-finished"><Flame size={16}/>两人已点亮</span>:placed?<Switch {...p}/>:<button className="btn primary" onClick={place}>放上{item}</button>}
    </div>
  </section>
}
