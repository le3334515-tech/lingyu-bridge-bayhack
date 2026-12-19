import {at,clamp,ease,gradient,group,line,mix,n,n3,oval,p,path,repeat} from './ink.ts'
const {sin,cos}=Math

// The five petals cup toward the stamens. The two low ones curl away from the water.
const petals=gradient('pd-cup',['#fff8de','#ffd8ba','#ff998b','#c93835'],true)+
 gradient('pd-wing',['#fff6d5','#ffb3a2','#ed6d60','#aa332c'])+
 gradient('pd-fold',['#ff9983','#ffd0af','#fff2ce'],true)+
 '<g id="pd-peach">'+
 path('M0 -4C-10 -9 -16 -27 -6 -27Q-2 -27 0 -24C5 -31 12 -26 10 -18Q9 -10 0 -4','url(#pd-cup)')+
 line('M-8 -24Q-5 -16 0 -7M5 -24Q6 -19 2 -12','#fff2ce',1.3,.76)+
 line('M-2 -8L-5 -16M1 -8L4 -17','#dd5340',.95,.8)+
 repeat(2,i=>group(i?'scale(-1 1) rotate(8)':'rotate(-4)',
  path('M1 -4C-9 -17 -21 -24 -29 -19L-28 -15Q-34 -14 -29 -9C-21 -1 -11 0 1 -4','url(#pd-wing)')+
  path('M-30 -13Q-24 -17 -15 -11Q-25 -15 -30 -10Z','#ffedcd')+
  line('M-21 -9Q-12 -9 -4 -5M-15 -13L-5 -6','#cc4438',1,.73)))+
 oval(0,-6,10,4,'#b93228')+
 repeat(9,i=>{
  const x=10*sin(4.8*i),y=-13+3.4*cos(2.7*i)
  return line('M0 -5Q'+p(x*.67,-7)+' '+p(x,y),'#ffd05e',1.12)+oval(x,y,1.32,1.17,'#fff4a8')
 })+
 repeat(2,i=>group(i?'scale(-1 1) rotate(-6)':'',
  path('M1 -5C-8 -11 -13 -3 -25 -5Q-23 0 -17 1Q-18 6 -12 6C-3 6 2 -1 1 -5','url(#pd-fold)')+
  path('M1 -5Q-5 -8 -12 -4Q-6 -5 -3 0Z','#e9513e')+
  line('M-24 -5Q-18 0 -9 -3M-16 3Q-9 5 -5 2','#fff9d8',1.45,.95)))+
 oval(0,-6,3,1.85,'#ffc04c')+'</g>'

const blooms=[[353,535,.61,1.1,5],[500,522,.72,3.3,7],[406,588,1,0,8],[570,565,.82,5,5]]
const loose=[[316,511,.69],[444,521,.79],[452,552,.64],[371,603,.75],[416,616,.91],[514,587,.66],[564,610,.66]]
// One petal catches on the letter, rolls in the breeze, then follows the current.
export const landingTime=4.4
export function letterPetal(t:number){
 const progress=clamp((t-2.08)/(landingTime-2.08)),age=Math.max(0,t-landingTime)
 const u=mix(progress,ease(progress),.77)
 const x=mix(271,507,ease(u))+30*sin(u*4*Math.PI)*sin(Math.PI*u)+age*9+3*sin(age*2)
 const y=373+182*u*u-29*sin(Math.PI*u)+10*sin(Math.PI*4*u)*sin(Math.PI*u)+1.6*sin(age*3)
 const settle=ease(age/.27)
 const rings=repeat(3,i=>{
  const r=clamp((age-i*.23)/1.98)
  if(r<=0||r>=1)return ''
  const a=1-ease(r),w=7+95*(1-(1-r)**2),h=w*.206
  return oval(507,556,w,h,'none',a*.64,'stroke="#ffda8c" stroke-width="1.4"')+
   line('M'+p(507-w,556)+'a'+p(w,h)+' 0 0 0 '+p(w*1.56,h*.83),'#fff5cf',1.9,a*.88)
 })
 const petal=path('M-12 0Q-10 -8 1 -6Q4 -7 11 -4L9 -2Q15 -2 10 1C5 7 -7 6 -12 0','#dc4634')+
  path('M-12 0Q-10 -8 2 -6L10 -4Q4 -4 0 0Q-7 4 -12 0','#ffb18a')+
  line('M-11 0Q-3 -4 4 -4','#ffecd1',1.3,.91)
 const angle=-37+390*ease(u)+6*sin(age*2.7)
 return '<g data-water-petal="" opacity="'+n3(ease((t-1.52)/.34))+'">'+rings+
  oval(x,y+4,12,2,'#a84a24',settle*.49)+
  line('M'+p(x-16,y+3)+'q7 4 25 2','#fff3bd',1.34,settle*.89)+
  group(at(x,y,1,angle)+' scale(1 '+n3(mix(.64+.36*cos(6*Math.PI*u),.46,settle))+')',petal)+'</g>'
}

export function peachDrift(t:number):string{
 // Keep the waterline horizontal. Only the corolla catches the tilt of a wave.
 const flowers=blooms.map(([x,y,size,phase,speed],i)=>{
  const wave=2.64*t+phase,drift=1.21*t+phase
  const cx=x+speed*t+3.4*sin(drift),cy=y+2.8*sin(drift*.7)+1.65*sin(wave)
  const reflection=oval(-2,3,30,4,'#7f3724',.41)+
   repeat(5,j=>{
    const w=23-j*3+5*sin(wave+j),dx=5*sin(drift*2-j*.8)
    return line('M'+p(dx-w,6+j*3)+'q'+p(w,2*sin(wave+j))+' '+p(w*2,0),j%2?'#ffe2ac':'#b04128',2.6,.56-j*.086)
   })+
   line('M-48 2Q-35 7 -15 6M17 6Q45 5 37 0M-29 -3L-19 -4','#fff1bb',1.65,.81)+
   line('M-37 9Q-9 14 12 12M28 8L45 7','#ffdb99',1.25,.59)
  const tilt=[-8,4,1,7][i]+4*sin(wave-.7)+3*cos(drift)
  const scale=(i%2?-1:1)*(.95+.055*sin(drift))
  const flower=group('rotate('+n(tilt)+') scale('+n3(scale)+' '+n3(.82+.11*cos(phase)+.045*cos(wave))+')','<use href="#pd-peach"/>')
  return group(at(cx,cy,size),reflection+flower)
 }).join('')
 const flecks=loose.map(([x,y,s],i)=>{
  const u=t*1.43+i*3.5
  return group(at(x+(5+i%3)*t+3*sin(u),y+2.6*cos(u)+sin(2.8*t+i),s),
   oval(0,3,12,1.95,'#933b22',.39)+line('M-15 3Q-8 6 6 5','#ffe7ae',1.2,.84)+
   group('rotate('+n(18*sin(u*.52))+')',path('M-12 0Q-6 -8 2 -5Q8 -6 12 -2Q1 5 -12 0Z','url(#pd-wing)')+
    line('M-10 0Q-2 2 6 -1','#fff4c7',1.25)))
 }).join('')
 return '<g data-peach-drift=""><defs>'+petals+'</defs>'+flowers+flecks+'</g>'
}

