import {JSDOM,VirtualConsole} from 'jsdom'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fireEvent} from '@testing-library/dom'
const js=readFileSync('dist/'+readFileSync('dist/index.html','utf8').match(/src="(.+?\.js)"/)[1],'utf8')
export const wait=(n=40)=>new Promise(resolve=>setTimeout(resolve,n))
export async function screen(t,person,route='home',opts={}){
 const errors=[],v=new VirtualConsole()
 v.on('error',e=>errors.push(e.message||String(e)))
 v.on('jsdomError',e=>errors.push(e.message))
 const box=new JSDOM('<!DOCTYPE html><div id="root"></div>',{
  runScripts:'outside-only',pretendToBeVisual:true,url:person.base+'/#'+route,virtualConsole:v
 })
 const w=box.window,d=w.document
 w.scrollTo=()=>{}
 w.AbortController=AbortController;w.AbortSignal=AbortSignal
 w.matchMedia=()=>({matches:opts.motion!==true})
 let block=false,changes=0
 w.fetch=async (path,init)=>{
  if(block)throw Error('test offline')
  if(path==='/api/change')changes++
  return person.send(path,init)
 }
 const q=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)]
 const btn=s=>all('button').find(b=>b.textContent.trim()===s)
 const body=()=>d.body.textContent
 async function until(fn,label='',timeout=5100){
  const deadline=Date.now()+timeout
  while(!fn()){
   if(Date.now()>deadline)assert.fail('没有出现 '+label+' · '+body().slice(0,260)+' · '+errors.join(','))
   await wait(32)
  }
 }
 async function tap(what){
  const el=typeof what==='string'?btn(what):what
  assert.ok(el&&!el.disabled,'按钮 '+what+' · '+body().slice(0,300))
  fireEvent.click(el);await wait()
 }
 const set=async (value,target='textarea',index=0)=>{
  const input=all(target)[index]
  assert.ok(input,target+' · '+body().slice(0,230))
  fireEvent.input(input,{target:{value}});await wait(28)
 }
 const go=async route=>{w.location.hash=route;await wait(65)}
 const close=()=>box.window.close()
 t.after(()=>{close();assert.deepEqual(errors,[])})
 opts.configure?.(w)
 w.eval(js)
 await until(()=>q('main:not(.loading)'),'主应用')
 return {q,all,btn,body,tap,go,set,until,w,close,signal:()=>w.dispatchEvent(new w.Event('online')),offline:b=>block=b,get changes(){return changes}}
}
