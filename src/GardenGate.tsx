import {useLayoutEffect,useState,type ReactNode} from 'react'
import {dieFaces,pips} from './die'
import {ChevronRight} from 'lucide-react'
import {live,publicVisit} from './connected'
import {names,other,type Props} from './shared'
import {Panel} from './ui'
import {quiet} from './Journey'
import {useOuting,type Destination} from './outing'
import {places,type Visit} from './visits'
import {GardenArt} from './GardenArt'
import './garden-gate.css'

const tiles:{id:Destination;title:string;tag:string}[]=[
 {id:'daily',title:'桥边抽题',tag:'一题，两种心意'},
 ...places.filter(p=>p.id!=='game'),
 {id:'letters',title:'西窗传笺',tag:'写一封信给你'},
 {id:'album',title:'同游拾景',tag:'把此刻收进相册'},
 {id:'lights',title:'回望桥灯',tag:'重读共同的约定'}
]

function Die({value,rolling}:{value:number;rolling:boolean}){
 const [progress,setProgress]=useState(0)
 useLayoutEffect(()=>{
  if(!rolling)return
  const start=performance.now()
  let frame=requestAnimationFrame(tick)
  function tick(now:number){
   const t=Math.min(1,Math.max(0,(now-start)/970))
   setProgress(t)
   if(t<1)frame=requestAnimationFrame(tick)
  }
  return()=>cancelAnimationFrame(frame)
 },[rolling])
 const faces=dieFaces(value,rolling?progress:1)
 return <div className={'garden-die'+(rolling?' rolling':'')} data-die={value} aria-hidden="true">
  <svg className="die-lift" width="62" height="60" viewBox="-31 -30 62 60">
   <defs><linearGradient id="ivory" x2=".35" y2="1">
    <stop stopColor="#fffdf4"/><stop offset="1" stopColor="#ffe3b1"/>
   </linearGradient></defs>
   {faces.map(({index,depth,matrix})=><g key={index} transform={'matrix('+matrix.join(' ')+')'} data-face={index+1}>
    <rect x="-20" y="-20" width="40" height="40" rx="4" fill="url(#ivory)" stroke="#aa7042"/>
    <rect x="-19" y="-19" width="38" height="38" rx="4" fill="#994605" opacity={(20-depth)/100} stroke="#fff8d6"/>
    {pips[index].map(n=><circle key={n} cx={((n-1)%3-1)*11} cy={(Math.ceil(n/3)-2)*11}
     r={index===0?6.3:3.5} fill={index===0||index===3?'#bc321e':'#4d2a1c'}/>)}
   </g>)}
  </svg>
 </div>
}

export function GardenGate({role,go,id,visits,children}:Pick<Props,'role'|'go'|'id'>&{visits:Visit[];children:ReactNode}){
 const {member,garden,offline}=live()
 const peer=other(role)
 const {gate,roll,free,rolling,error,pending,choose}=useOuting(member?.room||undefined,quiet())
 const both=roll?.at.a&&roll.at.b
 const otherReading=gate?.phase==='done'&&gate.submitted[peer]
 const waiting=!free&&!both
 const blocked=!!error||pending||offline||!free&&(!both||rolling||roll?.chooser!==role)
 const tip=error||(offline?'正在重连…':
  !gate?'正在走进游园…':
  otherReading?'对方已选「另开共读」，正在等你。':
  roll?.choice?'一起去'+tiles.find(t=>t.id===roll.choice)?.title+'…':
  waiting?'你已到游园，等'+names[peer]+'前来。':
  rolling?'两人到齐，正在掷骰…':
  roll?.die+' 点 · '+(role===roll?.chooser?'轮到你选了':'等'+names[peer]+'选去处'))
 const reward=id==='reward'
 return <Panel title="游园" sub={reward?'共读奖励 · 两人到齐，掷骰选去处。':free?'选一幅画，走进园中。':'两人到齐，掷骰选去处。'}
   back={reward?()=>go('duo'):undefined} className="visit outing" wide>
  {!free?<div className="garden-presence outing-roll">
   {roll?.die?<Die value={roll.die} rolling={rolling} key={roll.stamp}/>:<div className="garden-arrival" aria-hidden="true">候</div>}
   <div role="status" aria-live="polite">
    <strong>{tip}</strong>
    <small>奇数由{names.a}选 · 偶数由{names.b}选</small>
   </div>
   {otherReading&&<button className="btn small" onClick={()=>go('duo')}>回到结灯</button>}
  </div>:garden?<div className="garden-presence" role="status">{garden.online[peer]?names[peer]+'也在游园':'等'+names[peer]+'来游园'}</div>:
   publicVisit&&<button className="btn small outing-invite" onClick={()=>go('duo')}>邀请同伴共读，一起游园<ChevronRight size={16}/></button>}
  <div className="garden-tiles" aria-label="游园去处">
   {tiles.map(x=>{
    const latest=visits.find(v=>v.kind===x.id&&!v.response&&!v.finished&&v.from===peer&&!(v.kind==='jade'&&v.opened))||
      visits.find(v=>v.kind==='boat'&&x.id==='boat'&&v.from===role&&!v.finished)
    const open=()=>{
     if(!free){choose(x.id);return}
     if(x.id==='daily'||x.id==='letters'||x.id==='album'||x.id==='lights')go(x.id)
     else go('visits',latest?.id||x.id)
    }
    return <button key={x.id} data-place={x.id} disabled={blocked} className="garden-tile" onClick={open}>
     <GardenArt kind={x.id}/>
     <span className="outing-caption"><b>{x.title}</b><ChevronRight size={16}/>
      <small>{free&&latest?(latest.from===role?'继续上次的约定':'有一份心意等你'):x.tag}</small>
     </span>
    </button>
   })}
  </div>
  {children}
 </Panel>
}
