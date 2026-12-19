import type { ReactNode } from 'react'
export type Role='a'|'b'
export function localRole():Role{
 try{return sessionStorage.getItem('lingyu.role')==='b'?'b':'a'}catch{return 'a'}
}
export const defaultNames={a:'小满',b:'云舟'}
export function localNames(){
 try{
  const v=JSON.parse(localStorage.getItem('lingyu.names.v1')||'null')
  if(v&&['a','b'].every(k=>typeof v[k]==='string'&&v[k].trim()&&v[k].length<=8))return {a:String(v.a),b:String(v.b)}
 }catch{}
 return {...defaultNames}
}
export const names=localNames()
export const other=(r:Role):Role=>r==='a'?'b':'a'
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9)
export type Page='home'|'single'|'duo'|'solo'|'profile'|'daily'|'read'|'lights'|'letters'|'album'|'scroll'|'connect'|'visits'|'story'|'echoes'|'settings'|'guide'|'practice'
export type Go=(page:Page,id?:string)=>void
export interface Piece {id:string; text:string; shared:boolean; label:string; time:number}
export interface Turn {
  pieces:Piece[]; // 听潮或同题的答案，作者本人控制。听潮首片为开场白
  confirmed?:boolean; // 作答确认
  supplement?:Piece; // 落子补充
  root?:Piece; // 寻根
  reason?:Piece; // 同题原因
  done?:boolean; // 结束共读
  save?:boolean; // 收藏同意
  item?:string; // 桌上物件
  [key:string]:unknown
}
export interface Story {
 id:string; kind:'read'|'daily'; author:Role; time:number; title:string; // 向双方展示的事实或题目
 titleHidden?:boolean; // 发起者撤回事实
 options?:string[]; // 同题选项
 demo?:boolean;
 closed?:boolean; // 拒绝或取消邀请
 turns:Record<Role,Turn>;
 promise?:{text:string; author:Role; accepted:boolean};
 [key:string]:unknown
}
export const startRead=(author:Role,title:string,pieces:Piece[]):Story=>({
 id:uid(),kind:'read',author,time:Date.now(),title,
 turns:{a:{pieces:[]},b:{pieces:[]},[author]:{pieces,confirmed:true}}
})
export const isLight=(s:Story)=>!s.closed&&!!s.turns.a.save&&!!s.turns.b.save
export type Props={
 role:Role; page:Page; id?:string; go:Go; switchRole:()=>void;
 stories:Story[]; put:(story:Story)=>void; toast:(msg:string)=>void
}
export type PanelProps={title:string; sub?:ReactNode; children:ReactNode; back?:()=>void; wide?:boolean; className?:string}

