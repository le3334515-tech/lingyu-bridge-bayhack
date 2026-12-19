import {clamp,ease,group,line,mix,n,oval,p,path,repeat,at} from './ink.ts'
const {sin,cos,PI,min,max,exp}=Math

export const listenTime=3.48
export const tideCue=1.36

export function listeningView(t:number,aspect:number){
 const u=ease(t/2.47)-.23*ease((t-2.6)/1.05)
 const width=min((661-85*u)*aspect,724-110*u)
 const height=width/aspect
 const x=mix(311,344,u)
 const top=max(0,min(941-height,mix(431,447,u)-height/2))
 return [max(0,x-width/2),top,width,height].map(n).join(' ')
}

// A travelling packet raises the water locally. Each row bends a little later
// as it meets the shallows. A weaker return wave runs back towards the bridge.
function surface(x:number,y:number,t:number){
 const depth=(y-566)/63
 const d=(x-354+19*depth*depth)/165
 const phase=t-1.73+d
 const packet=(u:number)=>exp(-2.35*u*u)*cos(8.35*u)
 return (packet(phase)+.32*packet(t-1.91-d))*exp(-depth*depth)*ease(t/.7)
}
function swell(t:number){
 return '<g data-tide-wave="">'+repeat(11,i=>{
  const y=506+i*11.2,span=i%3===0?314:249
  const start=310+14*sin(i*16)
  const row=(x:number)=>y+1.4*sin(x*.054+t*1.86+i)-10.7*surface(x,y,t)
  const points=Array.from({length:30},(_,j)=>{
   const x=start+span*j/29
   return [x,row(x)] as const
  })
  const crest=points.map(([x,v],j)=>(j?'L':'M')+p(x,v)).join('')
  const back=points.reverse().map(([x,v],j)=>{
   const w=sin(PI*j/29)
   return 'L'+p(x,v+w*(1+5*max(0,surface(x,y,t))))
  }).join('')
  const glint=repeat(3,k=>{
   const x=338+87*k+18*sin(2*i+k)+4*sin(t*2+i)
   const a=max(0,surface(x,y,t))
   const l=10+39*a
   return line('M'+p(x,row(x))+'Q'+p(x+l/2,row(x+l/2)-.65)+' '+p(x+l,row(x+l)),
    '#fff9d7',1+1.3*a,.18+.77*a,'stroke-linecap="round"')
  })
  return path(crest+back+'Z',i%3===0?'#8c4327':'#ffde90','opacity=".42"')+glint
 })+'</g>'
}
export function tide(t:number){
 const foam=repeat(3,i=>{
  const u=clamp((t-1.54-.28*i)/1.03)
  if(!u||u===1)return ''
  const rx=18+112*(1-(1-u)**2),ry=rx*.217
  const arc='M'+p(352,565+ry)+'C'+p(352+rx*1.27,565+ry)+' '+p(352+rx*1.32,565-ry)+' '+p(352,565-ry)
  return group('',line(arc,'#965c3e',1.6,.51,'transform="translate(0 2)"')+line(arc,'#fff1be',1.7),.78*sin(PI*u))
 })
 const drift=repeat(5,i=>{
  const x=369+i*38-7*t+3*cos(i+3*t),y=548+sin(i*4.8)*41+i*6
  const h=surface(x,y,t)
  return group(at(x,y-9*h,1,12*sin(2.6*t+i)-18*h),
   oval(-1,4,11,1.4,'#873e2a',.4)+
   path('M-8 0Q-7 -5 -1 -4Q1 -7 5 -4Q9 -1 10 0Q4 4 -8 0',i%2?'#cf583b':'#fda78a')+
   line('M-7 -1Q-1 -4 3 -3','#ffe0bd',1.5))
 })
 return '<g clip-path="url(#sl-water)">'+swell(t)+foam+drift+'</g>'
}
