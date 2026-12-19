import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import sharp from 'sharp'
import jsQR from 'jsqr'
import worker from '../cloud/worker.mjs'
import {canvasForTests} from './canvas.mjs'
import {screen} from './screen.mjs'

export const base='https://le3334515-tech.github.io/lingyu-bridge'
// Execute the worker and its migration in memory. Only the D1 binding is substituted.
export function service(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('cloud/drizzle/0000_rooms.sql','utf8'))
 t.after(()=>db.close())
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql)
   return {bind:(...args)=>({first:()=>stmt.get(...args)??null,run:()=>({meta:stmt.run(...args)})})}
  },
  batch(statements){
   db.exec('BEGIN')
   try{const results=statements.map(s=>s.run());db.exec('COMMIT');return results}
   catch(err){db.exec('ROLLBACK');throw err}
  }
 }
 return async(route='duo',storage,local)=>{
  const calls=[],garden=[],seats=[],syncs=[],profileUpdates=[]
  const s=await screen(t,{base,async send(url,init){
   const req=new Request(url,init)
   req.headers.set('Origin',new URL(base).origin)
   const {action,room,token,session,...detail}=JSON.parse(init.body)
   calls.push(action)
   if('name' in detail||'names' in detail)profileUpdates.push({action,name:detail.name,names:detail.names})
   if(action==='sync')syncs.push(detail)
   const res=await worker.fetch(req,{DB})
   assert.equal(res.headers.get('Access-Control-Allow-Origin'),new URL(base).origin)
   // Keep the server projection so a hidden field cannot pass a DOM-only check.
   if(res.ok&&res.status!==204){
    const state=await res.clone().json()
    if(action==='create'||action==='join')seats.push({room:state.room,role:state.role})
    if(Array.isArray(state.visits))garden.push({...state,room})
   }
   return res
  }},route,{configure(w){
   w.document.documentElement.dataset.edition='visit'
   w.TextEncoder=TextEncoder
   canvasForTests(w)
   for(const [key,value] of Object.entries(storage??{}))w.sessionStorage.setItem(key,value)
   for(const [key,value] of Object.entries(local??{}))w.localStorage.setItem(key,value)
  }})
  return {...s,calls,garden,seats,syncs,profileUpdates}
 }
}
export const phase=(s,name)=>s.until(()=>s.q('.duo[data-phase="'+name+'"]'),name)
export async function enterText(s,value,label='写好了'){
 if(s.q('.duo[data-phase=event]')&&!s.q('.duo-editor textarea'))await s.tap(s.q('.duo-card.mine .card-open'))
 await s.set(value,'.duo textarea')
 await s.tap(label)
}

export async function scanInvitation(a){
 const png=Buffer.from(a.q('.duo-invite img').src.split(',')[1],'base64')
 const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const code=a.q('.duo-invite strong').textContent.replaceAll(' ','')
 assert.match(code,/^[A-Z0-9]{10}$/)
 const link=jsQR(new Uint8ClampedArray(data),info.width,info.height).data
 assert.equal(link,base+'/?v=1511b#duo/'+code)
 return new URL(link).hash.slice(1)
}
