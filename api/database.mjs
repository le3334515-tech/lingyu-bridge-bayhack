import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import {z} from 'zod'
import {apply,blankBook,book,garden,id,insist,project} from './room.mjs'

const encode=promisify(scrypt)
const hash=key=>createHash('sha256').update(key).digest('hex')
const fresh=()=>randomBytes(32).toString('base64url')
const letters='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const pin=()=>Array.from({length:10},()=>letters[randomInt(letters.length)]).join('')
const duration=30*86400000
const nick=z.string().trim().regex(/^[\p{L}\p{N}·_-]{1,10}$/u)
const user=z.string().trim().toLowerCase().regex(/^[\p{L}\p{N}_.-]{3,32}$/u)
const pass=z.string().min(8).max(128)
const draft=z.object({greeting:z.string().max(24).optional(),note:z.string().max(600),card:z.enum(['赠玉','围炉','归舟','重逢']).optional()})
const mutation=z.object({ticket:id,account:id,room:id.nullable(),command:z.discriminatedUnion('op',[
 z.object({op:z.literal('book'),book,version:z.number().int().nonnegative()}),
 z.object({op:z.literal('draft'),key:z.union([z.literal('new'),id]),value:draft.nullable()}),
 z.object({op:z.literal('room'),data:z.unknown()})
])})
const derive=(p,salt)=>encode(p,salt,64,{N:32768,r:8,p:3,maxmem:70*1024*1024})
const toRow=JSON.stringify
const read=JSON.parse
export function openLibrary(path){
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS members(
  uid TEXT PRIMARY KEY, account TEXT NOT NULL UNIQUE, name TEXT NOT NULL, salt TEXT NOT NULL, secret TEXT NOT NULL,
  room TEXT, rev INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 0, book TEXT NOT NULL, drafts TEXT NOT NULL DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES members(uid) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, sideA TEXT NOT NULL, sideB TEXT NOT NULL, shared TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS invites(key TEXT PRIMARY KEY, person TEXT NOT NULL UNIQUE REFERENCES members(uid) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS tickets(person TEXT REFERENCES members(uid) ON DELETE CASCADE, ticket TEXT, created INTEGER, PRIMARY KEY(person,ticket));
 CREATE INDEX IF NOT EXISTS session_member ON sessions(person);
 `)
 const compiled=new Map()
 function q(sql){
  if(!compiled.has(sql))compiled.set(sql,db.prepare(sql))
  return compiled.get(sql)
 }
 function atomic(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 const load=uid=>q('SELECT * FROM members WHERE uid=?').get(uid)
 const byAccount=a=>q('SELECT * FROM members WHERE account=?').get(a)
 const roomOf=m=>m?.room?q('SELECT * FROM rooms WHERE code=?').get(m.room):undefined
 const meIn=(m,room)=>!room||room.sideA===m.uid?'a':'b'
 function resolve(token){
  if(!token)return null
  const id=q('SELECT person FROM sessions WHERE token=? AND expires>?').get(hash(token),Date.now())
  return id?load(id.person):null
 }
 // Heartbeats need the authenticated seat, not the book, drafts or shared album.
 function duoSeat(token){
  if(!token)return null
  const login=hash(token)
  const row=q(`SELECT m.uid,m.room,r.sideA,r.sideB FROM sessions s
   JOIN members m ON m.uid=s.person LEFT JOIN rooms r ON r.code=m.room
   WHERE s.token=? AND s.expires>?`).get(login,Date.now())
  if(!row)return null
  const {uid,room,sideA,sideB}=row
  return {uid,room,login,role:uid===sideA?'a':uid===sideB?'b':null}
 }
 function issue(m){
  const token=fresh(),now=Date.now()
  q('DELETE FROM sessions WHERE expires<=?').run(now)
  q('DELETE FROM invites WHERE expires<=?').run(now)
  q('DELETE FROM tickets WHERE created<=?').run(now-7*86400000)
  q('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),m.uid,now+duration)
  return token
 }
 function logout(token){if(token)q('DELETE FROM sessions WHERE token=?').run(hash(token))}
 function state(m,since){
  if(!m)return {member:null}
  const room=roomOf(m),side=meIn(m,room)
  const revision=[m.uid,m.rev,room?.rev||0].join('.')
  if(since===revision)return null
  const peer=room&&q('SELECT name FROM members WHERE uid=?').get(side==='a'?room.sideB:room.sideA)
  return {revision,member:{uid:m.uid,name:m.name,account:m.account,role:side,room:m.room,peer:peer?.name||'',version:m.version},
   book:read(m.book),drafts:read(m.drafts),...project(room?read(room.shared):garden(),side)}
 }
 async function enter(data,create,check){
  const {account,password,name}=z.object({account:user,password:pass,name:nick.optional()}).parse(data)
  const prior=byAccount(account)
  const salt=create?fresh():prior?.salt||fresh()
  const key=await derive(password,salt)
  return atomic(()=>{
   let m=byAccount(account)
   if(create){
    insist(name,'请先取一个昵称。',400)
    insist(!m,'这个登录名已被使用，请换一个。')
    if(check)check()
    q('INSERT INTO members(uid,account,name,salt,secret,book) VALUES(?,?,?,?,?,?)').run(randomUUID(),account,name,salt,key.toString('hex'),toRow(blankBook()))
    m=byAccount(account)
   }else insist(m&&m.salt===salt&&timingSafeEqual(key,Buffer.from(m.secret,'hex')),'登录名或口令不对，请再试一次。',401)
   return {token:issue(m),member:m}
  })
 }
 function issueInvite(m){
  insist(!m.room,'已经有同行的人。')
  const expires=Date.now()+10*60000
  const code=pin()
  q('INSERT OR REPLACE INTO invites VALUES(?,?,?)').run(hash(code),m.uid,expires)
  return {code,expires}
 }
 function cancelInvite(m){q('DELETE FROM invites WHERE person=?').run(m.uid)}
 function lookup(code){
  const key=hash(z.string().trim().toUpperCase().regex(/^[2-9A-HJ-NP-Z]{10}$/).parse(code))
  const invitation=q('SELECT person FROM invites WHERE key=? AND expires>?').get(key,Date.now())
  const ref=invitation&&load(invitation.person)
  insist(ref&&!ref.room,'同行码已使用或过期，请对方重新生成。',400)
  return ref
 }
 function join(uid,code){
  return atomic(()=>{
   const me=load(uid),them=lookup(code)
   insist(!me.room&&me.uid!==them.uid,'请用两个不同且尚未结伴的账号。')
   const rid=randomUUID()
   q('INSERT INTO rooms(code,sideA,sideB,shared) VALUES(?,?,?,?)').run(rid,them.uid,me.uid,toRow(garden()))
   q('UPDATE members SET room=?,rev=rev+1 WHERE uid IN (?,?)').run(rid,me.uid,them.uid)
   cancelInvite(me);cancelInvite(them)
   return load(uid)
  })
 }
 function rename(m,value){
  const name=nick.parse(value)
  q('UPDATE members SET name=?,rev=rev+1 WHERE uid=?').run(name,m.uid)
  if(m.room)q('UPDATE rooms SET rev=rev+1 WHERE code=?').run(m.room)
  return load(m.uid)
 }
 async function accountAction(m,token,action,data){
  const key=await derive(pass.parse(data.password),m.salt)
  insist(timingSafeEqual(key,Buffer.from(m.secret,'hex')),'口令不正确。',403)
  const salt=fresh(),newKey=action==='password'?await derive(pass.parse(data.next),salt):undefined
  return atomic(()=>{
   const current=resolve(token)
   insist(current&&current.salt===m.salt&&m.room===current.room,'账户状态有变化，请刷新。')
   if(action==='password'){
    q('UPDATE members SET salt=?,secret=?,rev=rev+1 WHERE uid=?').run(salt,newKey.toString('hex'),m.uid)
    q('DELETE FROM sessions WHERE person=?').run(m.uid)
    cancelInvite(m)
    return {member:load(m.uid),token:issue(m)}
   }
   if(m.room){
    insist(data.room===m.room)
    q("UPDATE members SET room=NULL,drafts='{}',rev=rev+1 WHERE room=?").run(m.room)
    q('DELETE FROM rooms WHERE code=?').run(m.room)
   }
   if(action==='delete')q('DELETE FROM members WHERE uid=?').run(m.uid)
   return {member:load(m.uid)||null}
  })
 }
 function mutate(uid,data){
  const {ticket,account,room,command:c}=mutation.parse(data)
  return atomic(()=>{
   const m=load(uid)
   insist(account===uid,'账号已变化，请刷新。')
   insist(m.room===room||c.op==='book','结伴状态已更新，请刷新后再试。')
   const used=q('INSERT OR IGNORE INTO tickets VALUES(?,?,?)').run(uid,ticket,Date.now())
   if(!used.changes)return m
   if(c.op==='book'){
    insist(c.version===m.version,'另一台设备已改动自卷，请重新核对。')
    q('UPDATE members SET book=?,version=version+1,rev=rev+1 WHERE uid=?').run(toRow(c.book),uid)
   }else if(c.op==='draft'){
    insist(m.room,'请先结伴。')
    const drafts=read(m.drafts)
    if(c.value)drafts[c.key]=c.value
    else delete drafts[c.key]
    insist(Object.keys(drafts).length<=100,'请先整理信笺草稿。')
    q('UPDATE members SET drafts=?,rev=rev+1 WHERE uid=?').run(toRow(drafts),uid)
   }else{
    const room=roomOf(m)
    insist(room,'请先邀请对方结伴。')
    const next=apply(read(room.shared),c.data,meIn(m,room),m.name)
    const payload=toRow(next)
    insist(payload.length<=30000000,'园中空间已满，请整理一些照片后再试。')
    q('UPDATE rooms SET shared=?, rev=rev+1 WHERE code=?').run(payload,room.code)
   }
   return load(uid)
  })
 }
 return {enter,resolve,duoSeat,state,logout,issueInvite,cancelInvite,lookup,join,rename,accountAction,mutate,close:()=>db.close()}
}

