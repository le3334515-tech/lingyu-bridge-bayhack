import {ChevronRight,Feather,Flame,Image,Mail,MessageCircle,Wind} from 'lucide-react'
import {getVisits,live} from './connected'
import {useBook} from './memory-store'
import {isLight,names,other,type Page,type Props} from './shared'
import {places} from './visits'
import {Panel} from './ui'

type Echo={key:string;title:string;hint:string;priority:number;page:Page;id?:string;when:number}
const icons={letters:Mail,read:MessageCircle,daily:MessageCircle,album:Image,visits:Wind,solo:Feather,lights:Flame}
export function useEchoes({role,stories}:Props){
 const {mail,album}=useBook()
 const partner=other(role),who=names[partner]
 const rows:Echo[]=[]
 function add(title:string,hint:string,page:Page,id:string,when:number,priority=3){
  rows.push({title,hint,page,id,when,priority,key:page+'-'+id+'-'+title})
 }
 for(const s of stories){
  if(s.closed)continue
  const mine=s.turns[role],theirs=s.turns[partner]
  const title=s.titleHidden&&s.author===partner?'对方撤回了事件文字':s.title
  if(!mine.confirmed)add(s.kind==='daily'?who+'想和你答同一道题':who+'邀你共读',title,s.kind,s.id,s.time,1)
  else if(!theirs.confirmed)add('已送到'+who+'一侧','等对方回应 · '+title,s.kind,s.id,s.time,5)
  else if(!s.revealed)add('两份回答都到了','一起揭晓 · '+title,s.kind,s.id,s.time,1)
  else if(theirs.save&&!mine.save)add('对方想和你留一盏灯',title,s.kind,s.id,s.time,1)
  else if(s.promise?.author===partner&&!s.promise.accepted)add('有一份小约定等你读',title,s.kind,s.id,s.time,1)
  else if(theirs.item&&!mine.item)add('小桌上还差你的一件',title,isLight(s)?'lights':s.kind,s.id,s.time,2)
  else if(isLight(s))add(mine.item&&theirs.item?'小桌的茶暖了':'两个人收藏的桥灯',title,'lights',s.id,s.time,4)
  else if(!mine.done)add('继续上次的交流',title,s.kind,s.id,s.time,2)
 }
 for(const m of mail)if(m.from===partner&&!m.opened)add((m.demo?'示例 · ':'')+who+'寄来一封'+(m.reply?'回信':'信笺'),'尚未拆阅','letters',m.id,m.sent,m.demo?3:1)
 for(const p of album)if(!p.entries[role])add(who+'给相册添了一页',p.title,'album',p.id,p.entries[partner]?.updated||0,2)
 for(const v of getVisits()){
  const place=places.find(p=>p.id===v.kind)!
  if(v.from===partner&&!v.response&&!v.finished&&!(v.kind==='jade'&&v.opened))add(who+'邀你'+place.title,place.tag,'visits',v.id,v.time,1)
  if(v.from===role&&v.response)add(place.title+'有了回应',v.kind==='game'?'两张心意牌已翻开':who+'回了一句话','visits',v.id,v.time,3)
  if(v.kind==='boat'&&v.finished&&v.from===partner)add(who+'回来了','可以继续上次的共读','visits',v.id,v.time,2)
 }
 const visitor=live()
 let draft=visitor.book?.drafts[0]
 if(!visitor.member)try{draft=JSON.parse(localStorage.getItem('lingyu.self.v1.'+role)||'null')?.drafts?.[0]}catch{}
 if(draft?.id)add('接着写观心','上次的草稿，仅自己可见','solo',draft.id,draft.time,visitor.member?2:1)
 return rows.sort((a,b)=>a.priority-b.priority||b.when-a.when)
}

export default function Echoes(p:Props){
 const rows=useEchoes(p)
 return <Panel title="园中回音" sub="想回的时候，再回来。">
  <div className="echo-list">
   {rows.map(e=>{const Icon=icons[e.page as keyof typeof icons]||Mail
    return <button key={e.key} className="echo-line" onClick={()=>p.go(e.page,e.id)}>
     <Icon size={22} strokeWidth={1.4}/><span><strong>{e.title}</strong><small>{e.hint}</small></span><ChevronRight size={16}/>
    </button>})}
   {!rows.length&&<><p>还没有新回音。可以独自记件小事，或者邀请对方一起抽题。</p><button className="btn" onClick={()=>p.go('solo')}>去观心</button></>}
  </div>
 </Panel>
}
