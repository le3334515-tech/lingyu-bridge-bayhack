import {useSyncExternalStore} from 'react'
import {localNames,names,other,uid,type Role,type Story} from './shared.ts'
import type {Book} from './self-book'
import type {CardName,Leaf,Letter} from './memory-store'
import type {Move,Visit} from './visits'
import {changeVisits} from './visits.ts'
import type {Duet,DuetEvent} from '../api/duets.ts'

export interface Member {uid:string;name:string;account:string;room:string|null;peer:string;role:Role;version:number}
type Service={external:boolean;address:string;model:{available:boolean;state:string;engine:string;remote?:string};voice:boolean}
export type BookExcerpt={id:string;from:Role;sent:number;text:string}
export interface LetterDraft {note:string;card?:CardName;greeting?:string}
export interface Keepsakes {mail:Letter[];album:Leaf[]}
interface State extends Keepsakes {
 duets:Duet[]
 excerpts?:BookExcerpt[]
 service?:Service;member:Member|null;revision?:string;book?:Book;drafts:Record<string,LetterDraft>;stories:Story[];visits:Visit[]
}
interface Front extends State {busy:boolean;pending:number;offline:boolean;warning:string}
export const publicVisit=document.documentElement.dataset.edition==='visit'
const canServe=!publicVisit&&/^https?:$/.test(location.protocol)&&typeof window.fetch==='function'
const blank=():State=>({member:null,revision:undefined,book:undefined,service:undefined,stories:[],mail:[],album:[],drafts:{},visits:[],excerpts:[],duets:[]})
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
export function retry(){if(queue.length)void flush();else void refresh(true)}
function enqueue(command:Task['command'],patch:Partial<State>,batch?:string){
 const m=current.member
 if(!m)return false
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
export function sendDuet(id:string,event:DuetEvent,duets:Duet[]){
 if(!current.member?.room)return false
 const batch=event.type==='draft'?'duet:'+id+':'+event.index:undefined
 return room({op:'duet',id,event},{duets},batch)
}
export function signalDuet(warning?:string){publish(warning?{warning}:{})}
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
window.addEventListener('storage',e=>{if(e.key===visitKey){readVisits();publish({})}})

