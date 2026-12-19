import {media} from './media'
import { useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, ChevronRight, Flame, LockKeyhole, Mail, RefreshCw, Repeat2, RotateCcw } from 'lucide-react'
import { names, other, uid, isLight, type Piece, type Role, type Props, type Story, type Turn } from './shared'
import { Panel } from './ui'
import Scroll from './Scroll'
import './pair.css'

const cards = [
  ['luo', '落子', '这件事是从哪一步开始的？'],
  ['chao', '听潮', '如果重来一次，你还会做同样的选择吗？'],
  ['gen', '寻根', '这种反应，你以前也有过吗？想说的话，可以讲一点。'],
  ['deng', '结灯', '下次遇到类似的事，有什么是你们愿意一起试的？'],
]
const questions = [
  ['临时改约时，你更想先听到什么？', '为什么要改时间', '下次什么时候见', '一句「我也很想见你」'],
  ['难得一起放空的下午，你会怎么过？', '沿着河边一直走', '找间小店喝茶', '窝在沙发上听歌'],
  ['忙了一天才看到消息，你会先说什么？', '说说今天忙了什么', '先问问对方怎么样', '打个电话慢慢说'],
  ['下雨了，伞只够一个半人撑，你会？', '靠近一点慢慢走', '先去屋檐下躲雨', '再去买一把伞'],
  ['收到一份惊喜，你会怎样表达喜欢？', '当下就说出来', '悄悄准备一份回礼', '拍张照好好收藏'],
  ['有一点不开心的时候，你想要怎样的陪伴？', '一起把话聊开', '安静地坐在身边', '给我一点独处时间'],
]
const fridayText = '周五的晚饭改到周日，我回了一句「都行」。'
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
const art = (name:string) => <img src={media('./art/'+name+'.svg')} alt="" draggable={false}/>
const update = ({story,put,role}:Active, fields:Partial<Turn>, extra:Partial<Story>={}) => {
  put({...story,...extra,turns:{...story.turns,[role]:{...story.turns[role],...fields}}})
}
const privateText = (t:Turn, key:string) => typeof t[key]==='string' ? t[key] : ''

function Stories({p,items,lights=false}:{p:Props;items:Story[];lights?:boolean}) {
  return <div className="lyp-list">{items.map(s=>{
    const me=s.turns[p.role], peer=s.turns[other(p.role)]
    const status = isLight(s) ? (me.item && peer.item ? '小桌已点亮' : '灯下小桌') :
      !me.confirmed ? '等你回应' : !peer.confirmed ? '等对方回应' :
      peer.save && !me.save ? '待你收藏' : me.save ? '等对方收藏' :
      peer.done && me.done ? '已结束' : s.revealed ? '继续回看' : '一起揭晓'
    return <button type="button" key={s.id} className="lyp-row" onClick={()=>p.go(lights?'lights':s.kind,s.id)}>
      {art(lights?'deng':s.kind==='daily'?'daily':'luo')}
      <span><strong>{titleFor(s,p.role)}</strong>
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
      back={id?()=>go('daily'):undefined}>
      <div className="lypair"><Question {...p}/>
        {!id && list.length>0 && <><h3 className="lyp-sep">往日同题</h3><Stories p={p} items={list}/></>}
      </div>
    </Panel>
  }
  return <Panel title={lights?'桥灯':'桃花共读'}
    sub={lights?'每一盏灯，都留着两个人愿意收藏的原话。':'从一件小事开始，翻开两个人的不同读法。'}>
    <div className="lypair">
      {!lights && <div className="actions"><button type="button" className="btn primary" onClick={()=>go('solo')}>先理一理，发起共读 <ArrowRight size={16}/></button><button type="button" className="btn" onClick={()=>go('scroll')}>横屏翻牌示例</button></div>}
      {list.length?<Stories p={p} items={list} lights={lights}/>:<p className="muted">{lights?'两人都同意收藏后，就能在这里重温那段对话。':'暂时没有进行中的共读。'}</p>}
    </div>
  </Panel>
}

function Switch(p:Props){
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

function Question(p:Props & {story?:Story}){
  const [index,setIndex]=useState(0)
  const [choice,setChoice]=useState('')
  const s=p.story, [title,...options]=s?[s.title,...s.options!]:questions[index]
  function submit(){
    if(!choice) return
    const next:Story=s??{id:uid(),kind:'daily',time:Date.now(),author:p.role,title,options,turns:{a:{pieces:[]},b:{pieces:[]}}}
    update({...p,story:next},{pieces:[piece(choice,'我的选择')],confirmed:true})
    if(!s) p.go('daily',next.id)
  }
  return <>
    <div className="lyp-qhead">{art('daily')}<h3>{title}</h3>
      {!s&&<button className="lyp-text" onClick={()=>{setChoice('');setIndex((index+1)%questions.length)}}><RefreshCw size={14}/> 换一题</button>}
    </div>
    <div className="lyp-opts" aria-label="选择答案">
      {options.map((op,i)=><button type="button" key={op} aria-pressed={op===choice} onClick={()=>setChoice(op)}>
        <span>{'ABC'[i]}</span>{op}{op===choice&&<Check size={18}/>}
      </button>)}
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
  const open=()=>put({...s,revealed:true})
  if(!s.revealed && !lamp) return <div className="lyp-reveal">
    <button className="lyp-backs" onClick={open} aria-label="滑开两岸的牌"
      onPointerDown={e=>{origin.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{if(origin.current!==null && Math.abs(e.clientX-origin.current)>30) open();origin.current=null}}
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
        <h4>{names[r]}<small>{own?'我':'对岸'}</small></h4>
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
  const value=privateText(p.story.turns[p.role],field)
  const change=(v:string)=>update(p,{[field]:v})
  return <div className="lyp-draft">
    {preview ? <>
      <small>{names[other(p.role)]}{field==='answerDraft'?'揭晓后':'将'}看到的内容</small>
      <blockquote>{value.trim()}</blockquote>
      <div className="actions"><button className="btn primary" disabled={!value.trim()} onClick={()=>{onSend(value.trim());show(false)}}>确认分享</button>
        <button className="btn" onClick={()=>show(false)}>继续修改</button></div>
    </>:<>
      <label>{label}<textarea className="field" placeholder={placeholder} value={value} maxLength={600} rows={3} onChange={e=>change(e.target.value)}/></label>
      <div className="actions"><button className="btn primary" disabled={!value.trim()} onClick={()=>show(true)}>预览分享</button>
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
  return <Panel title="桥边抽题" sub={me.confirmed?s.title:names[s.author]+' 邀你回答一道日常题。'} back={()=>go(p.inList?'home':'daily')}>
    <div className="lypair">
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
  const status = !started?'翻开落子，查看邀请':!me.confirmed?'翻开听潮，写下想法':!them.confirmed?'等'+names[peer]+'回应':
    !unlocked?'两人都已确认，翻开听潮揭晓':isLight(s)?'已收进桥灯':them.save&&!me.save?'对方想收藏，翻开结灯确认':'翻牌回看两岸的心意'
  return <Panel wide title="桃花共读" sub={<>{s.demo?'示例 · ':''}{names[s.author]}发起 · {status}</>} back={()=>go('read')}>
    <div className="lypair">
      <EventTitle {...p}/>
      <Scroll index={step} onSelect={setStep}>
      <section className="lyp-stage" key={step}>
        <h3>{cards[step][2]}</h3>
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
      </Scroll>
    </div>
  </Panel>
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
    {excerpt===null?<><label>我的私密笔记<textarea ref={input} className="field" rows={3} maxLength={1200} placeholder="想不到也没关系，可以跳过。" value={text} onChange={e=>update(p,{rootDraft:e.target.value})}/></label>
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
          <button className="btn primary" onClick={()=>{update(p,{done:true,save:true});p.toast(them.save?'两人已确认，桥灯亮了':'已同意，等另一人确认')}}><Bookmark size={16}/>同意收藏为桥灯</button>}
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
      {s.kind==='daily'?<h3>{s.title}</h3>:s.titleHidden?<h3>原事件已撤回</h3>:<EventTitle {...p}/>}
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
  return <section className={'lyp-table'+(done?' is-lit':'')}>
    <div className="lyp-scenery">
      <h3>灯下小桌</h3>
      <p>{done?'一灯，一盏，恰好两个人。':placed?'已放好'+item+'，等'+names[other(role)]+'来添一件。':'每人放一样物件，点亮这方小景。'}</p>
      {done?<span className="lyp-finished"><Flame size={16}/>两人已点亮</span>:placed?<Switch {...p}/>:<button className="btn small primary" onClick={()=>{update(p,{item});p.toast(cup||lantern?'灯火亮了，茶也暖了':'已暂存，等另一人来添一件')}}>放上{item}</button>}
    </div>
    <svg viewBox="0 0 320 184" aria-label={done?'桥灯发亮，茶盏升起热气':'灯下小桌，'+(lantern?'已放桥灯':cup?'已放茶盏':'正在等候两人')} role="img">
      <defs>
        <radialGradient id="lyp-glow"><stop stopColor="#ffea8a"/><stop offset="1" stopColor="#ffa84e" stopOpacity="0"/></radialGradient>
        <linearGradient id="lyp-wood" x2=".4" y2="1"><stop stopColor="#ae6745"/><stop offset=".5" stopColor="#955337"/><stop offset="1" stopColor="#773921"/></linearGradient>
        <linearGradient id="lyp-paper"><stop stopColor="#cf341c"/><stop offset=".5" stopColor="#ffcb78"/><stop offset="1" stopColor="#b7381e"/></linearGradient>
      </defs>
      <circle cx="191" cy="112" r="108" stroke="#b3774f" strokeWidth="3" fill="#fff6df" opacity=".6"/>
      <path d="M81 114 Q111 89 125 88T171 54Q185 47 209 79T258 82Q277 64 296 113L294 132H87" fill="#92a49b" opacity=".3"/>
      <path d="M85 113Q104 69 154 99T224 95T290 105V126H85Z" fill="#758e87" opacity=".28"/>
      <path d="M313 6Q271 35 250 34T187 19M263 32Q250 47 224 53M232 33L222 14M279 26Q264 17 260 6" fill="none" stroke="#794532" strokeWidth="2.4" strokeLinecap="round"/>
      {[[199,21],[225,17],[219,29],[235,48],[259,33],[264,11],[287,28],[245,22],[217,55]].map(([x,y],i)=><g transform={'translate('+x+' '+y+') rotate('+(i*31)+')'} key={i} fill={i%2?'#d87567':'#eaa69a'}>
        {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+')'} rx="2.1" ry="3.5" cy="-3.5"/>)}<circle r="1.9" fill="#bc5034"/>
      </g>)}
      <path d="M81 135L89 184H99L100 146H251L254 184H265L273 130" fill="#613727"/>
      <ellipse cx="176" cy="133" rx="123" ry="27" fill="#542f20"/>
      <ellipse cx="176" cy="126" rx="123" ry="27" fill="url(#lyp-wood)" stroke="#713e2a"/>
      <ellipse cx="176" cy="126" rx="117" ry="23" fill="none" stroke="#deb07d" opacity=".4"/>
      {lantern&&<g>
        <ellipse cx="139" cy="125" rx="43" ry="8" fill="#422b21" opacity=".35"/>
        {done&&<circle className="lyp-glow" cx="126" cy="90" r="73" fill="url(#lyp-glow)"/>}
        <path d="M112 55Q126 29 140 55" stroke="#75422f" strokeWidth="2" fill="none"/>
        <path d="M102 62L114 54H138L150 62L153 115L140 124H112L99 115Z" fill={done?'url(#lyp-paper)':'#d49274'} stroke="#653724" strokeWidth="3"/>
        <path d="M102 62H150M100 115H152M113 63L111 115M139 63L141 115" stroke="#75341d" strokeWidth="3"/>
        <path d="M101 68H150M100 109H152" stroke="#854224" fill="none"/>
        {done&&<path d="M125 103Q115 100 124 92Q126 88 125 85Q140 101 125 103" fill="#fffbe5"/>}
      </g>}
      {cup&&<g>
        <ellipse cx="219" cy="136" rx="41" ry="7" fill="#522d21" opacity=".4"/>
        <ellipse cx="214" cy="132" rx="37" ry="6" fill="#bdcaab" stroke="#54685c"/>
        <path d="M184 111L244 111Q238 134 214 134T184 111" fill="#f6f0cf" stroke="#54685c" strokeWidth="1.5"/>
        <ellipse cx="214" cy="111" rx="30" ry="6" fill="#ffeec5" stroke="#54685c" strokeWidth="1.5"/>
        <ellipse cx="214" cy="112" rx="25" ry="3.8" fill="#b97935"/>
        {done&&<g stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round">
          <path className="lyp-steam" d="M206 103Q215 93 206 84T207 62"/><path className="lyp-steam" d="M220 103Q228 95 219 88T219 69"/>
        </g>}
      </g>}
    </svg>
  </section>
}
