import {ChevronLeft} from 'lucide-react'
import type {PanelProps} from './shared'
export function Panel({title,sub,back,wide,className,children}:PanelProps){
 return <main className={'panel'+(wide?' wide':'')+' '+(className||'')}>
  <header className="panel-head">
   <button type="button" className="btn ghost round" onClick={back||(()=>{location.hash='home'})} aria-label={back?'返回':'回到园子'}><ChevronLeft size={21}/></button>
   <div><h1>{title}</h1>{sub&&<div className="panel-sub">{sub}</div>}</div>
  </header>
  {children}
 </main>
}
