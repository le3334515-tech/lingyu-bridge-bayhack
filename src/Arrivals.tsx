import {useEffect,useRef,useState} from 'react'
import {Bell,ChevronRight,X} from 'lucide-react'
import {useLive} from './connected'
import {feedback} from './sound'
import {isLight,other,type Page,type Props} from './shared'
import {places} from './visits'

export function wantsArrivals(){
 try{return localStorage.getItem('lingyu.arrivals')!=='quiet'}catch{return true}
}
export function rememberArrivals(enabled:boolean){
 try{localStorage.setItem('lingyu.arrivals',enabled?'enabled':'quiet')}catch{}
 window.dispatchEvent(new Event('lingyu:arrivals'))
}
type Item={key:string;line:string;page:Page;id:string}
type State=ReturnType<typeof useLive>

// No quotes, full titles, or notes enter the cue, even when the device is shared.
function arrivals(data:State){
 const list:Item[]=[]
 const me=data.member
 if(!me?.room)return list
 const peer=other(me.role)
 const add=(line:string,page:Page,id:string,type:string)=>list.push({key:type+'-'+id,line,page,id})
 for(const m of data.mail)if(m.from===peer&&!m.opened)add(m.reply?'有一封新回信':'有一封新信笺','letters',m.id,'mail')
 for(const s of data.stories){
  if(s.closed)continue
  const ours=s.turns[me.role],theirs=s.turns[peer]
  if(s.author===peer&&!ours.confirmed)add(s.kind==='daily'?'对方邀你答一道题':'对方邀你共读',s.kind,s.id,'invite')
  if(s.author===me.role&&theirs.confirmed&&!s.revealed)add('两份回答都到了',s.kind,s.id,'answered')
  if(theirs.save&&!ours.save)add('对方想和你留一盏灯',s.kind,s.id,'collect')
  if(theirs.item)add(ours.item?'灯下小桌亮起来了':'小桌上添了一件物品',isLight(s)?'lights':s.kind,s.id,'item')
  if(s.promise&&s.promise.author===peer&&!s.promise.accepted)add('对方提了一个小约定',s.kind,s.id,'promise')
  if(s.promise&&s.promise.author===me.role&&s.promise.accepted)add('对方同意了小约定',s.kind,s.id,'accepted')
 }
 for(const v of data.visits){
  const name=places.find(p=>p.id===v.kind)?.title
  if(v.from===peer&&!v.finished&&!v.response&&!(v.kind==='jade'&&v.opened))add('对方邀你'+name,'visits',v.id,'come')
  if(v.from===me.role&&v.response)add(name+'有了回应','visits',v.id,'response')
  if(v.from===peer&&v.kind==='boat'&&v.finished)add('对方已经回到桥边','visits',v.id,'back')
 }
 for(const p of data.album)if(p.entries[peer])add('对方给相册添了一笔','album',p.id,'photo-'+p.entries[peer]?.updated)
 return list
}

export function Arrivals({go,page,id}:Props){
 const data=useLive()
 const [item,show]=useState<Item>()
 const last=useRef<{user:string;items:Set<string>}>({user:'',items:new Set()})
 useEffect(()=>{
  const quiet=()=>show(undefined)
  window.addEventListener('lingyu:arrivals',quiet)
  return ()=>window.removeEventListener('lingyu:arrivals',quiet)
 },[])
 useEffect(()=>{
  if(data.pending||data.offline)return
  const user=(data.member?.uid||'')+(data.member?.room||'')
  const before=last.current
  const next=arrivals(data)
  last.current={user,items:new Set(next.map(e=>e.key))}
  if(!user||user!==before.user||!wantsArrivals()){show(undefined);return}
  const fresh=next.find(e=>!before.items.has(e.key)&&!(e.page===page&&e.id===id))
  if(!fresh){
   show(old=>old&&next.some(x=>x.key===old.key)&&!(old.page===page&&old.id===id)?old:undefined)
   return
  }
  if(document.hidden||document.querySelector('.speech.expanded, .typing,.handoff,.j-focus'))return
  show(fresh);feedback('mail')
 },[data,page,id])
 useEffect(()=>{
  if(!item)return
  const deadline=window.setTimeout(()=>show(undefined),6200)
  return ()=>clearTimeout(deadline)
 },[item])
 if(!item)return null
 return <aside className="arrival-cue" aria-live="polite">
  <button onClick={()=>{show(undefined);go(item.page,item.id)}}><Bell size={17}/>{item.line}<ChevronRight size={16}/></button>
  <button aria-label="收起提醒" onClick={()=>show(undefined)}><X size={17}/></button>
 </aside>
}

