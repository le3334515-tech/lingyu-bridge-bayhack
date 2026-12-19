// 桃花夜渡 · 1672 × 941. Anatomy is posed from joint positions, all coordinates in scroll space.
// Only numeric animation data is interpolated here. User text is rendered separately by React.
const {sin,cos,PI,min,max}=Math
import {clamp,ease,mix,n,p,path,line,group,at,oval,repeat,gradient} from './ink.ts'
import {actorInk,listener,person,stoneWrist,stoneAngle,type Pose} from './figures.ts'
import {listenTime,tide} from './tide.ts'
import {lantern,lanternInk,dusk} from './lantern.ts'
const hair='#211c1d',abs=Math.abs
// Water is clipped to the painted shoreline. A wave may pass behind a bank,
 // but a thrown stone and the droplets can still rise above it.
const riverShape='M0 415L219 409L357 402L423 411L504 404L608 389H1116L1173 414Q1122 422 1110 452L1296 459L1672 448V941H0V655Q58 648 106 630L240 619L350 602L350 586L307 548L250 520L173 521L105 511L0 486Z'
export const definitions='<defs><clipPath id="sl-water"><path d="'+riverShape+'"/></clipPath>'+
 actorInk+lanternInk+
 gradient('sl-red',['#852526','#b83226','#d8482e','#ad261b','#db5433'])+
 '<radialGradient id="sl-glow"><stop stop-color="#fffcd5"/><stop offset=".34" stop-color="#ffcc58" stop-opacity=".74"/><stop offset="1" stop-color="#ff9c29" stop-opacity="0"/></radialGradient></defs>'
function ripple(x:number,y:number,radius:number,t:number,color:string,fade=1){
 return '<g clip-path="url(#sl-water)">'+repeat(3,i=>{
  const u=clamp((t-i*.112)/.81)
  if(!u)return ''
  const rx=radius*(1-(1-u)**2)*(1-i*.24),ry=rx*.238
  const a=(1-ease(u)*.42)*fade
  return oval(x,y,rx,ry,'none',a,'stroke="'+color+'" stroke-width="'+(2.5-u)+'"')+
   line('M'+p(x-rx,y+1)+' A'+p(rx,ry)+' 0 0 0 '+p(x+rx*.77,y+.64*ry),'#fff7cc',2.6,a*.84)+
   line('M'+p(x-rx*.96,y-3)+' A'+p(rx*.97,ry*.92)+' 0 0 1 '+p(x+rx*.5,y-.813*ry),'#673729',1.65,a*.7)
 })+'</g>'
}
function under(t:number){
 const k=ease((t-.31)/.65)
 return oval(1136,494,270,117,'url(#sl-glow)',.32*ease(t/.38))+
  group('',[
   'M1186 421C1188 488 1106 456 1077 500S975 498 918 583',
   'M1176 445Q1139 483 1119 506Q1115 544 1025 560Q982 577 974 597',
   'M1128 487Q1138 546 1096 602',
   'M1078 501Q1054 537 1012 541Q989 535 953 565',
   'M1117 509L1101 536L1075 580',
   'M1158 459Q1074 455 1034 499',
   'M1000 524L979 526L932 552'
  ].map((d,i)=>line(d,'#765138',i<2?5-i*1.4:1.8,i===0?.8:.59,'stroke-dasharray="342" stroke-dashoffset="'+n(342*(1-k))+'"')+line(d,'#dfb477',1.05,.68)).join(''),k)+
   repeat(14,i=>line('M'+p(967+(i*67)%154,496+i*7)+'h'+(12+i*7%31),'#f2d093',1.5,k*.68))
}
export function petals(t:number,amount=13){
 return repeat(amount,i=>{
  const age=((t*.118+i*.163)%1+1)%1,left=i%2===0
  const x=(left?180:1430)+(left?1:-1)*(i*91%347+sin(age*5+i)*31+134*age)
  const y=17+age*(492+i*11)
  return group(at(x,y,.48+i%3*.27,age*480+i*17),path('M-9 2Q-6 -9 10 -3Q7 6 -9 2Z',i%3?'#c24429':'#f9a99b'),sin(PI*age)*.9)
 })
}
export const approachTime=4.05
export const times=[1.3,listenTime,1.15,2.15]
export type Point={x:number;y:number}
export function waterPoint(x:number,y:number):Point{
 const left=min(1652,max(20,x))
 const shore=left<106?655-left*.22:632-(left-106)*.12
 // The clear gap beyond the figure's hand remains targetable above the rock.
 const behind=left>268&&y<512+max(0,left-275)*.73
 const edge=left<356&&!behind?shore+7:left>1105?463:left<490?414:402
 return {x:left,y:min(764,max(edge,y))}
}
export function impact(point:Point){return .26+.29+.26*clamp(Math.hypot(point.x-350,point.y-415)/900)}
export function pebble(t:number,point:Point){
 const where=(u:number)=>{
  const [x,y]=stoneWrist(u)
  const a=stoneAngle(u)*PI/180
  return {x:x+155+21*cos(a)-4*sin(a),y:y+540+21*sin(a)+4*cos(a)}
 }
 if(t<-.73)return where(-.73)
 if(t<.26)return where(t)
 const u=clamp((t-.26)/(impact(point)-.26))
 const start=where(.26)
 const lift=max(54+abs(point.x-start.x)*.024,(point.y-start.y+215*(impact(point)-.26))/4)
 return {x:mix(start.x,point.x,u),y:mix(start.y,point.y,u)-4*u*(1-u)*lift}
}
export function motion(act:number,t:number,clock=t,point:Point={x:495,y:564},transition=false){
 if(act===3)return finale(t)
 const intro=act===0
 const f=intro?clamp((t+approachTime)/2.05):1
 const bend=intro?ease((t+1.95)/1.08):1
 const arrive=f<.83?f/ .915:1-((1-f)**2/.3111)
 const beat=sin(PI*4*arrive)
 const wind=sin(clock*2.7)*.6+.34*sin(clock*4)
 const falling=t<0?1-ease((t+1)/.27):ease((t-.17)/.14)
 const reach=intro?ease((t+1.64)/.86):act===2?1:.8
 const bow=intro?ease((t+1.6)/.95)*.96-ease((t+.61)/.48)*.48+ease(t/.28)*.25:act===2?ease((t-.28)/.64):act===1?.54-.33*ease(t/.37):.31
 const lift=ease((t-.24)/.52)
 const heroine:Pose={t,x:-83+238*arrive,y:540,scale:1,girl:true,pace:beat,bend,reach,wind,bow,
  steps:intro?{progress:arrive,distance:238,count:4}:undefined,
  mode:['stone','listen','root'][act] as Pose['mode'],release:act===2?lift:falling,
  hold:act===2?[120+34*Math.sin(Math.PI*lift),-38-99*lift]:undefined}
 const hero:Pose={...heroine,girl:false,x:1748-268*arrive,y:375,scale:.77,bend:0,bow:act===1?.63*ease(t/.28):.28+.27*ease(t/.76)+wind*.085,wind:-wind*.64,
  steps:intro?{progress:arrive,distance:268/.77,count:6}:undefined,pace:-sin(6*PI*arrive),
  mode:'walk',reach:.48,alpha:act===2?.71:act===0?.96:1}
 let surface=''
 if(act===0){
  const hit=impact(point),ball=pebble(t,point),{x,y}=point
  if(t<hit){
   surface+=oval(ball.x,ball.y,6.4,5.2,'#66402e',1,'stroke="#eebe79" stroke-width="1.1"')+oval(ball.x-1,ball.y-2,2.8,1.1,'#e8ba7f')
   if(t<-.67)surface+=oval(ball.x,ball.y+6,7.9,2.1,'#431b0a',.36)
  }
  const v=(t-hit)/.38
  if(v>=0&&v<1){
   surface+=oval(x,y,52*v+12,13,'url(#sl-glow)',1-v)
   for(const [dx,dy] of [[-42,34],[28,27],[-17,15],[48,11],[9,39],[-14,28]]){
    const ty=y-4*dy*v*(1-v)
    surface+=line('M'+p(x+dx*v,ty)+'l'+p(-dx*.07,5.6*(1-v*2)),'#fff5d5',2.3,1-v)
    surface+=oval(x+dx*v,ty,2.8,3.4,'#fff9e2',1-v*v)
   }
  }
  surface+=ripple(x,y,192,(t-hit)*1.25,'#ffda9b')
  const d=sin(clamp((t-hit-.04)/.72)*PI)
  surface+=line('M'+p(x-141,y-66)+'q58 '+(16*d)+' 140 1.5t126 1.5','#f0ce91',2.2,d*.68)
 }else if(act===1){
  surface+=ripple(586,566,300,t,'#ffdc96',.3)+ripple(995,514,274,t-.12,'#f5b6a4')
  return surface+tide(t)+petals(clock,14)+listener(t)+oval(hero.x,377,64,6,'#542d14',.3)+person(hero)
 }else if(act===2){
  surface+=ripple(586,566,300,1,'#ffda94',1-ease(t/.43))+under(t)
  surface+=repeat(6,i=>group(at(302+i*11+(i+1)*14*lift,509+sin(i*12)*14-16*lift,.58+i*.045,50*i+95*lift),
   path('M-9 2Q-6 -9 10 -3Q7 6 -9 2Z',i%2?'#c94c32':'#f9ab96')))
 }
 const shadow=oval(heroine.x,543,123,11,'#6b291f',.2)+oval(hero.x,377,64,6,'#542d14',.3)
 const appear=transition?1-ease((t-impact(point)-.18)/.5):1
 return surface+group('',shadow+person(heroine)+person(hero),appear)+petals(clock,14)
}


// The soles follow the bridge arch. Each palm cradles one side of the
// shade before the cord catches on the rail; only then can the light spread.
export function bridgeStep(t:number,girl:boolean){
 const u=clamp((t-(girl?0:.04))/.73)
 const walk=u-sin(2*PI*u)*.48/(2*PI)
 const travel=girl?168:158
 const distance=97+(1-walk)*travel
 const pace=sin(6*PI*walk)
 const scale=girl?.454:.462
 return {walk,travel,distance,pace,scale,reach:ease((t-.31)/.4)}
}
export function meeting(t:number,carrying=false){
 const hung=ease((t-.87)/.65),release=ease((t-1.28)/.56)
 const pair=[true,false].map(girl=>{
  const {walk,travel,distance,pace,scale,reach}=bridgeStep(t,girl)
  const bow=.08+.37*walk+.33*hung
  const pose:Pose={girl,t,x:836+(girl?-1:1)*distance,y:214+.00012*distance**2,scale,
   steps:{progress:walk,distance:travel/scale,count:6},
   pace,bend:0,bow,reach:reach*(1-.91*release),mode:'light',release,
   hold:[143-22*hung,-177+95*hung],leanIn:9*hung-3*release,wind:(girl?1:-1)*sin(3*t)*.36}
  return person(pose)
 }).join('')
 // Trace the original balustrade on the foreground plane, in front of the hems.
 const crest='M510 213Q854 148 1198 213'
 const rail=line(crest,'#472819',3.6,.9)+line(crest,'#c28c54',.86,.88,'transform="translate(0 -1.6)"')+
  line('M510 237Q854 169 1198 237','#402719',2.2)+
  [610.5,708,805.5,904,1000,1099].map(x=>{
   const y=180.5+(854-x)**2*.000275
   return line('M'+p(x,y-5)+'v34','#4c2a18',6)+line('M'+p(x-1.4,y-5)+'v33','#b58858',1.4)+
    oval(x,y-12,5.5,5.7,'#3b2419')+oval(x-1,y-13,4.3,4,'#764329')+oval(x-2,y-14,2.4,2.3,'#daab6d')
  }).join('')
 return '<g data-bridge-pair="">'+pair+rail+'</g>'+(carrying?'':lantern(t-.47,true,hung))
}
export function finale(t:number,carrying=false){
 const a=ease((t-.54)/1.05)
 const rings=ripple(596,553,300,t,'#ffda94',.85*(1-a))+ripple(997,530,288,t-.12,'#f5b6a4',.85*(1-a))
 return dusk(t)+rings+meeting(t,carrying)+petals(t,8)
}
