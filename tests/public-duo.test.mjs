import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import sharp from 'sharp'
import jsQR from 'jsqr'
import worker from '../cloud/worker.mjs'
import {canvasForTests} from './canvas.mjs'
import {screen} from './screen.mjs'

const base='https://le3334515-tech.github.io/lingyu-bridge'
// Execute the worker and its migration in memory. Only the D1 binding is substituted.
function service(t){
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
 return async(route='duo',storage)=>{
  const calls=[]
  const s=await screen(t,{base,async send(url,init){
   const req=new Request(url,init)
   req.headers.set('Origin',new URL(base).origin)
   calls.push(JSON.parse(init.body).action)
   const res=await worker.fetch(req,{DB})
   assert.equal(res.headers.get('Access-Control-Allow-Origin'),new URL(base).origin)
   return res
  }},route,{configure(w){
   w.document.documentElement.dataset.edition='visit'
   w.TextEncoder=TextEncoder
   canvasForTests(w)
   for(const [key,value] of Object.entries(storage??{}))w.sessionStorage.setItem(key,value)
  }})
  return {...s,calls}
 }
}
const phase=(s,name)=>s.until(()=>s.q('.duo[data-phase="'+name+'"]'),name)
async function enterText(s,value,label='写好了'){
 await s.set(value,'.duo textarea')
 await s.tap(label)
}
test('公网双人灵语扫码直接加入，同行码只用一次，四幕互看与游园奖励可用',async t=>{
 const visit=service(t)
 const a=await visit('home')
 assert.deepEqual(a.calls,[])
 await a.tap(a.q('.gate-chao'))
 await a.until(()=>a.q('.duo-invite img'),'专属邀请二维码')
 assert.equal(a.q('.mast,.dock,.connect'),null)
 assert.ok(a.btn('复制链接')&&a.btn('同机体验'))
 const png=Buffer.from(a.q('.duo-invite img').src.split(',')[1],'base64')
 const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const code=a.q('.duo-invite strong').textContent.replaceAll(' ','')
 assert.match(code,/^[A-Z0-9]{10}$/)
 const link=jsQR(new Uint8ClampedArray(data),info.width,info.height).data
 assert.equal(link,base+'/#duo/'+code)
 const route=new URL(link).hash.slice(1)
 const b=await visit(route)
 await Promise.all([phase(a,'event'),phase(b,'event')])
 assert.equal(b.calls[0],'join')
 assert.ok(!b.calls.includes('create'))
 const c=await visit(route)
 await c.until(()=>c.q('[role=alert]'),'阻止重复加入')
 assert.match(c.q('[role=alert]').textContent,/已使用|已过期/)
 assert.deepEqual(c.calls,['join'])
 await enterText(a,'我没等到你。')
 b.signal()
 await b.until(()=>b.q('.duo-status')?.textContent.includes('已写好'),'等待另一张牌')
 assert.ok(!b.body().includes('我没等到你。'))
 await enterText(b,'我在桥的另一边。')
 a.signal()
 await Promise.all([phase(a,'tide'),phase(b,'tide')])
 assert.deepEqual(a.all('.duo-pair p').map(p=>p.textContent),['我没等到你。','我在桥的另一边。'])
 await a.tap('下一步')
 await b.tap('下一步')
 a.signal()
 await Promise.all([phase(a,'root'),phase(b,'root')])
 await enterText(a,'我记错了桥头。')
 await enterText(b,'我没看清留言。')
 a.signal()
 await Promise.all([phase(a,'light'),phase(b,'light')])
 assert.ok(a.body().includes('我没看清留言。')&&b.body().includes('我记错了桥头。'))
 await enterText(a,'下次见面发个定位。','点亮桥灯')
 await enterText(b,'好，等你一起。','点亮桥灯')
 a.signal()
 await Promise.all([phase(a,'done'),phase(b,'done')])
 assert.ok(a.body().includes('好，等你一起。')&&b.body().includes('下次见面发个定位。'))
 await b.tap('去游园')
 await b.until(()=>b.q('.places'),'游园奖励')
})

test('公网房间支持粘贴链接、刷新恢复，扫新码优先于标签页的旧房间',async t=>{
 const visit=service(t)
 const a=await visit(),b=await visit()
 const getCode=async s=>{
  await s.until(()=>s.q('.duo-invite strong'),'同行码')
  return s.q('.duo-invite strong').textContent.replaceAll(' ','')
 }
 const code=await getCode(a)
 await getCode(b)
 const previous={...b.w.sessionStorage}
 await b.set(base+'/#duo/'+code,'.join-code')
 await b.tap('加入')
 await phase(b,'event')
 assert.deepEqual(b.calls.filter(x=>['create','join'].includes(x)),['create','join'])
 const saved={...b.w.sessionStorage}
 await b.go('home')
 const restored=await visit('duo/'+code,saved)
 await phase(restored,'event')
 assert.equal(restored.calls[0],'sync')
 const c=await visit()
 const next=await getCode(c)
 const joined=await visit('duo/'+next,previous)
 await phase(joined,'event')
 assert.equal(joined.calls[0],'join')
 assert.ok(!joined.calls.includes('create'))
})
