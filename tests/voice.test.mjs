import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screen,wait} from './screen.mjs'
import {runServer} from './http-client.mjs'

const review='[aria-label="校对语音文字"]'
const cancel='[aria-label="取消语音输入"]'
const segment=(transcript,isFinal=true)=>Object.assign([{transcript}],{isFinal})

// Advance only the page's listening clock. The test runner and DOM polling
// keep their real timers, and the browser API never receives real audio.
function listeningClock(w){
 const timers=new Map(),origin=w.Date.now(),start=w.performance.now()
 let now=0,id=0
 w.Date.now=()=>origin+now
 w.performance.now=()=>start+now
 function schedule(fn,ms,repeat){
  const delay=Math.max(1,ms||0)
  timers.set(++id,{fn,at:now+delay,interval:repeat?delay:0})
  return id
 }
 w.setTimeout=(fn,ms)=>schedule(fn,ms,false)
 w.setInterval=(fn,ms)=>schedule(fn,ms,true)
 w.clearTimeout=w.clearInterval=key=>timers.delete(key)
 return ms=>{
  const end=now+ms
  for(;;){
   const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]
   if(!next||next[1].at>end)break
   const [key,job]=next
   now=job.at
   if(job.interval)job.at+=job.interval
   else timers.delete(key)
   job.fn()
  }
  now=end
 }
}

// Stub the browser API boundary, leaving the released UI, routing, editing and
// sharing logic intact. Never record audio or contact an external recognizer.
async function publicScreen(t,route='solo',engine='SpeechRecognition'){
 const sessions=[],requests=[]
 const s=await screen(t,{base:'https://example.invalid'},route,{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.isSecureContext=true
  w.fetch=async url=>{requests.push(url);throw Error('公开版不能请求主机')}
  if(!engine)return
  w[engine]=class{
   start(){sessions.push(this);this.onstart?.()}
   result(text,isFinal=true){
    this.onresult?.({resultIndex:0,results:[segment(text,isFinal)]})
   }
   stop(){this.stopped=true;this.onend?.()}
   abort(){this.aborted=true;this.onend?.()}
  }
 }})
 t.after(()=>assert.deepEqual(requests,[]))
 return {...s,sessions}
}

test('公开版轻点一次开始中文听写，临时结果不写入，校对后才追加',async t=>{
 const s=await publicScreen(t)
 await s.set('今晚，')
 assert.equal(s.sessions.length,0)
 await s.tap('语音')
 assert.equal(s.sessions.length,1)
 const mic=s.sessions[0]
 assert.equal(mic.lang,'zh-CN')
 assert.equal(mic.continuous,true)
 assert.equal(mic.interimResults,true)
 mic.result('其实我想',false)
 await wait()
 assert.equal(s.q('textarea').value,'今晚，')
 assert.ok(!s.q(review))
 assert.match(s.q('.speech').textContent,/其实我想/)
 mic.result('其实我想见面。')
 await s.tap('说好了')
 assert.ok(mic.stopped)
 assert.equal(s.q(review).value,'其实我想见面。')
 assert.equal(s.q('textarea').value,'今晚，')
 await s.set('我很期待见到你。',review)
 await s.tap('追加到末尾')
 assert.equal(s.q('textarea').value,'今晚，我很期待见到你。')
 assert.ok(!s.q('.speech.expanded'))
})

test('停顿、无语音和识别引擎分段都继续听写，手动结束才校对完整原文',async t=>{
 const s=await publicScreen(t)
 await s.tap('语音')
 async function resume(silent=false){
  const n=s.sessions.length,previous=s.sessions.at(-1)
  if(silent)previous.onerror({error:'no-speech'})
  previous.onend?.()
  await s.until(()=>s.sessions.length>n&&s.btn('说好了'),'继续听写')
  const current=s.sessions[n]
  assert.equal(s.sessions.length,n+1)
  assert.notEqual(current,previous)
  assert.equal(current.continuous,true)
  assert.equal(current.lang,'zh-CN')
  assert.ok(!s.q(review)&&!s.q('.speech [role=alert]'))
  return current
 }
 const first=await resume(true)
 first.result('我想')
 const second=await resume()
 second.result('跟你',false)
 await wait()
 assert.equal(s.q('.spoken-line').textContent,'我想跟你')
 second.result('和你说，')
 second.onresult({resultIndex:1,results:[segment('和你说，'),segment('那天')]})
 await resume()
 const last=await resume(true)
 last.result('我很高兴。')
 await wait()
 assert.equal(s.q('.spoken-line').textContent,'我想和你说，那天我很高兴。')
 assert.equal(s.q('textarea').value,'')
 await s.tap('说好了')
 assert.ok(last.stopped)
 assert.equal(s.q(review).value,'我想和你说，那天我很高兴。')
 assert.equal(s.sessions.length,5)
 assert.equal(s.q('textarea').value,'')
})

test('连续听写超过 59 秒仍能接收新内容，手动停止后不再启动',async t=>{
 const s=await publicScreen(t)
 const advance=listeningClock(s.w)
 await s.tap('语音')
 const mic=s.sessions[0]
 mic.result('我还有话',false)
 advance(125000)
 await wait()
 assert.ok(!mic.stopped&&!mic.aborted)
 assert.equal(s.sessions.length,1)
 assert.ok(s.btn('说好了')&&!s.q(review))
 mic.result('我还有话想说。')
 await s.tap('说好了')
 assert.ok(mic.stopped)
 advance(10000)
 await wait()
 assert.equal(s.sessions.length,1)
 assert.equal(s.q(review).value,'我还有话想说。')
})

test('自动接续后忽略旧识别器的迟到回调，取消会终止收音并撤销后续接续',async t=>{
 const s=await publicScreen(t,'solo','webkitSpeechRecognition')
 await s.set('先保留这句。')
 const advance=listeningClock(s.w)
 await s.tap('语音')
 const first=s.sessions[0]
 // Capture already queued callbacks even if cleanup clears the API properties.
 const {onresult,onerror,onend}=first
 first.result('旧片段')
 onend()
 advance(5000)
 await s.until(()=>s.sessions.length===2,'开启下一段')
 const current=s.sessions[1]
 current.result('正在听')
 onresult({resultIndex:0,results:[segment('迟到的识别')]})
 onerror({error:'not-allowed'})
 onend()
 await wait()
 assert.equal(s.q('.spoken-line').textContent,'旧片段正在听')
 assert.ok(!s.q('.speech [role=alert]'))
 const lateResult=current.onresult,lateEnd=current.onend
 await s.tap(s.q(cancel))
 assert.ok(current.aborted)
 lateResult({resultIndex:0,results:[segment('取消后的识别')]})
 lateEnd()
 advance(10000)
 await wait()
 assert.equal(s.sessions.length,2)
 assert.ok(!s.q('.speech.expanded'))
 assert.equal(s.q('textarea').value,'先保留这句。')
 assert.doesNotMatch(s.body()+JSON.stringify(s.w.localStorage),/旧片段|迟到的识别|取消后的识别/)
})

test('浏览器听写断线后优先用键盘续写，主动重试成功后恢复普通听写',async t=>{
 const s=await publicScreen(t,'solo','webkitSpeechRecognition')
 await s.set('原先写好的话。')
 const field=s.q('textarea')
 field.setSelectionRange(0,2)
 await s.tap('语音')
 const first=s.sessions[0],late=first.onresult
 first.onerror({error:'network'})
 first.onend?.()
 await wait()
 assert.equal(s.q('.speech-options .primary')?.textContent.trim(),'键盘听写')
 assert.doesNotMatch(s.q('.speech-options').textContent,/请检查网络/)
 assert.ok(s.btn('重试浏览器听写'))
 await s.tap('键盘听写')
 assert.equal(s.w.document.activeElement,field)
 assert.equal(field.value,'原先写好的话。')
 assert.equal(field.selectionStart,field.value.length)
 assert.equal(field.selectionEnd,field.value.length)
 await s.set('原先写好的话。键盘补了一句。')
 await s.tap(s.q(cancel))
 await s.tap('语音')
 assert.ok(s.q('.speech-keyboard'))
 assert.equal(s.w.document.activeElement,field)
 assert.equal(s.sessions.length,1)
 await s.tap('重试浏览器听写')
 assert.equal(s.sessions.length,2)
 s.sessions[1].result('又能听到了。')
 late({results:[segment('上次的迟到结果。')]})
 await s.tap('说好了')
 assert.equal(s.q(review).value,'又能听到了。')
 await s.tap('追加到末尾')
 assert.equal(field.value,'原先写好的话。键盘补了一句。又能听到了。')
 await s.tap('语音')
 assert.equal(s.sessions.length,3)
 assert.ok(s.btn('说好了'))
 await s.tap(s.q(cancel))
})

test('听写中断保留已完成和临时片段，在校对框继续听写后仅追加一次',async t=>{
 const s=await publicScreen(t)
 await s.set('那天，')
 await s.tap('语音')
 const mic=s.sessions[0],late=mic.onresult
 mic.onresult({results:[segment('我还想'),segment('告诉你',false)]})
 mic.onerror({error:'network'})
 mic.onend?.()
 await wait()
 const draft=s.q(review)
 assert.equal(draft.value,'我还想告诉你')
 assert.equal(s.q('textarea').value,'那天，')
 assert.doesNotMatch(JSON.stringify(s.w.localStorage),/我还想告诉你/)
 draft.setSelectionRange(0,0)
 await s.tap('继续听写')
 assert.equal(s.w.document.activeElement,draft)
 assert.equal(draft.selectionStart,draft.value.length)
 assert.equal(draft.selectionEnd,draft.value.length)
 assert.equal(s.sessions.length,1)
 await s.set('我还想告诉你，谢谢。',review)
 late({results:[segment('迟到的识别。')]})
 await wait()
 assert.equal(draft.value,'我还想告诉你，谢谢。')
 assert.equal(s.q('textarea').value,'那天，')
 await s.tap('追加到末尾')
 assert.equal(s.q('textarea').value,'那天，我还想告诉你，谢谢。')
 assert.ok(!s.q('.speech.expanded'))
})

test('开始听写一直没有回调时终止等待，重试后取消不会再弹出超时提示',async t=>{
 const s=await publicScreen(t)
 const advance=listeningClock(s.w)
 s.w.SpeechRecognition.prototype.start=function(){s.sessions.push(this)}
 await s.tap('语音')
 const mic=s.sessions[0],{onstart,onresult,onend}=mic
 advance(11999)
 await wait()
 assert.ok(s.q('.speech-starting'))
 advance(1)
 await wait()
 assert.ok(mic.aborted)
 assert.ok(s.q('.speech-options')&&s.btn('键盘听写'))
 await s.tap('重试浏览器听写')
 assert.equal(s.sessions.length,2)
 onstart()
 onresult({results:[segment('错误的迟到文字。')]})
 onend()
 await wait()
 assert.ok(s.q('.speech-starting'))
 await s.tap(s.q(cancel))
 advance(30000)
 await wait()
 assert.ok(s.sessions[1].aborted)
 assert.equal(s.sessions.length,2)
 assert.ok(!s.q('.speech.expanded'))
 assert.doesNotMatch(s.body()+JSON.stringify(s.w.localStorage),/错误的迟到文字/)
})

test('停顿后续段启动无回调也会超时，并保留前段文字待校对',async t=>{
 const s=await publicScreen(t)
 const advance=listeningClock(s.w)
 await s.tap('语音')
 s.sessions[0].result('想接着说。')
 s.w.SpeechRecognition.prototype.start=function(){s.sessions.push(this)}
 s.sessions[0].onend()
 advance(13000)
 await wait()
 assert.equal(s.sessions.length,2)
 assert.ok(s.sessions[1].aborted)
 assert.equal(s.q(review).value,'想接着说。')
 assert.ok(s.btn('继续听写'))
 await s.tap(s.q(cancel))
 assert.equal(s.q('textarea').value,'')
})

test('连续三段空结束后停止重启，no-speech 和紧随的结束回调只计一次',async t=>{
 const s=await publicScreen(t)
 const advance=listeningClock(s.w)
 await s.tap('语音')
 for(let i=0;i<3;i++){
  assert.equal(s.sessions.length,i+1)
  const mic=s.sessions[i],end=mic.onend
  if(i!==1)mic.onerror({error:'no-speech'})
  end()
  advance(1000)
 }
 advance(30000)
 await wait()
 assert.equal(s.sessions.length,3)
 assert.ok(s.q('.speech-options')&&s.btn('键盘听写'))
 assert.equal(s.q('textarea').value,'')
})

test('点说好了等待最终结果时断线，保留临时文字且不重复收尾',async t=>{
 const s=await publicScreen(t)
 const advance=listeningClock(s.w)
 await s.tap('语音')
 const mic=s.sessions[0],end=mic.onend
 mic.result('已经说完了。',false)
 mic.stop=()=>{}
 await s.tap('说好了')
 assert.ok(s.q('.speech-loading'))
 mic.onerror({error:'network'})
 end()
 await wait()
 assert.equal(s.q(review).value,'已经说完了。')
 await s.set('已经改好了。',review)
 advance(30000)
 await wait()
 assert.equal(s.sessions.length,1)
 assert.equal(s.q(review).value,'已经改好了。')
 assert.equal(s.q('textarea').value,'')
})

test('重新录制和退到后台都清掉早先结果，不把听写自动存成草稿',async t=>{
 const s=await publicScreen(t)
 await s.tap('语音')
 s.sessions[0].result('不想留下的初稿。')
 await s.tap('说好了')
 await s.until(()=>s.q(review),'校对')
 await s.tap('重新录')
 assert.equal(s.sessions.length,2)
 assert.doesNotMatch(s.body(),/不想留下的初稿/)
 const mic=s.sessions[1]
 mic.result('下一条私密语音。',false)
 await wait()
 s.w.dispatchEvent(new s.w.Event('pagehide'))
 await s.until(()=>!s.q('.speech.expanded'),'退到后台后关闭麦克风')
 assert.ok(mic.aborted)
 assert.equal(s.q('textarea').value,'')
 assert.doesNotMatch(s.body()+JSON.stringify(s.w.localStorage),/私密语音|初稿/)
})

test('拒绝、取消和重新听写互不串音，进入指南立即终止未完成的会话',async t=>{
 const s=await publicScreen(t,'solo','webkitSpeechRecognition')
 await s.set('保留打字的部分。')
 await s.tap('语音')
 const first=s.sessions[0]
 first.onerror({error:'not-allowed'})
 first.onend?.()
 await s.until(()=>s.q('.speech [role=alert]'),'麦克风权限提示')
 assert.match(s.q('.speech [role=alert]').textContent,/权限|允许/)
 await s.tap('再试一次')
 const second=s.sessions[1]
 second.result('未确认的文字。',false)
 await s.tap(s.q(cancel))
 assert.ok(second.aborted)
 await s.tap('语音')
 const third=s.sessions[2]
 second.result('已取消的片段。')
 second.onend?.()
 await wait()
 assert.ok(s.btn('说好了'))
 assert.ok(!s.q(review))
 await s.go('guide/voice')
 assert.ok(third.aborted)
 third.result('迟到的文字。')
 third.onend?.()
 await s.tap(s.q('.hb-back'))
 await s.until(()=>s.q('.mic-key'),'回到打字页面')
 assert.equal(s.q('textarea').value,'保留打字的部分。')
 assert.ok(!s.q('.speech.expanded'))
 assert.doesNotMatch(s.body(),/未确认的文字|已取消的片段|迟到的文字/)
})

test('语音共读只交接选中的一句，上一人的转写和未选文字不会留在下一人屏幕上',async t=>{
 const s=await publicScreen(t,'scroll/cards')
 await s.tap(s.q('.j-0'))
 await s.tap('语音')
 const first=s.sessions[0]
 first.result('希望周日见面。还有没说的担心。')
 await s.tap('说好了')
 await s.until(()=>s.q(review),'第一位校对')
 assert.equal(s.q('textarea').value,'')
 await s.tap('放入输入框')
 await s.tap('选择分享片段')
 assert.equal(s.all('.part').length,2)
 await s.tap(s.q('.part'))
 await s.tap('确认分享，交给云舟')
 assert.equal(s.all('textarea').length,0)
 assert.doesNotMatch(s.body(),/希望周日见面|没说的担心/)
 await s.tap('我是云舟，接过来')
 await s.tap(s.q('.j-1'))
 assert.equal(s.q('textarea').value,'')
 assert.doesNotMatch(s.body(),/希望周日见面|没说的担心/)
 await s.tap('语音')
 const second=s.sessions[1]
 second.result('周日我也有空。')
 await s.tap('说好了')
 await s.until(()=>s.q(review),'第二位校对')
 assert.equal(s.q(review).value,'周日我也有空。')
 await s.tap('放入输入框')
 await s.tap('选择分享片段');await s.tap(s.q('.part'))
 await s.tap('确认分享并揭晓')
 assert.match(s.q('.exchange').textContent,/希望周日见面.*周日我也有空/)
 assert.doesNotMatch(s.body()+JSON.stringify(s.w.localStorage),/没说的担心/)
})

test('设备没有语音引擎时，直接聚焦原输入框，仍能用键盘输入',async t=>{
 const s=await publicScreen(t,'solo',null)
 await s.set('我想说')
 await s.tap('语音')
 assert.match(s.q('.speech.expanded').textContent,/键盘|输入法/)
 assert.equal(s.w.document.activeElement,s.q('textarea'))
 await s.set('我想说一件小事。')
 await s.tap(s.q(cancel))
 assert.equal(s.q('textarea').value,'我想说一件小事。')
})

test('私有园子没有主机转写时，仅使用已安装的本机语言包，绝不自动改用浏览器联网识别',async t=>{
 const {a}=await runServer(t)
 for(const available of [false,true]){
  const sessions=[]
  const s=await screen(t,a,'solo',{configure(w){
   w.isSecureContext=true
   const fetch=w.fetch
   w.fetch=async(url,init)=>{
    const res=await fetch(url,init)
    if(!url.startsWith('/api/state')||res.status!==200)return res
    const state=await res.json()
    state.service.voice=false
    return Response.json(state)
   }
   w.SpeechRecognition=class{
    static async available({langs,processLocally}){
     return available&&langs[0]==='zh-CN'&&processLocally?'available':'unavailable'
    }
    start(){sessions.push(this);this.onstart?.()}
    abort(){this.onend?.()}
   }
   w.SpeechRecognition.prototype.processLocally=false
  }})
  if(available)await s.until(()=>s.body().includes('本机听写'),'本机语言包')
  await s.tap('语音')
  assert.equal(sessions.length,available?1:0)
  if(available){
   assert.equal(sessions[0].processLocally,true)
   sessions[0].onend()
   await s.until(()=>sessions.length===2,'本机继续听写')
   assert.equal(sessions[1].processLocally,true)
   assert.equal(sessions[1].continuous,true)
  }
  else assert.match(s.q('.speech.expanded').textContent,/键盘|输入法/)
  await s.tap(s.q(cancel))
 }
})

async function withPack(t,install){
 const sessions=[],calls=[]
 let installed=false
 const s=await screen(t,{base:'https://example.invalid'},'solo',{configure(w){
  w.document.documentElement.dataset.edition='visit'
  w.isSecureContext=true
  w.fetch=async()=>{calls.push('unexpected upload');throw Error('no upload')}
  w.SpeechRecognition=class{
   static async available(opts){
    calls.push('check '+opts.langs[0]+' '+opts.processLocally)
    return installed?'available':'downloadable'
   }
   static async install(opts){
    calls.push('install '+opts.langs[0]+' '+opts.processLocally)
    installed=await install()
    return installed
   }
   start(){sessions.push(this);this.onstart()}
   stop(){this.onend()}
   abort(){this.onend()}
  }
  w.SpeechRecognition.prototype.processLocally=false
 }})
 await s.set('原来的话。')
 await s.tap('语音')
 assert.equal(sessions.length,1)
 assert.deepEqual(calls,['check zh-CN true'])
 sessions[0].onerror({error:'network'})
 await s.until(()=>s.btn('下载中文听写包'),'按需下载')
 return {...s,sessions,calls}
}

test('浏览器断线后可主动安装中文包，复核可用后再点按，首段与续段均限定本机',async t=>{
 const s=await withPack(t,()=>true)
 await s.tap('下载中文听写包')
 assert.deepEqual(s.calls,['check zh-CN true','install zh-CN true','check zh-CN true'])
 assert.equal(s.sessions.length,1)
 await s.tap('用本机听写')
 assert.equal(s.sessions[1].processLocally,true)
 s.sessions[1].onresult({results:[segment('接着说。')]})
 s.sessions[1].onend()
 await s.until(()=>s.sessions.length===3,'本机接续')
 assert.equal(s.sessions[2].processLocally,true)
 await s.tap('说好了')
 assert.equal(s.q(review).value,'接着说。')
 assert.equal(s.q('textarea').value,'原来的话。')
 await s.tap('追加到末尾')
 assert.equal(s.q('textarea').value,'原来的话。接着说。')
})

test('中文包下载未完成时能继续使用键盘，取消后迟到的安装结果不能开启收音',async t=>{
 let finish
 const s=await withPack(t,()=>new Promise(resolve=>{finish=resolve}))
 await s.tap('下载中文听写包')
 await s.tap('键盘听写')
 assert.equal(s.w.document.activeElement,s.q('textarea'))
 await s.tap(s.q(cancel))
 finish(true)
 await wait()
 assert.equal(s.sessions.length,1)
 assert.ok(!s.q('.speech.expanded'))
 assert.equal(s.q('textarea').value,'原来的话。')
 await s.tap('语音')
 assert.equal(s.sessions[1].processLocally,true)
})

test('安装被拒绝后仍能用键盘续写，页面不会自己重新打开联网听写',async t=>{
 const s=await withPack(t,()=>false)
 await s.tap('下载中文听写包')
 assert.match(s.body(),/下载未完成/)
 assert.ok(!s.btn('用本机听写'))
 await s.tap('键盘听写')
 assert.equal(s.w.document.activeElement,s.q('textarea'))
 assert.equal(s.sessions.length,1)
 assert.equal(s.q('textarea').value,'原来的话。')
})
