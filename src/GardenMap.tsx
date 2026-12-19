import {useLayoutEffect,useRef,useState} from 'react'
import {BookOpenText,PenLine,ChevronRight} from 'lucide-react'
import {names,localNames,type Go} from './shared'
import {feedback} from './sound'
import {media} from './media'
import './garden-map.css'

export function Nicknames({edit=false,go}:{edit?:boolean;go:Go}){
 const [show,toggle]=useState(false)
 const [pair,update]=useState(()=>localNames())
 const [done,set]=useState(()=>{try{return !!localStorage.getItem('lingyu.names.v1')}catch{return false}})
 const [issue,error]=useState('')
 const box=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{if(!show)return;const el=box.current!;if(el.showModal)el.showModal();else el.setAttribute('open','');return()=>el.close?.()},[show])
 function submit(skip=false){
  const value=skip?localNames():{a:pair.a.trim()||'小满',b:pair.b.trim()||'云舟'}
  if(value.a===value.b){error('给两个人取不同的名字，交接时更好认。');return}
  try{localStorage.setItem('lingyu.names.v1',JSON.stringify(value))}catch{error('暂时无法保存，请允许本地存储，或先跳过。');if(!skip)return}
  Object.assign(names,value);update(value);set(true);toggle(false)
  window.dispatchEvent(new Event('lingyu:named'))
  if(!skip){feedback('paper');if(!edit)go('guide')}
 }
 return <>
  {edit?<div className="mix-row"><div><strong>园中昵称</strong><small>{names.a} 与 {names.b} · 本机演示</small></div><button className="btn small" onClick={()=>{update(localNames());toggle(true)}}>修改昵称</button></div>:!done?<div className="first-names">
    <button onClick={()=>toggle(true)}><PenLine size={15}/>在园子里，想让对方怎么叫你？</button>
    <button onClick={()=>submit(true)}>跳过</button></div>:<button className="edit-names" onClick={()=>toggle(true)}><PenLine size={14}/>改名</button>}
  {show&&<dialog className="named-dialog" ref={box} aria-labelledby="name-question" onCancel={()=>toggle(false)} onClick={e=>{if(e.target===box.current)toggle(false)}}>
    <form onSubmit={e=>{e.preventDefault();submit()}}>
     <img src={media('./mark.svg')} alt="" width="54" height="54"/>
     <h2 id="name-question">在园子里，想让对方怎么叫你？</h2>
     <div className="name-pair">{(['a','b'] as const).map((key,i)=><label key={key}>{i?'对岸':'近岸'}<input className="field" aria-label={i?'对岸昵称':'近岸昵称'} value={pair[key]} autoComplete="off" maxLength={8} onFocus={e=>e.target.select()} onChange={e=>{error('');update({...pair,[key]:e.target.value})}}/></label>)}</div>
     <p role="status">{issue||'只改变本机称呼。练习仍由小满和云舟带路。'}</p>
     <div className="actions"><button className="btn primary">{edit?'保存昵称':'取好名字，去游园'}</button><button type="button" className="btn ghost" onClick={()=>edit?toggle(false):submit(true)}>{edit?'取消':'先跳过'}</button></div>
    </form>
  </dialog>}
 </>
}

export function GardenMap({go,online,paired}:{go:Go;online:boolean;paired:boolean}){
 const lanes=[
  {title:'单人灵语',pic:'solo',target:'single',hint:'用「观心」记事，在「自卷」回看。'},
  {title:'双人灵语',pic:'together',target:'duo',hint:!online?'打开联机版，两人到齐后自动开始。':paired?'两人到齐后自动开始。':'首次用同行码结伴，两人到齐后自动开始。'}
 ] as const
 return <>
  <section className="orchard-map" aria-label="选择灵语">
   <div className="orchard-forks">{lanes.map(({title,pic,target,hint})=><section key={target}>
    <img src={media('./art/guide-'+pic+'.webp')} loading="lazy" alt=""/>
    <h3><button type="button" onClick={()=>{feedback('paper');go(target)}}>{title}<ChevronRight size={17}/></button></h3>
    <p>{hint}</p>
   </section>)}</div>
  </section>
  <h3 className="orchard-origin"><BookOpenText size={18}/>桃花共读</h3>
 </>
}
