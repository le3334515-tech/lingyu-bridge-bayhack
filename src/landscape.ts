// Keep the same document and room when a phone turns. In a portrait-locked
// webview only the display axes change. Media queries still see the real screen.
const edges:Record<string,string>={top:'right',right:'bottom',bottom:'left',left:'top'}
export function turnMedia(query:string){
 return query.replace(/(min|max)-aspect-ratio:\s*(\d+)\s*\/\s*(\d+)/g,(_,bound,w,h)=>
  (bound==='min'?'max':'min')+'-aspect-ratio: '+h+'/'+w)
  .replace(/\b(width|height|portrait|landscape)\b/g,word=>({
   width:'height',height:'width',portrait:'landscape',landscape:'portrait'
  }[word]!))
}
export function turnUnits(value:string,dynamic=true){
 // The offline edition embeds its paintings directly in CSS data URLs.
 return value.replace(/url\([^)]*\)|(\d)([sld]?v)(w|h)\b|safe-area-inset-(top|right|bottom|left)/g,
  (part,digit,unit,axis,edge)=>{
   if(edge)return 'safe-area-inset-'+edges[edge]
   if(!axis)return part
   return digit+(unit==='v'&&axis==='w'&&dynamic?'dv':unit)+(axis==='w'?'h':'w')
  })
}

// Save just the changed declarations. This also works for the single-file
// offline build, without a duplicate stylesheet or a second document.
function turnStyles(){
 const restore:(()=>void)[]=[]
 const dynamic=CSS.supports('width','1dvh')
 function turn(rules:CSSRuleList){
  for(const rule of rules){
   if(rule instanceof CSSMediaRule){
    const media=rule.media,original=media.mediaText,next=turnMedia(original)
    if(next!==original){
     media.mediaText=next
     restore.push(()=>{media.mediaText=original})
    }
   }
   if('cssRules' in rule)turn((rule as CSSGroupingRule).cssRules)
   if(!(rule instanceof CSSStyleRule)||rule.selectorText.includes('data-landscape'))continue
   const style=rule.style
   // Read the complete block so padding/margin shorthands containing var()
   // survive the swap. Their individual computed longhands can be empty.
   const original=style.cssText
   if(!/\d[sld]?v[hw]\b|safe-area-inset-/.test(original))continue
   style.cssText=turnUnits(original,dynamic)
   restore.push(()=>{style.cssText=original})
  }
 }
 for(const sheet of Array.from(document.styleSheets)){
  if(sheet.href&&new URL(sheet.href).origin!==location.origin)continue
  turn(sheet.cssRules)
 }
 return ()=>restore.forEach(reset=>reset())
}
export const rotated=()=>document.documentElement.dataset.landscape==='rotated'
export function gesturePoint(e:{clientX:number;clientY:number}):[number,number]{
 return rotated()?[e.clientY,-e.clientX]:[e.clientX,e.clientY]
}
export function layoutRect(el:Element){
 const rect=el.getBoundingClientRect()
 return rotated()?{left:rect.top,top:-rect.right,width:rect.height,height:rect.width}:rect
}
export function pageY(){
 return rotated()?document.getElementById('root')!.scrollTop:window.scrollY
}
export function scrollPage(y=0){
 if(rotated())document.getElementById('root')!.scrollTop=y
 else window.scrollTo(0,y)
}
export function installLandscape(){
 const html=document.documentElement
 const vv=window.visualViewport
 let restore:(()=>void)|undefined
 // Some Android webviews shrink the layout viewport as well as the visual
 // viewport. Remember the pre-keyboard dimensions until it reopens or turns.
 let baseline={w:window.innerWidth,h:window.innerHeight}
 const resize=()=>{
  const {innerWidth:w,innerHeight:h}=window
  const touch=navigator.maxTouchPoints>0||window.matchMedia?.('(pointer:coarse)').matches
  const editing=document.activeElement?.matches('textarea,input,[contenteditable=true]')
  const visible=Math.min(h,vv?.height??h)
  const sameWidth=Math.abs(w-baseline.w)<3
  const keyboard=!!(editing||html.classList.contains('typing'))&&(vv?.scale??1)<=1.05&&
   (sameWidth?Math.max(h,baseline.h):h)-visible>95
  if(!sameWidth||!keyboard)baseline={w,h}
  const portrait=touch&&w<baseline.h&&w<=560&&baseline.h<=1100
  const turning=!!portrait!==rotated()
  const y=turning?pageY():0
  if(turning){
   if(portrait){
    restore=turnStyles()
    html.dataset.landscape='rotated'
   }else{
    restore?.()
    restore=undefined
    delete html.dataset.landscape
   }
  }
  const width=portrait&&keyboard?visible:h
  html.classList.toggle('typing',keyboard)
  html.style.setProperty('--vv',(portrait?w:visible)+'px')
  html.style.setProperty('--vo',(!portrait&&vv?vv.offsetTop:0)+'px')
  html.style.setProperty('--turn-width',width+'px')
  html.style.setProperty('--turn-offset',(portrait&&keyboard&&vv?vv.offsetTop:0)+'px')
  if(turning)scrollPage(y)
 }
 resize()
 window.addEventListener('resize',resize)
 vv?.addEventListener('resize',resize)
 vv?.addEventListener('scroll',resize)
 return ()=>{
  window.removeEventListener('resize',resize)
  vv?.removeEventListener('resize',resize)
  vv?.removeEventListener('scroll',resize)
  restore?.()
  delete html.dataset.landscape
 }
}
