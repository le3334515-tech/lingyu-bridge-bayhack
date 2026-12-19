import {useMemo,useState} from 'react'
import {useDuoHistory} from './duoHistory'
import {publicVisit} from './connected'
import {practice} from './lensPractice'
import {PortraitAI} from './PortraitAI'
import {historyItems,lenses,portrait,type HistoryItem,type Lens} from './portrait'
import type {Entry} from './self-book'
import type {Props} from './shared'
import './history-portrait.css'

const filters=[['all','全部'],['solo','单人灵语'],['duo','双人灵语']] as const
type Filter=typeof filters[number][0]
const describe:Record<Lens,string>={
  心理学:'把当时的感受、猜想和需要分开看。',
  社会学:'看看不同关系里，谁在承担责任，谁在协调彼此的期待。',
  MBTI:'从精力、信息、判断和安排四个角度对照。同一人可以用到两种方式。',
  荣格八维:'从八种方式回看，你先注意到了什么，又是怎么判断的。'
}
const date=(t:number)=>new Date(t).toLocaleDateString('zh-CN')
type Analysis=ReturnType<typeof portrait>
function Evidence({signal,index,selected,toggle}:{
  signal:Analysis['signals'][number];index:Map<string,HistoryItem>;selected:boolean;toggle:(label:string)=>void
}){
  const {label,hits,question}=signal
  const exercise=practice[label.split(' ')[0]]
  return <details className="hp-signal" data-picked={selected}>
    <summary><span>{label}</span><span>{selected?'已选':hits.length?hits.length+' 条':'对照'}</span></summary>
    <div>
      {hits.map(h=>{
        const row=index.get(h.key)!
        const at=h.at
        return <blockquote key={h.key}>
          <small>{date(row.time)} · {row.source} · {h.part}</small>
          <p>{h.text.slice(0,at)}<mark>{h.word}</mark>{h.text.slice(at+h.word.length)}</p>
        </blockquote>
      })}
      {exercise&&<div className="hp-inquiry">
        <p>{exercise[0]}</p>
        <button type="button" className="hp-pick" aria-pressed={selected} onClick={()=>toggle(label)}>
          {selected?'取消选择':'这次像我'}
        </button>
        {selected&&<p className="hp-try" role="status">试着说「{exercise[1]}」</p>}
      </div>}
      <p>{question}</p>
    </div>
  </details>
}

function Results({rows,lens}:{rows:HistoryItem[];lens:Lens}){
  const {signals,note,question,examples}=useMemo(()=>portrait(rows,lens),[rows,lens])
  const index=useMemo(()=>new Map(rows.map(row=>[row.key,row])),[rows])
  const groups=lens==='MBTI'?['精力从何而来','留意哪些信息','如何做判断','怎样安排生活']:null
  const visible=lens==='荣格八维'?signals:signals.filter(s=>s.hits.length)
  const [picked,setPicked]=useState<string[]>([])
  const interactive=lens==='MBTI'||lens==='荣格八维'
  function toggle(label:string){
    setPicked(prev=>prev.includes(label)?prev.filter(l=>l!==label):[...prev,label])
  }
  const line=(s:Analysis['signals'][number])=><Evidence key={s.label} signal={s} index={index}
    selected={picked.includes(s.label)} toggle={toggle}/>
  return <div className="portrait-results">
    <div className="hp-observation" aria-live="polite">
      <small>{rows.length?'本机回看 · '+rows.length+' 条记录':'自我对照'}　{describe[lens]}</small>
      <p>{note}</p>
      {!!examples.length&&<div className="hp-compare">
        {examples.map(h=><blockquote key={h.key}>
          <small>{h.kind==='solo'?'单人':'双人'} · {h.part} · {date(index.get(h.key)!.time)}</small>
          <p>{h.at>18?'…':''}{h.text.slice(Math.max(0,h.at-18),h.at)}<mark>{h.word}</mark>{h.text.slice(h.at+h.word.length,h.at+h.word.length+23)}{h.text.length>h.at+h.word.length+23?'…':''}</p>
        </blockquote>)}
      </div>}
      {question&&<strong>{question}</strong>}
    </div>
    {interactive&&<div className="hp-practice">
      <p>点开一项，选「这次像我」，试着把你的想法说出来。可多选。</p>
      {picked.length>0&&<div aria-live="polite" className="hp-expressions">
        <header><strong>这次我的做法</strong>
          <button className="sy-link" type="button" onClick={()=>setPicked([])}>清空选择</button>
        </header>
        <p>{picked.join('、')}</p>
      </div>}
    </div>}
    {groups?groups.map((title,i)=><div className="hp-pair" key={title}>
      <small>{title}</small><div className="hp-lines">{signals.slice(i*2,i*2+2).map(line)}</div>
    </div>):<div className="hp-lines">{visible.map(line)}</div>}
    <small>{interactive?'选择只用于本次对照，切换视角就清空，不计入原话。':''}
      {rows.length>0?'条数按记录统计，点开可核对原话。':''}不做人格定型或诊断。</small>
  </div>
}

function Methods(){
  return <details className="portrait-method">
    <summary>怎么看这些线索？</summary>
    <p>本机分析按中文短语查找线索。只读已保存的手记、主动存下的共读和旧共读里本人仍在分享的回答。示例、草稿和对方写的内容不参与。</p>
    {publicVisit&&<p>AI 深读需另行勾选原话，每次确认后才会发送。结果只供回看，不自动写入自卷。</p>}
    <p>同一条里的一类表达只算一次。转述、否定或反话仍可能误读。下方的资料提供回看角度，短语规则没有经过心理测验验证。</p>
    <ul>
      <li>参考 <a href="https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/thought-record/" target="_blank" rel="noreferrer">NHS 思维记录</a>，区分事实、感受和想法，寻找不同解释。</li>
      <li>参考 <a href="https://openstax.org/books/introduction-sociology-3e/pages/4-3-social-constructions-of-reality" target="_blank" rel="noreferrer">OpenStax 社会角色</a>，分辨一份责任里的压力，以及不同角色间的冲突。</li>
      <li>借用 Myers &amp; Briggs 基金会的<a href="https://www.myersbriggs.org/my-mbti-personality-type/the-mbti-preferences/" target="_blank" rel="noreferrer">四组偏好</a>和<a href="https://www.myersbriggs.org/unique-features-of-myers-briggs/type-dynamics-processes/" target="_blank" rel="noreferrer">八种心理过程</a>来提问，不给类型或分数。</li>
      <li><a href="https://pubmed.ncbi.nlm.nih.gov/2709300/" target="_blank" rel="noreferrer">McCrae 与 Costa 的研究</a>对人格二分提出质疑。<a href="https://pubmed.ncbi.nlm.nih.gov/11414368/" target="_blank" rel="noreferrer">Fleeson 的研究</a>也记录了同一个人在不同场合的变化。</li>
    </ul>
  </details>
}

type PortraitProps=Pick<Props,'role'|'stories'|'toast'|'go'>&{pages:Entry[];inspect:(page:Entry)=>void}
export function HistoryPortrait({role,stories,pages,toast,go,inspect}:PortraitProps){
  const {records,remove}=useDuoHistory(role)
  const [scope,select]=useState<Filter>('all')
  const [lens,change]=useState<Lens>('心理学')
  const [confirm,ask]=useState('')
  const items=useMemo(()=>historyItems(pages,records,stories,role),[pages,records,stories,role])
  const rows=useMemo(()=>scope==='all'?items:items.filter(r=>r.kind===scope),[items,scope])
  const solo=items.filter(r=>r.kind==='solo').length
  const saved=rows.filter(r=>r.kind==='duo'&&!r.story)
  const old=rows.filter(r=>r.story)
  function forget(id:string){
    if(confirm!==id){ask(id);return}
    if(!remove(id)){toast('未能移除，请检查本机存储权限');return}
    ask('')
    toast('已移除这次共读，画像已更新')
  }
  return <section className="history-portrait" aria-label="从历史记录看自己">
    <div className="hp-filter" role="group" aria-label="选择记录">
      {filters.map(([value,label])=><button key={value} aria-pressed={value===scope} onClick={()=>{select(value);ask('')}}>{label}</button>)}
    </div>
    <small className="hp-count">单人 {solo} 页 · 双人 {items.length-solo} 条　{publicVisit?'默认在本机分析':'仅在本机分析'}</small>
    <div key={scope}>
      <div className="hp-tabs" role="group" aria-label="回看视角">
        {lenses.map(name=><button className="lens-tab" key={name} onClick={()=>change(name)} aria-pressed={lens===name}>{name}</button>)}
      </div>
      {rows.length>0&&publicVisit&&<PortraitAI key={role} rows={rows} lens={lens}/>}
      {(rows.length>0||lens==='MBTI'||lens==='荣格八维')&&
        <Results key={JSON.stringify([lens,role,rows.map(r=>[r.key,r.time])])} rows={rows} lens={lens}/>}
      {rows.length>0?<>
      <details className="portrait-sources">
        <summary>查看原话依据 · {rows.length} 条</summary>
        <ol>{rows.map(row=><li key={row.key}>
          <header><strong>{row.source}</strong><small>{date(row.time)}</small>
            {row.page&&<button className="sy-link" onClick={()=>inspect(row.page!)}>打开手记</button>}
            {row.story&&<button className="sy-link" onClick={()=>go(row.story!,row.id)}>回看原页</button>}
          </header>
          {row.parts.map((p,i)=><p key={i}><small>{p.label}</small>{p.text}</p>)}
        </li>)}</ol>
      </details>
      {!!(old.length||saved.length)&&<details className="portrait-records">
        <summary>管理双人记录 · {saved.length+old.length} 条</summary>
        {!!saved.length&&<small>移除后，本机画像会更新，对方的记录不受影响。</small>}
        {saved.map(row=><article key={row.key} className="duo-record">
          <header><strong>{row.source}</strong><small>{date(row.time)}</small>
            {confirm===row.id&&<button className="sy-link" onClick={()=>ask('')}>取消</button>}
            <button className="sy-link" onClick={()=>forget(row.id)}>{confirm===row.id?'确认移除':'移除'}</button>
          </header>
          {row.parts.map(p=><p key={p.label}><small>{p.label}</small>{p.text}</p>)}
        </article>)}
        {old.map(row=><header key={row.key}><strong>{row.source}</strong><small>{date(row.time)}</small>
          <button className="sy-link" onClick={()=>go(row.story!,row.id)}>去原页撤回</button></header>)}
      </details>}
      </>:<div className="portrait-results hp-empty">
      <p>还没有{scope==='all'?'':scope==='solo'?'单人':'双人'}记录可供回看。</p>
      {scope!=='duo'&&<p>在「观心」写下一件小事，私存到自卷。</p>}
      {scope!=='solo'&&<p>双人结灯后点「存入我的自卷」，只留下你写的三段话。</p>}
      </div>}
    </div>
    <Methods/>
  </section>
}
