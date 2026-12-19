import {scrollPage} from './landscape'
import {useEffect,useRef} from 'react'
import {ArrowRight} from 'lucide-react'
export default function Handoff({name,accept,cancel,practice=false}:{name:string;accept:()=>void;cancel?:()=>void;practice?:boolean}){
 const focus=useRef<HTMLButtonElement>(null)
 useEffect(()=>{focus.current?.focus({preventScroll:true});scrollPage()},[])
 return <main className="handoff">
  <div>
   <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden="true">
    <circle cx="37" cy="37" r="34" fill="none" stroke="#b68453" strokeWidth=".7"/>
    <path d="M9 46Q37 10 65 46M9 50Q37 14 65 50M18 38V30M37 26V20M56 38V30" stroke="#684634" fill="none" strokeWidth="2"/>
    <path d="M29 49H45M22 54H51" stroke="#bb8852" strokeWidth="1"/>
    <circle cx="37" cy="37" r="5" fill="#ac3322"/>
   </svg>
   <h1>{practice?'现在，换你扮演'+name:'请把手机交给'+name+'。'}</h1>
   {practice&&<p className="hb-pass">刚才的文字已收起。自己点下方按钮，试一试另一边如何回答。</p>}
   <button className="btn primary" ref={focus} onClick={accept}>我是{name}，接过来<ArrowRight size={18}/></button>
   {cancel&&<button className="btn ghost small" onClick={cancel}>{practice?'退出练习':'结束体验'}</button>}
  </div>
 </main>
}
