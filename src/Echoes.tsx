import {useEffect,useState} from 'react'
import {BookOpen,CheckCheck,ChevronRight,Feather,Flame,Image,Mail,MailOpen,MessageCircle,Wind} from 'lucide-react'
import {useBookExcerpts} from './BookExcerpts'
import {getVisits,publicVisit,useLive} from './connected'
import {notices,useReadMarks,useRoomInbox} from './inbox'
import {useBook} from './memory-store'
import {publicSeat} from './publicRoom'
import {defaultNames,other,type Props} from './shared'
import {Panel} from './ui'
import './inbox.css'

const icons={letters:Mail,read:MessageCircle,daily:MessageCircle,album:Image,visits:Wind,solo:Feather,profile:BookOpen,lights:Flame,duo:BookOpen}
const stamp=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})

export function useEchoes(p:Props){
 const {member,garden,book,warning,offline,pending}=useLive()
 const seat=publicVisit?publicSeat():undefined
 const paired=seat?.paired?seat:undefined
 const remote=useRoomInbox(!member?paired:undefined)
 const role=paired?.role??p.role
 const memories=useBook()
 const excerpts=useBookExcerpts(p.role).items
 const scope=paired?'room.'+paired.room:member?'user.'+member.uid+'.'+(member.room||'-'):'local'
 const {seen,mark}=useReadMarks(scope+'.'+role,!!paired)
 const roomNames=paired&&remote?remote.names??defaultNames:undefined
 const source=paired&&!member?(remote&&{...remote,names:roomNames}):{...memories,visits:getVisits(),stories:p.stories,excerpts,reading:garden?.reading}
 const items=source?notices(source,role):[]
 if(offline||warning)items.push({
  key:'sync',page:paired?'duo':'connect',title:offline?'正在重新连接':'园中提示',
  hint:warning||(pending?'有改动等待同步，请保留当前页面。':'恢复连接后会自动更新消息。'),when:0,incoming:false
 })
 if(!paired){
  let draft=book?.drafts[0]
  if(!member)try{draft=JSON.parse(localStorage.getItem('lingyu.self.v1.'+role)||'null')?.drafts?.[0]}catch{}
  if(draft?.id)items.push({key:'draft:'+draft.id,page:'solo',id:draft.id,title:'接着写观心',hint:'上次的草稿，仅自己可见',when:draft.time,incoming:false})
 }
 const rows=items.map(item=>({...item,unread:item.incoming&&!seen.has(item.key)}))
  .sort((a,b)=>Number(b.unread)-Number(a.unread)||b.when-a.when)
 const unread=rows.filter(r=>r.unread)
 // Opening the destination directly, including an in-app reminder, counts too.
 const visible=unread.filter(r=>r.id&&r.page===p.page&&r.id===p.id)
 useEffect(()=>{if(visible.length&&!document.hidden)mark(visible.map(v=>v.key))})
 return {rows,unread,mark,peerName:member?.peer||roomNames?.[other(role)]}
}

export default function Echoes(p:Props){
 const {rows,unread,mark}=useEchoes(p)
 const [only,filter]=useState(false)
 const displayed=only?unread:rows
 return <Panel title="收件箱" className="inbox">
  <div className="inbox-tools">
   <div role="group" aria-label="消息筛选">
    <button aria-pressed={!only} onClick={()=>filter(false)}>全部</button>
    <button aria-pressed={only} onClick={()=>filter(true)}>未读{unread.length>0&&<span> {unread.length}</span>}</button>
   </div>
   {unread.length>0&&<button title="只标记消息，不会拆信或接受邀请" onClick={()=>{mark(unread.map(e=>e.key));filter(false)}}><CheckCheck size={16}/>全部标为已读</button>}
  </div>
  <div className="echo-list">
   {displayed.map(e=>{
    const Icon=icons[e.page as keyof typeof icons]||Mail
    return <button key={e.key} className={'echo-line'+(e.unread?' is-unread':'')}
      onClick={()=>{if(e.unread)mark([e.key]);p.go(e.page,e.id)}}>
     <span className="inbox-icon"><Icon size={21} strokeWidth={1.5}/>{e.unread&&<i className="dot" aria-label="未读" role="img"/>}</span>
     <span className="inbox-text">
      <strong>{e.title}</strong><small>{e.hint}</small>
      {e.when>0&&<time dateTime={new Date(e.when).toISOString()}>{stamp.format(e.when)}</time>}
     </span>
     <ChevronRight size={16}/>
    </button>
   })}
   {!displayed.length&&<div className="inbox-empty">
    <MailOpen size={36} strokeWidth={1.25}/>
    <strong>{only?'没有未读消息':'还没有消息'}</strong>
    {only?<button className="btn small" onClick={()=>filter(false)}>查看全部</button>:
     <><p>收到的信笺、邀请和回应会出现在这里。</p>
      <button className="btn small" onClick={()=>p.go('letters','new')}><Feather size={16}/>写封信</button></>}
   </div>}
  </div>
 </Panel>
}
