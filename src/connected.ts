import {useSyncExternalStore} from 'react'
import {defaultNames,localNames,localRole,names,other,uid,type Role,type Story} from './shared'
import type {Book} from './self-book'
import type {CardName,Leaf,Letter} from './memory-store'
import type {Move,Visit} from './visits'
import {changeVisits} from './visits'
import {publicCall,publicSeat,rememberSeat,type Seat} from './publicRoom'

export interface Member {uid:string;name:string;account:string;room:string|null;peer:string;role:Role;version:number}
type Service={external:boolean;address:string;model:{available:boolean;state:string;engine:string;remote?:string};voice:boolean}
export type BookExcerpt={id:string;from:Role;sent:number;text:string}
export interface LetterDraft {note:string;card?:CardName;greeting?:string}
export interface Keepsakes {mail:Letter[];album:Leaf[]}
interface State extends Keepsakes {
 excerpts?:BookExcerpt[]
 service?:Service;member:Member|null;revision?:string;book?:Book;drafts:Record<string,LetterDraft>;stories:Story[];visits:Visit[]
}
type Focus={page:'daily'|'visits';id:string;stamp:string;from:Role;question?:number}
export type ReadingStatus={round:string;phase:string;submitted:boolean;peerSubmitted:boolean}
type GardenState=Pick<State,'stories'|'visits'|'mail'|'album'|'revision'> & {names?:Record<Role,string>;online:Record<Role,boolean>;focus?:Focus;reading?:ReadingStatus;redirectId?:string}
interface Front extends State {busy:boolean;pending:number;offline:boolean;warning:string;garden?:Pick<GardenState,'online'|'focus'|'reading'>}
export const publicVisit=document.documentElement.dataset.edition==='visit'
const canServe=!publicVisit&&/^https?:$/.test(location.protocol)&&typeof window.fetch==='function'
const blank=():State=>({member:null,revision:undefined,book:undefined,service:undefined,stories:[],mail:[],album:[],drafts:{},visits:[],excerpts:[]})
let current:Front={...blank(),busy:canServe,pending:0,offline:false,warning:''}
const watchers=new Set<()=>void>()
export const live=()=>current
const subscribe=(fn:()=>void)=>{watchers.add(fn);return ()=>{watchers.delete(fn)}}
export const useLive=()=>useSyncExternalStore(subscribe,live,live)
let generation=0
function publish(patch:Partial<Front>){
 current={...current,...patch}
 const m=current.member
 if(m){names[m.role]=m.name;names[other(m.role)]=m.peer||'对方'}
 else Object.assign(names,localNames())
 for(const fn of watchers)fn()
}
function accept(data:State,warning=''){
 const prev=current.member,member=data.member
 generation++
 publish({...blank(),...data,busy:false,offline:false,warning:warning||(
  prev&&!member?'登录已过期，请重新进入两人园子。':
  prev?.room&&!member?.room?'同行已解除，私人手记仍然保留。':
  prev&&!prev.room&&member?.room?'已与'+member.peer+'结伴。':'')})
}
class NetError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status}}
export async function api<T>(path:string,data?:unknown,signal?:AbortSignal):Promise<T>{
 const ctrl=new AbortController()
 const cancel=()=>ctrl.abort()
 signal?.addEventListener('abort',cancel,{once:true})
 const timeout=window.setTimeout(cancel,path==='guide'?110000:path==='voice'?45000:12000)
 try{
  const res=await window.fetch('/api/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
   headers:data===undefined?{}:{'content-type':'application/json','x-lingyu':'garden'},
   body:data===undefined?undefined:JSON.stringify(data),signal:ctrl.signal})
  if(res.status===204)return null as T
  const response=await res.json()
  if(!res.ok)throw new NetError(res.status,response.error||'稍后再试。')
  return response as T
 }catch(e){
  if(e instanceof NetError)throw e
  throw new NetError(0,signal?.aborted?'已取消。':'没有连上主机，检查 Wi-Fi 后重试。')
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel)}
}
type Task={ticket:string;account:string;room:string|null;command:Record<string,unknown>;batch?:string}
const queue:Task[]=[]
let writing=false,polling=false,auth=false
let debounce:number|undefined,backoff=0
export function clearWarning(){publish({warning:''})}
export async function account(path:string,data:unknown={}){
 if(auth||queue.length)throw Error('还有内容正在同步，稍后再试。')
 auth=true;generation++
 try{
  const result=await api<State>(path,data)
  accept(result,path==='logout'?'已退出，回到本机体验。':path==='delete'?'账号已删除。':'')
 }finally{auth=false}
}
export async function renameSelf(name:string){
 if(current.member&&!current.garden)return account('rename',{name})
 const seat=publicVisit?publicSeat():undefined
 const owner=current.garden&&seat?.device||localRole()
 const room=seat&&(!seat.device||seat.device===owner)?seat:undefined
 let updated:Record<Role,string>|undefined
 if(room){
  try{
   const result=await publicCall<{names:Record<Role,string>}>({action:'rename',name,room:room.room,token:room.token})
   updated=result.names
  }catch(e){
   if(![401,403,404,410].includes((e as NetError).status))throw e
   if(publicSeat()?.room===room.room)rememberSeat()
  }
 }
 if(updated&&current.member?.room===room?.room)garden?.useNames(updated)
 try{
  localStorage.setItem('lingyu.names.v1',JSON.stringify({...localNames(),[owner]:name}))
  if(publicVisit)localStorage.setItem('lingyu.sharedName.v1.'+owner,name)
 }catch{throw Error(updated?'房间已更名，本机未能保存。':'无法保存昵称，请允许本地存储。')}
 publish({})
}
export async function refresh(force=false){
 if(!canServe||polling||queue.length||auth||writing)return
 polling=true
 const round=generation
 try{
  const data=await api<State|null>('state'+(force||!current.revision?'':'?since='+encodeURIComponent(current.revision)))
  if(round!==generation||queue.length)return
  if(data)accept(data,current.warning)
  else if(current.offline)publish({offline:false})
 }catch{
  if(round===generation)publish({busy:false,offline:true})
 }finally{polling=false}
}
async function flush(){
 if(writing||!queue.length)return
 writing=true
 clearTimeout(debounce)
 const task=queue[0]
 try{
  const data=await api<State>('change',task)
  queue.shift();backoff=0
  if(!queue.length)accept(data)
  publish({pending:queue.length,offline:false})
 }catch(error){
  const e=error as NetError
  if(!e.status||e.status>=500||e.status===429){
   publish({offline:true})
   backoff=Math.min(10000,backoff?backoff*2:1250)
   debounce=window.setTimeout(flush,backoff)
   return
  }
  queue.length=0
  publish({pending:0,warning:e.message})
  writing=false
  await refresh(true)
 }finally{writing=false}
 if(queue.length)void flush()
}
export function retry(){if(garden)void garden.pump();else if(queue.length)void flush();else void refresh(true)}
// A public seat authorizes only the shared garden. It never becomes an account,
// and local notes, examples and unsent text stay out of its network requests.
let garden:ReturnType<typeof gardenSession>|undefined
function gardenSession(seat:Seat){
 const {room,token,role}=seat,session=uid()
 const jobs:{ticket:string;command:Record<string,unknown>}[]=[]
 const reasons=new Map<string,string>()
 let running=false,timer=0,active=true,failures=0
 let poll:AbortController|undefined
 const member:Member={uid:room+'-'+role,room,role,version:0,account:'',name:defaultNames[role],peer:defaultNames[other(role)]}
 let nameRevision=0
 function useNames(pair:Record<Role,string>){
  nameRevision++
  member.name=pair[role];member.peer=pair[other(role)]
  if(active)publish({member:{...member}})
 }
 function schedule(delay=1400){
  clearTimeout(timer)
  if(active||jobs.length)timer=window.setTimeout(pump,delay)
 }
 async function pump(){
  if(running||(!jobs.length&&(!active||document.hidden)))return
  clearTimeout(timer)
  const task=jobs[0]
  const ctrl=task?undefined:new AbortController()
  poll=ctrl;running=true
  try{
   const revision=nameRevision
   const data=await publicCall<GardenState>({action:task?'play':'garden',room,token,session,...task},ctrl?.signal)
   if(ctrl?.signal.aborted)return
   failures=0
   if(task)jobs.shift()
   if(!active)return
   const cmd=task?.command.data as {id?:string;event?:{id:string}}|undefined
   if(data.redirectId){
    const old=cmd?.event?.id||cmd?.id
    if(old&&location.hash===(cmd?.event?'#visits/':'#daily/')+old)
     location.hash=(cmd?.event?'visits/':'daily/')+data.redirectId
   }
   if(jobs.length){publish({pending:jobs.length,offline:false});return}
   for(const story of data.stories)if(reasons.has(story.id))story.turns[role].reasonDraft=reasons.get(story.id)
   if(data.names&&revision===nameRevision){member.name=data.names[role];member.peer=data.names[other(role)]}
   publish({member:{...member},busy:false,pending:0,offline:false,visits:data.visits,stories:data.stories,
    album:data.album,mail:data.mail,revision:data.revision,garden:{online:data.online,focus:data.focus,reading:data.reading}})
  }catch(e){
   if(ctrl?.signal.aborted)return
   const {status,message}=e as NetError
   if(!active){jobs.length=0;return}
   if([401,403,404,410].includes(status)){
    jobs.length=0;rememberSeat();stop();garden=undefined
    publish({...blank(),busy:false,offline:false,pending:0,garden:undefined,warning:'游园房间已失效，请重新邀请同伴。'})
    location.hash='duo'
    return
   }
   if(!status||status>=500||status===429){
    failures++;publish({busy:false,offline:true})
   }else{
    jobs.length=0;publish({busy:false,pending:0,offline:false,warning:message})
   }
  }finally{
   running=false;poll=undefined
   schedule(failures?Math.min(9000,1200*failures):jobs.length?0:1400)
  }
 }
 function stop(){
  active=false;clearTimeout(timer);poll?.abort()
  if(jobs.length)schedule(0)
 }
 function send(command:Record<string,unknown>,patch:Partial<State>){
  if(command.op==='draft'){publish(patch);return true}
  if(command.op!=='room'&&command.op!=='gather')return false
  const data=command.data as {id:string;fields?:Record<string,unknown>}|undefined
  if(data?.fields){
   if('reasonDraft' in data.fields){
    const text=String(data.fields.reasonDraft||'')
    if(text)reasons.set(data.id,text);else reasons.delete(data.id)
   }
   for(const key of Object.keys(data.fields))if(key.endsWith('Draft'))delete data.fields[key]
   if(!Object.keys(data.fields).length&&Object.keys(data).every(k=>['op','id','fields'].includes(k))){
    publish(patch);return true
   }
  }
  jobs.push({ticket:uid(),command})
  publish({...patch,pending:jobs.length})
  poll?.abort()
  void pump()
  return true
 }
 return {room,member,send,stop,pump,useNames}
}
export function enterGarden(page:string){
 if(!publicVisit||page==='guide'||page==='practice')return
 const seat=['visits','daily','lights','letters','album','echoes'].includes(page)?publicSeat():undefined
 if(garden&&seat?.room===garden.room)return
 if(garden){
  garden.stop();garden=undefined
  publish({...blank(),busy:false,pending:0,offline:false,warning:'',garden:undefined})
 }
 if(!seat?.paired)return
 garden=gardenSession(seat)
 publish({...blank(),member:garden.member,busy:true,pending:0,offline:false,warning:'',
  garden:{online:{a:false,b:false}}})
 void garden.pump()
}
export function gather(page:'visits'|'daily',id:string,question?:number){
 return garden?.send({op:'gather',page,id,question},{})
}
function enqueue(command:Task['command'],patch:Partial<State>,batch?:string){
 const m=current.member
 if(!m)return false
 if(garden)return garden.send(command,patch)
 generation++
 const latest=queue.at(-1)
 const replace=!!(batch&&latest?.batch===batch&&(!writing||queue.length>1))
 if(command.op==='book'){
  const version=m.version-(replace?1:0)
  command.version=version
  patch.member={...m,version:version+1}
 }
 const item={ticket:uid(),account:m.uid,room:m.room,command,batch}
 if(replace)queue[queue.length-1]=item
 else queue.push(item)
 publish({...patch,pending:queue.length})
 if(batch&&!current.offline&&!writing){clearTimeout(debounce);debounce=window.setTimeout(flush,280)}
 else if(!batch)void flush()
 return true
}
export const putBook=(book:Book,auto=false)=>enqueue({op:'book',book},{book},auto?'pages':undefined)
export function changeExcerpt(item:BookExcerpt,withdraw=false){
 const {member,excerpts=[]}=current
 if(!member?.room||item.from!==member.role)return false
 return withdraw?room({op:'withdrawExcerpt',id:item.id},{excerpts:excerpts.filter(x=>x.id!==item.id)})
   :room({op:'excerpt',id:item.id,text:item.text},{excerpts:[item,...excerpts]})
}
export const putDraft=(key:string,value:LetterDraft|null)=>{
 const drafts={...current.drafts}
 if(value)drafts[key]=value
 else delete drafts[key]
 enqueue({op:'draft',key,value},{drafts},value?'mail:'+key:undefined)
}
function room(data:unknown,patch:Partial<State>,batch?:string){
 return enqueue({op:'room',data},patch,batch)
}
const changed=(a:unknown,b:unknown)=>JSON.stringify(a)!==JSON.stringify(b)
export function putStory(s:Story){
 const {member,stories}=current
 if(!member)return
 if(!member.room){location.hash='connect';return}
 const me=member.role
 const prev=stories.find(r=>r.id===s.id)
 if(!prev)return room({op:'new',id:s.id,title:s.title,kind:s.kind,demo:s.demo,options:s.options,pieces:s.turns[me].pieces},{stories:[s,...stories]})
 const fields=Object.fromEntries(Object.entries(s.turns[me]).filter(([k,v])=>changed(v,prev.turns[me][k])))
 const top:Record<string,unknown>={}
 if(s.closed&&!prev.closed)top.closed=true
 if(s.titleHidden&&!prev.titleHidden)top.hide=true
 if(s.revealed&&!prev.revealed)top.reveal=true
 if(changed(s.promise,prev.promise)){top.promise=s.promise??null;top.previous=prev.promise}
 const keys=Object.keys(fields)
 const draft=keys.length===1&&keys[0].endsWith('Draft')&&!Object.keys(top).length
 // An unopened answer from the other shore never exists in the browser until the server replies.
 const next=s.revealed&&!prev.revealed?prev:s
 return room({op:'change',id:s.id,fields,...top},{stories:stories.map(row=>row.id===s.id?next:row)},draft?s.id+keys[0]:undefined)
}
export function putMemory(next:Keepsakes){
 const {member,mail,album}=current
 if(!member?.room)return false
 const me=member.role
 const sent=next.mail.find(m=>!mail.some(v=>v.id===m.id))
 if(sent)return room({op:'letter',id:sent.id,reply:sent.reply,note:sent.note,card:sent.card},next)
 const opened=next.mail.find(m=>m.opened&&!mail.find(v=>v.id===m.id)?.opened)
 if(opened)return room({op:'open',id:opened.id},{})
 const removed=mail.find(m=>!next.mail.some(v=>m.id===v.id))
 if(removed)return room({op:'recall',id:removed.id},next)
 const lost=album.find(p=>p.entries[me]&&!next.album.find(v=>p.id===v.id)?.entries[me])
 if(lost)return room({op:'remove',id:lost.id},next)
 const page=next.album.find(p=>changed(p,album.find(v=>v.id===p.id)))
 if(!page||!page.entries[me])return false
 const {title,date,id,entries}=page
 const {image,caption}=entries[me]!
 return room({op:'page',title,date,id,caption,image,create:!album.some(p=>p.id===id)},next)
}
const visitKey='lingyu.visits.v1'
let cached:Visit[]=[]
function readVisits(){try{const data=JSON.parse(localStorage.getItem(visitKey)||'[]');if(Array.isArray(data))cached=data}catch{}}
readVisits()
export const getVisits=()=>current.member?current.visits:cached
export function move(role:Role,event:Move){
 const visits=changeVisits(getVisits(),role,event)
 if(current.member){
  if(event.action==='open'||event.action==='respond')return room({op:'visit',event},{})
  return room({op:'visit',event},{visits})
 }
 cached=visits;publish({})
 try{localStorage.setItem(visitKey,JSON.stringify(visits))}catch{publish({warning:'本机空间不足，这次互动保留到刷新前。'})}
 return true
}
if(canServe){
 void refresh()
 window.setInterval(()=>{if(!document.hidden&&(current.member||current.offline))void refresh()},1600)
 window.addEventListener('online',retry)
 window.addEventListener('offline',()=>publish({offline:true}))
 window.addEventListener('pageshow',e=>{if(e.persisted)retry()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)retry();else void flush()})
 window.addEventListener('beforeunload',e=>{if(queue.length){void flush();e.preventDefault();e.returnValue=true}})
}
if(publicVisit){
 const sync=()=>{if(!document.hidden)void garden?.pump()}
 window.addEventListener('online',sync)
 window.addEventListener('pageshow',sync)
 document.addEventListener('visibilitychange',sync)
}
window.addEventListener('storage',e=>{if(e.key===visitKey){readVisits();publish({})}})

