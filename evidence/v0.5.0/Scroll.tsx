import {useState,type ReactNode} from 'react'
import './scroll.css'
import {note} from './sound'

const deck=[
 {name:'落子',hint:'发生了什么',title:'周五改约',lines:['原定周五的晚饭，临时改到了周日。'],prompt:'这件事是从哪一步开始的？'},
 {name:'听潮',hint:'看看两岸',title:'两岸各一句',lines:['她：「我说了都行，其实挺期待今晚。」','他：「我也想见你，想把周日留给你。」'],prompt:'如果重来一次，你还会做同样的选择吗？'},
 {name:'寻根',hint:'回看自己',title:'只给自己看',lines:['那一刻，你最在意的是什么？'],prompt:'那一刻，你最在意的是什么？'},
 {name:'结灯',hint:'留一句话',title:'留给下一次',lines:['下次改约时，说一声原因，再一起定个时间。'],prompt:'下次你们愿意一起试试什么？'}
]
const effects=[
 <ellipse key="stone" cx="348" cy="540" rx="76" ry="21"/>,
 <g key="tide"><ellipse cx="534" cy="525" rx="117" ry="30"/><ellipse cx="680" cy="504" rx="119" ry="33"/></g>,
 <path key="root" d="M1162 438Q1065 461 1034 482T938 541" strokeDasharray="3 12" opacity=".45"/>,
 <ellipse key="lamp" cx="1319" cy="315" rx="82" ry="89" fill="url(#light)" stroke="none"/>
]
export default function Scroll({index=0,onSelect,children}:{index?:number;onSelect?:(n:number)=>void;children?:ReactNode}){
 const [open,setOpen]=useState(false)
 const [example,setExample]=useState(0)
 const current=onSelect?index:example
 function turn(i:number){
   if(open&&i===current){setOpen(false);return}
   note(i)
   if(onSelect) onSelect(i)
   else setExample(i)
   setOpen(true)
 }
 return <>
  <div className="scroll-deck" role="group" aria-label="桃花共读">
   {deck.map((item,i)=>{
    const active=open&&i===current
    return <button type="button" className="leaf" key={item.name} aria-pressed={active}
       onClick={()=>turn(i)} aria-label={item.name+'，'+item.hint} aria-describedby={active?'open-text':undefined}>
     <span className="leaf-body">
      <span className="leaf-front" aria-hidden={active}>
       <span className="painting" style={{left:(-100*i)+'%'}}>
        <svg className="breathe" viewBox="0 0 1600 900" preserveAspectRatio="none" fill="none" stroke="#ffe6a4" strokeWidth="2" aria-hidden="true">
         {i===3&&<defs><radialGradient id="light"><stop stopColor="#ffe379"/><stop offset="1" stopColor="#ffb343" stopOpacity="0"/></radialGradient></defs>}
         {effects[i]}
        </svg>
       </span>
       <span className="card-name">{item.name}</span>
       <span className="card-purpose">{item.hint}</span>
      </span>
      <span className="leaf-back" aria-hidden={!active}>
       <span className="leaf-text" id={active?'open-text':undefined}>
        <span className="leaf-title">{onSelect?item.name:item.title}</span>
        <span className="ink-divider" />
        {(onSelect?[item.prompt]:item.lines).map(line=><span className="back-line" key={line}>{!onSelect && i===1?line.replace('，','，\n'):line}</span>)}
       </span>
      </span>
     </span>
    </button>
   })}
  </div>
  {open && children}
 </>
}
