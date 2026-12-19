import type {Lens} from './portrait'

const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/portrait'
const view:Record<Lens,string>={'心理学':'feeling','社会学':'role','MBTI':'mbti','荣格八维':'jung'}
export type PortraitResponse={anchor:string;secondAnchor?:string;thought:string;question:string;focus:string}
const timeout='这次分析超时了。已保留选文，可以重试。'
const unavailable='没有连上深读服务。已保留选文，可以重试。'

async function request(lens:Lens,passages:string[],signal:AbortSignal,retry:boolean):Promise<PortraitResponse>{
 // First send a simple cross-origin POST. The explicit retry can use JSON
 // when a browser or network filter rejected the plain-text transport.
 const response=await fetch(endpoint,{method:'POST',signal,credentials:'omit',redirect:'error',
  headers:{'Content-Type':retry?'application/json':'text/plain;charset=UTF-8'},
  body:JSON.stringify({lens:view[lens],passages,consent:true})})
 if(response.status===429)throw Error('模型服务繁忙，请稍后重试。')
 if(response.status===504)throw Error(timeout)
 if(response.status===503)throw Error('深读服务暂时不可用，仍可使用本机分析。')
 if(response.status===400)throw Error('请检查所选原话，至少保留两个字，每条最多 1200 字。')
 if(response.status===403)throw Error('请从灵语桥公开网页打开自卷。')
 const data=await response.json().catch(()=>null)
 if(!response.ok){
  if(data?.issue==='validation')throw Error('这次回答和原文没对上。已保留选文，可以重试。')
  throw Error(unavailable)
 }
 if(data?.source!=='remote'||data.lens!==view[lens]||typeof data.focus!=='string'||!data.focus.trim()||data.focus.length>36||
    typeof data.anchor!=='string'||data.anchor.length<2||
    !passages.some(t=>t.includes(data.anchor))||typeof data.thought!=='string'||!data.thought.trim()||
    typeof data.question!=='string'||!data.question.trim())
  throw Error('未收到可核对的分析。已保留选文，可以重试。')
 const second=data.secondAnchor
 if(second!==undefined&&(typeof second!=='string'||second.length<2||second.length>40||second===data.anchor||
    !passages.some((s,i)=>s.includes(data.anchor)&&passages.some((t,j)=>i!==j&&t.includes(second)))))
  throw Error('第二处引文与所选记录不符，请重试。')
 return {anchor:data.anchor,secondAnchor:second,thought:data.thought,question:data.question,focus:data.focus}
}

// Bound the whole operation, including reading the response body. Some
// embedded browsers leave a fetch pending even after aborting its signal.
export async function consultPortrait(lens:Lens,passages:string[],signal:AbortSignal,retry=false):Promise<PortraitResponse>{
 if(signal.aborted)throw Error('已取消。')
 if(!passages.some(text=>text.trim().length>=2))throw Error('请至少保留两个字。')
 const ctrl=new AbortController()
 let rejectWait!:(error:Error)=>void
 const stop=new Promise<never>((_,reject)=>{rejectWait=reject})
 const finish=(message:string)=>{rejectWait(Error(message));ctrl.abort()}
 const cancel=()=>finish('已取消。')
 signal.addEventListener('abort',cancel,{once:true})
 const timer=window.setTimeout(()=>finish(timeout),10000)
 try{
  return await Promise.race([request(lens,passages,ctrl.signal,retry),stop])
 }catch(error){
  if(error instanceof Error&&/^[\u4e00-\u9fa5]/.test(error.message))throw error
  throw Error(unavailable)
 }finally{
  window.clearTimeout(timer)
  signal.removeEventListener('abort',cancel)
 }
}
