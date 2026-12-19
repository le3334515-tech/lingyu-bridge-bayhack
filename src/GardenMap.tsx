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

export function GardenMap({go,member}:{go:Go;member:boolean}){
 const lanes=[
  {title:'想理一理',pic:'solo',stops:[['观心','solo'],['自卷','profile']]},
  {title:'想聊一件事',pic:'together',stops:[['桃花共读',member?'read':'scroll'],['结灯','lights']]},
  {title:'想一起玩',pic:'daily',stops:[['游园','visits'],['桥边抽题','daily'],['小游戏','visits','game']]}
 ]
 return <section className="orchard-map" aria-label="游园图">
  <div className="orchard-origin"><BookOpenText size={17}/>入园</div>
  <div className="orchard-forks">{lanes.map(({title,pic,stops})=><section key={title}>
   <img src={media('./art/guide-'+pic+'.webp')} loading="lazy" alt=""/>
   <h3>{title}</h3>
   <div>{stops.map(([name,target,detail],i)=><button key={name} type="button" onClick={()=>{feedback('paper');go(target as Parameters<Go>[0],detail)}}>{i!==0&&<ChevronRight size={13}/>}{name}</button>)}</div>
  </section>)}</div>
 </section>
}
