import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM,VirtualConsole} from 'jsdom'
import {fireEvent} from '@testing-library/dom'

const scenes=[
 ['落子','stone','.leaf-drop','.leaf-spray'],
 ['听潮','tide','.leaf-ripple','.leaf-meeting'],
 ['寻根','root','.leaf-root','.leaf-tip'],
 ['结灯','lantern','.leaf-flame','.leaf-shimmer']
]

async function openBook(t,file,route){
 const vc=new VirtualConsole(),errors=[]
 vc.on('jsdomError',e=>errors.push(e.message))
 const dom=new JSDOM(readFileSync((process.env.LINGYU_OUTPUT||'release')+'/'+file+'.html','utf8'),{
  url:'file:///book.html#'+route,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){w.scrollTo=()=>{}}
 })
 const d=dom.window.document
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[])})
 const until=async ready=>{
  for(let i=0;i<90;i++){
   if(ready())return
   await new Promise(done=>setTimeout(done,20))
  }
  assert.ok(ready(),String(ready))
 }
 await until(()=>d.querySelectorAll('.j-card').length===4)
 return {d,until}
}

for(const [file,route] of [['桃花共读','scroll/cards'],['灵语桥','story/cards']]){
 test(file+'的四种牌画与本幕动画一一对应，重播与收回保持输入和焦点',async t=>{
  const {d,until}=await openBook(t,file,route)
  for(const [i,[name,effect,part,other]] of scenes.entries()){
   const card=d.querySelector('.j-card.j-'+i)
   const small=card.querySelector('.leaf-plate')
   assert.equal(small.dataset.motif,effect)
   fireEvent.click(card)
   await until(()=>d.querySelector('[role=dialog]')?.getAttribute('aria-label')===name)
   const dialog=d.querySelector('.j-focus'),large=dialog.querySelector('.leaf-plate')
   for(const plate of [small,large]){
    assert.equal(plate.dataset.motif,effect)
    assert.equal(Number(plate.querySelector('image').getAttribute('x')),0-418*i)
    assert.ok(plate.querySelector(part)&&plate.querySelector(other))
    for(const [,foreign,first,last] of scenes){
     if(foreign!==effect)assert.ok(!plate.querySelector(first==='.leaf-ripple'?last:first))
    }
   }
   assert.deepEqual([...large.querySelectorAll('.leaf-accents [class]')].map(e=>e.getAttribute('class')),
                    [...small.querySelectorAll('.leaf-accents [class]')].map(e=>e.getAttribute('class')))
   const field=dialog.querySelector('textarea')
   if(field)fireEvent.change(field,{target:{value:'重播时要留下这一句'}})
   const old=large.querySelector('.leaf-accents')
   fireEvent.click(dialog.querySelector('.leaf-replay'))
   await until(()=>!old.isConnected)
   assert.ok(d.querySelector('.j-focus')===dialog)
   assert.equal(dialog.querySelector('.leaf-plate').dataset.motif,effect)
   if(field)assert.equal(dialog.querySelector('textarea').value,'重播时要留下这一句')
   fireEvent.click(dialog.querySelector('.j-exit'))
   await until(()=>!d.querySelector('[role=dialog]'))
   assert.ok(d.activeElement===card)
  }
 })
}
