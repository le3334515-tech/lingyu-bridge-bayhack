import type {Role} from './shared.ts'
export const places = [
 {id:'hearth', title:'围炉', tag:'今晚想怎么相伴', hint:'各自选一种舒服的陪伴。两人都选好，茶才会沏开。', choices:['听我说说今天','安静待在一起','来点有趣的','想自己待一会儿']},
 {id:'boat', title:'归舟', tag:'给彼此留点时间', hint:'先停一停，告诉对方你想什么时候再回来。', choices:['半小时后','今晚晚些时候','明天再聊','等我准备好']},
 {id:'jade', title:'赠玉', tag:'留个心愿，送句谢谢', hint:'先送一枚小桃，收到的人也可以回赠一枚小玉。', choices:['平安扣','双鱼佩','一叶春','望月兔']},
 {id:'meet', title:'重逢', tag:'约定下次见面', hint:'提一个轻松的小计划，等对方也点头。', choices:['散一小段路','一起吃顿饭','听同一首歌','好好聊一会儿']},
 {id:'game', title:'一起玩', tag:'猜你会选哪张', hint:'各自选一张，再猜对方的心意。', choices:['沿河走走','小店喝茶','窝着听歌']},
] as const
export const riddles=[
 ['难得一起空出半天，想怎么过？',...places[4].choices],
 ['回家路上想多绕一会儿，去哪儿？','逛逛花市','桥头看月','巷口吃面'],
 ['下雨的周末，想一起做点什么？','听雨看书','一起做饭','翻旧相册'],
 ['旅行结束，最想带回来什么？','手写的信','合影一张','当地小吃'],
] as const
export type Place=typeof places[number]['id']
export type Visit={
 id:string; kind:Place; from:Role; time:number; option?:number; note?:string; when?:string; story?:string;
 opened?:boolean; response?:string; other?:number; finished?:boolean
 guess?:number; otherGuess?:number; round?:number; tea?:number; otherTea?:number
}
export type Move={
 id:string; action:'start'|'open'|'respond'|'return'|'cancel'|'unreply';
 kind?:Place; option?:number; note?:string; when?:string; story?:string
 guess?:number; round?:number; tea?:number
}
export function changeVisits(list:Visit[],user:Role,event:Move,now=Date.now()):Visit[]{
 const {id,action,kind,option,note,when,story}=event
 const v=list.find(item=>item.id===id)
 const invalid=()=>{throw Error('这次互动已经更新，请重新打开。')}
 const chosen=Number.isInteger(option)&&option!>=0&&option!<4
 const valid=(n:number|undefined,count:number)=>n!==undefined&&Number.isInteger(n)&&n>=0&&n<count
 const gamePick=valid(option,3)&&valid(event.guess,3)
 if(event.tea!==undefined&&!valid(event.tea,3))return invalid()
 if(action==='start'&&kind&&!v&&chosen){
   if(kind==='jade'&&!note?.trim()||kind==='meet'&&!when?.trim())return invalid()
   const created:Visit={id,kind,from:user,time:now,option,note:note?.trim()||undefined,when:kind==='meet'?when?.trim():undefined,story:kind==='boat'?story:undefined}
   if(kind==='game'){
    if(!gamePick||!valid(event.round,riddles.length))return invalid()
    created.guess=event.guess;created.round=event.round
   }
   if(kind==='hearth')created.tea=event.tea
   return [created,...list]
 }
 if(!v)return invalid()
 const owner=v.from===user
 if(action==='cancel'&&owner)return list.filter(item=>item.id!==id)
 let updates:Partial<Visit>
 if(action==='open'&&!owner&&v.kind==='jade'&&!v.opened)updates={opened:true}
 else if(action==='return'&&owner&&v.kind==='boat'&&!v.finished)updates={finished:true}
 else if(action==='respond'&&!owner&&!v.response&&!v.finished){
   if(v.kind==='jade'&&!v.opened||v.kind==='hearth'&&!chosen)return invalid()
   if(v.kind==='game'&&!gamePick)return invalid()
   const response=note?.trim()||({hearth:'茶已暖',boat:'慢慢来，我在。',jade:'我收到了，也谢谢你。',meet:'好呀，就这么约。',game:'一起翻开'}[v.kind])
   updates={response,other:v.kind==='hearth'||v.kind==='game'?option:undefined}
   if(v.kind==='game')updates.otherGuess=event.guess
   if(v.kind==='hearth')updates.otherTea=event.tea
 }else if(action==='unreply'&&!owner&&v.response&&v.kind!=='game')updates={response:undefined,other:undefined,otherGuess:undefined,otherTea:undefined}
 else return invalid()
 return list.map(item=>item.id===id?{...item,...updates}:item)
}
export function visibleVisits(list:Visit[],user:Role):Visit[]{
 return list.map(v=>v.from!==user&&((v.kind==='hearth'||v.kind==='game')&&!v.response||v.kind==='jade'&&!v.opened)?
  {id:v.id,kind:v.kind,from:v.from,time:v.time,...(v.kind==='game'?{round:v.round}:{})}:v)
}

