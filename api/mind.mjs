import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {fork} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import {Perspective,perspectiveService} from './perspective.mjs'

const snippet=z.string().trim().max(280)
const base=z.object({fact:snippet.min(1),view:snippet.default(''),ask:snippet.default(''),context:snippet.default('')})
export const Request=z.discriminatedUnion('kind',[
 Perspective,
 base.extend({kind:z.literal('reflect'),step:z.number().int().min(0).max(3),answers:z.array(snippet).max(4),prior:snippet.optional()}),
 base.extend({kind:z.literal('write'),selected:z.array(snippet).max(4)}),
 z.object({kind:z.literal('portrait'),sources:z.array(z.object({fact:snippet.min(1),action:snippet.min(1),context:snippet,after:snippet})).min(2).max(4),exceptions:z.array(z.object({fact:snippet,action:snippet,context:snippet})).max(2)})
])
const path=resolve(process.env.LINGYU_MODEL||fileURLToPath(new URL('../.engine/Qwen3-4B-Q4_K_M.gguf',import.meta.url)))
export function createGuide({enabled=existsSync(path)}={}){
 let worker,ready=false,queue=[],current,idle,stuck,failedAt=0,backend=''
 const remote=perspectiveService()
 function status(){return {available:enabled,remote:remote.provider,engine:enabled?'Qwen3-4B':'',state:!enabled?'unavailable':ready?'ready':worker?'loading':(Date.now()-failedAt<20000?'unavailable':'sleeping'),backend}}
 function rejectPending(error){
  if(current){current.reject(error);current=null}
  for(const q of queue)q.reject(error)
  queue=[];clearTimeout(stuck)
 }
 const stop=()=>{
  const w=worker;worker=undefined;ready=false;backend=''
  clearTimeout(idle);clearTimeout(stuck)
  if(w&&!w.killed)w.kill()
 }
 const fail=()=>{
  failedAt=Date.now()
  rejectPending(Error('本机模型暂时不可用，请手写或使用示例。'));stop()
 }
 function run(){
  if(!ready||!worker||current)return
  clearTimeout(idle)
  if(!queue.length){
   idle=setTimeout(stop,15*60*1000);idle.unref();return
  }
  current=queue.shift()
  stuck=setTimeout(fail,45000);stuck.unref()
  worker.send({id:current.id,request:current.request})
 }
 function warm(){
  if(!enabled||worker||Date.now()-failedAt<20000)return
  const child=fork(fileURLToPath(new URL('./inference.mjs',import.meta.url)),[path],{
   stdio:['ignore','ignore','ignore','ipc'],execArgv:[],windowsHide:true})
  worker=child
  stuck=setTimeout(fail,65000);stuck.unref()
  child.on('message',msg=>{
   if(child!==worker)return
   if(msg.ready){backend=msg.backend;ready=true;clearTimeout(stuck);run();return}
   if(msg.failed){fail();return}
   if(current?.id!==msg.id)return
   clearTimeout(stuck)
   if(msg.result)current.resolve({engine:'Qwen3-4B',source:'model',...msg.result})
   else current.reject(Error('这次没能生成合适的表达，原文已保留。'))
   current=null;run()
  })
  child.once('error',()=>{if(worker===child)fail()})
  child.once('exit',()=>{if(worker===child)fail()})
 }
 function ask(input,signal){
  const request=Request.parse(input)
  if(request.kind==='perspective')return remote.read(request,signal)
  if(!enabled||Date.now()-failedAt<20000||queue.length>=3)throw Error('模型正在休息，稍后再试。')
  const id=randomUUID()
  return new Promise((resolve,reject)=>{
   queue.push({id,request,resolve,reject})
   signal?.addEventListener('abort',()=>{
    const i=queue.findIndex(q=>q.id===id)
    if(i>=0){queue.splice(i,1);reject(Error('请求已取消'))}
    if(current?.id===id)worker?.send({abort:id})
   },{once:true})
   warm();run()
  })
 }
 function close(){remote.close();rejectPending(Error('服务已关闭'));stop()}
 return {status,warm,ask,close}
}

