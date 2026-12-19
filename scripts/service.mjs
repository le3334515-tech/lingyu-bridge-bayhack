import {randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const folder=fileURLToPath(new URL('../.private/',import.meta.url))
const path=name=>resolve(folder,name)
function ticket(key){
 try{
  const s=readFileSync(path(key),'utf8')
  return /^[0-9a-f-]{36}$/.test(s)?s:null
 }catch{return null}
}
function key(port){return 'host-'+Number(port)+'.id'}
export function watchForExit(port,stop){
 mkdirSync(folder,{recursive:true})
 const id=randomUUID()
 const handle=key(port)
 const mark=path('exit-'+id)
 writeFileSync(path(handle),id)
 const timer=setInterval(()=>{if(existsSync(mark))stop()},400)
 timer.unref()
 return ()=>{
  clearInterval(timer)
  if(ticket(handle)===id)rmSync(path(handle),{force:true})
  rmSync(mark,{force:true})
 }
}
export async function requestExit(port){
 const handle=key(port)
 const id=ticket(handle)
 if(!id)return false
 const mark=path('exit-'+id)
 writeFileSync(mark,'')
 for(let i=0;i<30;i++){
  await new Promise(ok=>setTimeout(ok,110))
  if(ticket(handle)!==id)return true
 }
 rmSync(mark,{force:true})
 return false
}
