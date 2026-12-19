import {useLayoutEffect,useRef,useState} from 'react'
import {Sparkles} from 'lucide-react'
import {ChoiceDeck} from './ChoiceDeck'
import {api,publicVisit,useLive} from './connected'
import {consultPortrait} from './portraitRequest'
import type {Lens} from './portrait'
import {distinctEntry,observed,passage,type Entry} from './self-book'

const lenses=[
 {id:'feeling',title:'心理学',art:'water',text:'回看当时做了什么，分清感受、期待和自己的理解。'},
 {id:'role',title:'社会学',art:'walk',text:'把关系和场合放在一起，看看自己当时承担了什么角色。'},
 {id:'jung',title:'荣格八维',art:'moon',text:'借八种观察与判断的方向，找一个贴近这次选择的角度。'},
 {id:'mbti',title:'MBTI',art:'tea',text:'从这次做决定的偏好出发，给自己留出另一种可能。'}
] satisfies {id:string;title:Lens;art:string;text:string}[]
const prompts:Record<string,string>={
 feeling:'把当时发生的事和自己的理解分开，你最希望被听见的是哪一种感受？',
 role:'如果换成同事、朋友或约会对象，你会怎样开口？',
 jung:'回想那一刻，你先留意到眼前的细节，还是先想起以前的经验？',
 mbti:'做这次选择时，你更想提前定下来，还是想暂时保留几个可能？'
}
type Result={anchor:string;secondAnchor?:string;thought:string;question:string;focus?:string}
interface Props{entry?:Entry;step?:number;pages?:Entry[];useDraft:(result:string,pages:Entry[],lens:string)=>void}

// Entering reflection updates the draft timestamp even when its text is
// unchanged. Compare the content and only ever read from the saved copy.
function evidence(e:Entry){
 return JSON.stringify([e.fact,e.context,e.view,e.ask,e.after,e.answers,e.origins])
}
function ownAnswers(e:Entry,step?:number){
 return e.answers.slice(0,step).filter((_,i)=>!e.origins?.[i]||e.origins[i]==='本人填写')
}
function preview(e:Entry,step?:number){
 if(!publicVisit)return passage(e,step)
 return [e.fact,e.context,e.view,...ownAnswers(e,step),step===undefined?e.after:'']
  .flatMap(s=>s.split(/\r\n?|\n/)).map(s=>s.trim()).filter(Boolean).join('\n')
}

// No stored consent. Changing the chosen lens, evidence, or destination invalidates the preview.
function Consultation({lens,records,useDraft,step}:{lens:string;records:Entry[];useDraft:Props['useDraft'];step?:number}){
 const {service,member}=useLive()
 const provider=publicVisit?'阿里云百炼 DeepSeek':service?.model.remote
 const title=lenses.find(l=>l.id===lens)!.title
 const [rejected,reject]=useState(false)
 const [authorized,allow]=useState(false),[result,set]=useState<Result>()
 const [issue,error]=useState(''),[waiting,busy]=useState(false)
 const controller=useRef<AbortController|undefined>(undefined)
 useLayoutEffect(()=>()=>controller.current?.abort(),[])
 const feedback=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  if(waiting||result||issue||rejected)feedback.current?.scrollIntoView?.({block:'center',inline:'nearest',behavior:'instant'})
 },[waiting,result,issue,rejected])
 const [omitted,omit]=useState<string[]>([])
 const lines=records.map((r,i)=>preview(r,step).split('\n').filter(s=>s.trim()).map((text,j)=>({text,key:i+'.'+j})))
 const passages=lines.map(page=>page.filter(line=>!omitted.includes(line.key)).map(line=>line.text).join('\n').trim())
 const tooLong=passages.some(s=>s.length>1200)
 const tooShort=publicVisit&&!passages.some(t=>t.length>=2)
 const valid=!tooShort&&!tooLong&&passages.every(Boolean)&&new Set(passages).size===passages.length
 function cancel(){
  controller.current?.abort()
  controller.current=undefined
  busy(false)
  allow(false)
 }
 function reset(dismiss=false){
  cancel();set(undefined);error('');reject(dismiss)
 }
 async function ask(){
  if(!provider||!authorized||!valid||waiting||controller.current)return
  const c=new AbortController()
  controller.current=c
  busy(true);error('');allow(false);set(undefined)
  try{
   const answer=publicVisit?await consultPortrait(title,passages,c.signal,!!issue):
    await api<Result>('guide',{kind:'perspective',provider,passages,lens,step,consent:true},c.signal)
   if(!c.signal.aborted)set(answer)
  }catch(e){if(!c.signal.aborted)error((e as Error).message)}
  finally{if(controller.current===c){controller.current=undefined;busy(false)}}
 }
 return <div className="sy-stack">
  {!result&&!rejected&&<blockquote className="sy-quote"><small>本地示例 · 给自己的问题</small><p>{prompts[lens]}</p></blockquote>}
  {lens==='jung'&&<small>可从八个角度回想。内倾感觉看经验，外倾感觉看现场，内倾直觉看方向，外倾直觉看可能，内倾思维看逻辑，外倾思维看效率，内倾情感看价值，外倾情感看关系。</small>}
  {lens==='mbti'&&<small>可以回看你怎样恢复精力、留意信息、做判断和安排行程。一次选择不会决定你的类型。</small>}
  {!provider?<small>当前未接入联网分析。这里是本地提问，没有发送文字。</small>:
   !publicVisit&&service?.external&&!member?<small>请先登录，才能使用主机已配置的联网分析。</small>:
   records.some(p=>p.demo)?<small>示例只用来练习，不会交给联网模型。</small>:
   <>
    <div className="sy-preview">
     <strong>{result||rejected?'本次已发送给':'本次拟发送给'} {provider}</strong>
     <small>可以去掉任何一行。每页至少留一行，原手记保持不变。</small>
     {lines.map((page,i)=><div className="sy-page-lines" key={i}>
      {page.map(({key,text})=><label key={key}>
       <input type="checkbox" checked={!omitted.includes(key)} disabled={waiting&&!publicVisit} onChange={e=>{
        reset()
        omit(e.target.checked?omitted.filter(k=>k!==key):[...omitted,key])
       }}/><span>{text}</span>
      </label>)}
     </div>)}
    </div>
    {!valid&&<small role="alert">{tooShort?'请至少保留两个字。':tooLong?'每页最多 1200 字，请去掉几行。':'请为每页保留内容不同的原话。'}</small>}
    <div ref={feedback} className="sy-feedback sy-stack">
     {result?<div className="sy-notes sy-stack" role="status">
      <strong className="hp-ai-focus">{title}{result.focus&&' · '+result.focus}</strong>
      <small>{publicVisit?'DeepSeek':'联网模型'} · 待核对　依据「{result.anchor}」{result.secondAnchor&&<> 与「{result.secondAnchor}」</>}</small>
      <p>{result.thought}</p>
      <p className="sy-followup">{result.question}</p>
      <div className="actions">
       <button className="btn small primary" onClick={()=>{useDraft(result.thought,records,title);set(undefined)}}>{step===undefined?'放入待确认画像':'用这句改写'}</button>
       <button className="btn small ghost" onClick={()=>reset(true)}>这不像我</button>
       <button className="sy-link" onClick={()=>reset()}>重新分析</button>
      </div>
     </div>:rejected?<div className="sy-rejected sy-row" role="status">
      <span>已撤下这次建议，未写入自卷。</span>
      <button className="sy-link" onClick={()=>reset()}>重新分析</button>
     </div>:waiting?<div role="status" className="sy-row">在读你选的文字…<button className="sy-link" onClick={cancel}>取消</button></div>:<>
      <small>{publicVisit?'只发送勾选的原话和「'+title+'」视角。':'只发送勾选的文字、视角和当前问题类别。'}外部服务可能保留这些文字，请先去掉姓名和联系方式。</small>
      {issue&&<small role="alert">{issue} 请重新勾选授权后再发送。</small>}
      <label className="sy-check">
       <input type="checkbox" checked={authorized} disabled={!valid} onChange={e=>allow(e.target.checked)}/>
       只同意这一次联网分析
      </label>
      <button className="btn small primary" disabled={!authorized||!valid} onClick={ask}>确认发送上方文字</button>
     </>}
    </div>
   </>}
 </div>
}

export function Perspective({entry,step,pages=[],useDraft}:Props){
 const {service,member}=useLive()
 const [open,expand]=useState(false),[lens,select]=useState('')
 const [ids,choose]=useState<string[]>([])
 const choices=pages.filter(e=>!e.demo&&(publicVisit?!!e.fact.trim():observed(e)))
 const saved=publicVisit&&entry&&!entry.demo?choices.find(e=>e.id===entry.id&&evidence(e)===evidence(entry)):undefined
 const records=entry?(publicVisit?saved?[saved]:[]:[entry]):choices.filter(e=>ids.includes(e.id))
 const distinct=new Set(records.map(distinctEntry))
 const ready=entry?records.length===1:records.length>=2&&records.length<=4&&distinct.size===records.length
 return <section className={'sy-lens'+(open?' is-open':'')}>
  <button className="sy-link" aria-expanded={open} onClick={()=>expand(!open)}><Sparkles size={15}/>{open?'收起视角':entry?'换个视角看这一次':'从几页手记看自己'}</button>
  {open&&<div className="sy-stack">
   <small>{publicVisit?'本地提问无需联网。核对已保存的原话后，可选择用 DeepSeek 分析。':'选一个视角，先看本地提问。这里不做诊断、打分或性格定型。'}</small>
   <ChoiceDeck options={lenses} label="选择回看视角" value={lens} onSelect={select}/>
   {entry&&!ready&&<>
    {lens&&<blockquote className="sy-quote"><small>本地提问</small><p>{prompts[lens]}</p></blockquote>}
    <small>{entry.demo?'示例只供练习，不会发送。':'这次修改还没保存。点「先到这里」，再点「保存给自己」，到「自卷」打开「AI 深读」。'}</small>
   </>}
   {!entry&&lens&&<>
    <small>勾选 2 至 4 页相似的真实记录，草稿与示例不会参与。</small>
    {choices.map(e=><label className="sy-check" key={e.id}>
      <input type="checkbox" checked={ids.includes(e.id)} disabled={ids.length>=4&&!ids.includes(e.id)}
       onChange={e2=>choose(e2.target.checked?[...ids,e.id]:ids.filter(i=>i!==e.id))}/>
      <span>{e.fact}<small>{e.context}　{(publicVisit?ownAnswers(e):e.answers).find(Boolean)}</small></span>
    </label>)}
    {!ready&&<blockquote className="sy-quote"><small>本地示例</small><p>{prompts[lens]}</p></blockquote>}
    {!ready&&<small>{!publicVisit&&!service?.model.remote?'当前未接入联网分析。':''}{choices.length<2?
     (publicVisit?'先保存两页手记再对照。只有一页时，可用上方的「AI 深读」。':'先保存两页有本人回答的观心手记，再试着对照。'):
     '请选取不同场合或事件的记录。'}</small>}
   </>}
   {lens&&ready&&<Consultation lens={lens} step={step} useDraft={(text,subset,title)=>{useDraft(text,subset,title);expand(false);choose([])}}
    key={JSON.stringify([member?.uid,service?.model.remote,lens,step,records.map(p=>[p.id,p.time,preview(p,step)])])} records={records}/>}
  </div>}
 </section>
}
