import type {Lens} from './portrait'

const endpoint='https://lingyu-bridge-bayhack.pro-100-spac-9128.chatgpt.site/api/portrait'
const view:Record<Lens,string>={'心理学':'feeling','社会学':'role','MBTI':'mbti','荣格八维':'jung'}
export type PortraitResponse={anchor:string;thought:string;question:string}

// Only called by the one-time confirmation button. Do not route private
// reflections via an invitation, even when another user is online.
export async function consultPortrait(lens:Lens,passages:string[],signal:AbortSignal):Promise<PortraitResponse>{
 const ctrl=new AbortController()
 const stop=()=>ctrl.abort()
 if(signal.aborted)stop()
 signal.addEventListener('abort',stop,{once:true})
 const timer=window.setTimeout(stop,32000)
 try{
  const response=await fetch(endpoint,{method:'POST',signal:ctrl.signal,credentials:'omit',redirect:'error',
   headers:{'Content-Type':'text/plain;charset=UTF-8'},
   body:JSON.stringify({lens:view[lens],passages,consent:true})})
  if(response.status===429)throw Error('模型服务繁忙，请稍后重试。')
  if(response.status===503)throw Error('深读服务暂时不可用，仍可使用本机分析。')
  if(response.status===400)throw Error('请检查所选原话，每条最多 1200 字。')
  if(!response.ok){
   const failure=await response.json().catch(()=>null)
   if(failure?.issue==='validation')throw Error('这次没得到有原文依据的回应，可重新分析。')
   throw Error('暂时连不上深读服务，仍可使用本机分析。')
  }
  const data=await response.json()
  if(data?.source!=='remote'||typeof data.anchor!=='string'||data.anchor.length<2||
     !passages.some(t=>t.includes(data.anchor))||typeof data.thought!=='string'||typeof data.question!=='string')
   throw Error('没有找到对应原话，请重新选择。')
  return {anchor:data.anchor,thought:data.thought,question:data.question}
 }catch(error){
  if(ctrl.signal.aborted)throw Error('已取消或等待超时。')
  if(error instanceof Error&&/^[\u4e00-\u9fa5]/.test(error.message))throw error
  throw Error('暂时连不上深读服务，仍可使用本机分析。')
 }finally{
  window.clearTimeout(timer)
  signal.removeEventListener('abort',stop)
 }
}
