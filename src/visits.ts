import type {Role} from './shared.ts'
export const places = [
 {id:'hearth', title:'围炉', tag:'今晚想怎么相伴', hint:'各自选一种舒服的陪伴。两人都选好，茶才会沏开。', choices:['听我说说今天','安静待在一起','来点有趣的','想自己待一会儿']},
 {id:'boat', title:'归舟', tag:'给彼此留点时间', hint:'先停一停，告诉对方你想什么时候再回来。', choices:['半小时后','今晚晚些时候','明天再聊','等我准备好']},
 {id:'jade', title:'赠玉', tag:'谢谢你做的小事', hint:'选一枚玉佩，把你记得的一件小事藏在里面。', choices:['平安扣','双鱼佩','一叶春','望月兔']},
 {id:'meet', title:'重逢', tag:'约定下次见面', hint:'提一个轻松的小计划，等对方也点头。', choices:['散一小段路','一起吃顿饭','听同一首歌','好好聊一会儿']},
] as const
export type Place=typeof places[number]['id']
export type Visit={
 id:string; kind:Place; from:Role; time:number; option?:number; note?:string; when?:string; story?:string;
 opened?:boolean; response?:string; other?:number; finished?:boolean
}
export type Move={
 id:string; action:'start'|'open'|'respond'|'return'|'cancel'|'unreply';
 kind?:Place; option?:number; note?:string; when?:string; story?:string
}
export function changeVisits(list:Visit[],user:Role,event:Move,now=Date.now()):Visit[]{
 const {id,action,kind,option,note,when,story}=event
 const v=list.find(item=>item.id===id)
 const invalid=()=>{throw Error('这次互动已经更新，请重新打开。')}
 const chosen=Number.isInteger(option)&&option!>=0&&option!<4
 if(action==='start'&&kind&&!v&&chosen){
   if(kind==='jade'&&!note?.trim()||kind==='meet'&&!when?.trim())return invalid()
   const created:Visit={id,kind,from:user,time:now,option,note:note?.trim()||undefined,when:kind==='meet'?when?.trim():undefined,story:kind==='boat'?story:undefined}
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
   const response=note?.trim()||({hearth:'茶已暖',boat:'慢慢来，我在。',jade:'我收到了，也谢谢你。',meet:'好呀，就这么约。'}[v.kind])
   updates={response,other:v.kind==='hearth'?option:undefined}
 }else if(action==='unreply'&&!owner&&v.response)updates={response:undefined,other:undefined}
 else return invalid()
 return list.map(item=>item.id===id?{...item,...updates}:item)
}
export function visibleVisits(list:Visit[],user:Role):Visit[]{
 return list.map(v=>v.from!==user&&(v.kind==='hearth'&&!v.response||v.kind==='jade'&&!v.opened)?
  {id:v.id,kind:v.kind,from:v.from,time:v.time}:v)
}

