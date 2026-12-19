import {useState} from 'react'
import {ChevronsDownUp,Feather,Maximize2,Check} from 'lucide-react'
import {media} from './media'
import {other,type Role} from './shared'
import Voice from './Voice'
import './reading-cards.css'

type Props={
 role:Role; names:Record<Role,string>; tide:boolean; sent:boolean; sending:boolean
 mine:string; theirs?:string; peerStatus:string; prompt:string[]; animate:boolean
 opened?:Role; showCard:(who?:Role)=>void; write:(text:string)=>void
}

// A single arch and its reflection, drawn in the foil colour of the reverse.
function Bridge(){
 return <svg className="card-bridge" viewBox="0 0 200 155" fill="none" stroke="currentColor"
   strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <circle cx="100" cy="74" r="66" strokeWidth="1" opacity=".7"/>
  <circle cx="100" cy="74" r="61" strokeWidth=".75" opacity=".55"/>
  <circle cx="116" cy="50" r="18" fill="currentColor" stroke="none" opacity=".88"/>
  <path d="M48 61q13-1 23-8t19-7M145 70l11-5 10 4M62 36q4-1 8 3 1-6 10-8M83 31q3-1 5 1 2-4 6-4"/>
  <path d="M12 96Q100 24 188 96M11 100Q100 29 189 100" strokeWidth="2.3"/>
  <path d="M22 86v-9m18-2v-9m20 0V55m20 5V49m20 9V46m20 14V49m20 17V55m20 20v-9m18 20v-9M22 80Q100 22 178 80"/>
  <path d="M22 100q10-9 30-13v13h10c11-39 65-39 76 0h10V87q16 3 30 13M4 100h70m50 0h72M82 100h36"/>
  <path d="M42 108h44m25 0h46M67 114h51m13 0h10M84 120h43m-33 6h16" opacity=".8"/>
 </svg>
}

function Owner({who,name,mine}:{who:Role;name:string;mine:boolean}){
 return <span className="card-owner"><img alt="" src={media('./art/'+who+'.webp')}/>
  <span>{name}{mine?' · 我':''}</span>
 </span>
}

function Reverse({who,name,status}:{who:Role;name:string;status:string}){
 return <div className="card-reverse">
  <Owner who={who} name={name} mine={false}/>
  <Bridge/>
  <span className="card-progress" role="status" aria-atomic="true" data-state={status}>
   {status==='已完成'?<Check size={17}/>:<i/>}{status}
  </span>
 </div>
}

export function ReadingCards({role,names,tide,sent,sending,mine,theirs,peerStatus,prompt,opened,showCard,write,animate}:Props){
 const peer=other(role)
 const editable=!tide&&!sent
 const title=tide?'同一件事，两个人的记忆':prompt[0]
 // Folding a full-page reading must not restart the reveal animation.
 const [read,markRead]=useState(false)
 const turn=tide&&animate&&!read
 function front(who:Role){
  const own=who===role,words=own?mine:theirs
  const label=editable?(words?'继续书写':'点开书写'):'展开阅读'
  return <div className="card-paper">
   <Owner who={who} name={names[who]} mine={own}/>
   <div className="card-lines">
    {words&&<p className={own&&sent&&!tide?'duo-written':undefined}>{words}</p>}
   </div>
   <button type="button" className="card-open" onClick={()=>{if(tide)markRead(true);showCard(who)}}
    aria-label={(own?'我的牌':names[who]+'的牌')+'，'+label}>
    {editable?<Feather size={18}/>:<Maximize2 size={15}/>}{label}
   </button>
  </div>
 }
 return <>
  <h2>{title}</h2>
  <div className={'duo-hand'+(tide?' duo-pair':'')} hidden={!!opened}>
   <article className="duo-card mine" data-face="front">{front(role)}</article>
   <article className="duo-card peer" data-face={tide?'front':'back'}>
    <div className={'card-turn'+(turn?' reveal':'')}>
     {tide&&front(peer)}
     {!tide?<Reverse who={peer} name={names[peer]} status={peerStatus}/>:
      turn&&<div className="card-before" aria-hidden="true"><Reverse who={peer} name={names[peer]} status="已完成"/></div>}
    </div>
   </article>
  </div>
  {opened?<section className="duo-editor" aria-label={opened===role?'我的牌':names[peer]+'的牌'}>
   <div className="card-top">
    <Owner who={opened} name={names[opened]} mine={opened===role}/>
    <button className="card-fold" type="button" disabled={sending} onClick={()=>showCard()}>
     <ChevronsDownUp size={16}/>收起
    </button>
   </div>
   {editable?<div className="voice-field">
    <textarea className="field" rows={5} maxLength={500} placeholder={prompt[1]} aria-label={prompt[0]}
     aria-describedby="duo-note" value={mine} readOnly={sending} onChange={e=>write(e.target.value)}/>
    <Voice text={mine} write={write} label="落子" max={500}/>
   </div>:<p className="card-full" tabIndex={0}>{opened===role?mine:theirs}</p>}
  </section>:null}
  {opened&&!tide&&<div className="card-foot">
   <span role="status">{names[peer]} · {peerStatus}</span>{editable&&<span>{mine.length} / 500</span>}
  </div>}
  {editable&&<small id="duo-note" hidden={!!opened}>{prompt[2]}</small>}
 </>
}
