// 桃花夜渡 · 1672 × 941. Anatomy is posed from joint positions, all coordinates in scroll space.
// Only numeric animation data is interpolated here. User text is rendered separately by React.
const {sin,cos,PI,exp,min,max}=Math
const clamp=(x:number)=>min(1,max(0,x))
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const n=(x:number)=>Math.round(x*10)/10
const p=(x:number,y:number)=>n(x)+' '+n(y)
const path=(d:string,fill:string,attr='')=>'<path d="'+d+'" fill="'+fill+'" '+attr+'/>'
const line=(d:string,color:string,w=1,opacity=1,attr='')=>path(d,'none','stroke="'+color+'" stroke-width="'+w+'" opacity="'+n3(opacity)+'" '+attr)
const n3=(x:number)=>Math.round(x*1000)/1000
const group=(transform:string,body:string,alpha=1)=>'<g transform="'+transform+'" opacity="'+n3(alpha)+'">'+body+'</g>'
const at=(x:number,y:number,scale=1,angle=0)=>'translate('+p(x,y)+') rotate('+n(angle)+') scale('+n3(scale)+')'
const oval=(x:number,y:number,rx:number,ry:number,c:string,a=1,attr='')=>'<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(rx)+'" ry="'+n(ry)+'" fill="'+c+'" opacity="'+n3(a)+'" '+attr+'/>'
const repeat=(count:number,f:(i:number)=>string)=>Array.from({length:count},(_,i)=>f(i)).join('')
const hair='#201b1d',skin='#fff1d6',gold='#d2a05c'
function gradient(id:string,stops:string[],vertical=false){
 return '<linearGradient id="'+id+'" '+(vertical?'x2="0%" y2="100%"':'')+'>'+stops.map((c,i)=>'<stop offset="'+(i/(stops.length-1))+'" stop-color="'+c+'"/>').join('')+'</linearGradient>'
}
// Water is clipped to the painted shoreline. A wave may pass behind a bank,
 // but a thrown stone and the droplets can still rise above it.
const riverShape='M0 415L219 409L357 402L423 411L504 404L608 389H1116L1173 414Q1122 422 1110 452L1296 459L1672 448V941H0V655Q58 648 106 630L240 619L350 602L350 586L307 548L250 520L173 521L105 511L0 486Z'
export const definitions='<defs><clipPath id="sl-water"><path d="'+riverShape+'"/></clipPath>'+
 gradient('sl-red',['#852526','#b83226','#d8482e','#ad261b','#db5433'])+
 gradient('sl-ivory',['#dcb98c','#ffedcb','#fff4df','#eed7b4','#fff5d9'])+
 gradient('sl-moon',['#ffeacc','#f8dfb6','#f8e4c9','#fff5dd','#fff0da'])+
 gradient('sl-sleeve',['#fff5d9','#fff8e8','#edd5b3','#fff3d7'],true)+
 gradient('sl-light',['#8b221d','#df4e21','#f89e44','#fbd278','#ce3c19','#852826'])+
 '<radialGradient id="sl-glow"><stop stop-color="#fffcd5"/><stop offset=".34" stop-color="#ffcc58" stop-opacity=".74"/><stop offset="1" stop-color="#ff9c29" stop-opacity="0"/></radialGradient></defs>'
type XY=[number,number]
function dress(female:boolean,hip:number,knee:number,left:number,right:number,squat:number,wind:number){
 const q=squat
 const front=right+20+q*68,back=left-26-(female?91:34)-wind*1.5
 const kneeY=knee
 let result=''
 for(const foot of [left,right]){
  result+=group(at(foot,-4),path('M-13 -11L10 -12Q17 -6 32 -9Q38 1 14 2H-15Z','#332222')+line('M-9 2H15Q29 3 33 -3',gold,1.4))
 }
 const edge='M-24 '+hip+' Q-51 '+(hip*.52)+' '+p(back*.52,-52)+' Q'+p(back*.84,-4)+' '+p(back-24,-9)+' Q'+p(back,-1)+' '+p(back*.38,-3)+' Q-2 16 '+p(front*.73,-4)+' Q'+p(front-23,2)+' '+p(front+7,-6)+' Q'+p(front-11,-37)+' '+p(front-4,kneeY)+' Q'+p(28+q*78,kneeY-34*q)+' 28 '+hip+'Z'
 result+=path(edge,female?'url(#sl-red)':'url(#sl-ivory)','stroke="#6d4028" stroke-width=".65"')
 result+=repeat(9,i=>{
  const t=i/9,dx=mix(back*.78,front-5,t),x=mix(-24,27,t)
  const m=dx<0?dx*.32:dx*.72+q*25
  return path('M'+p(x,hip+2)+' Q'+p(m,hip*.37)+' '+p(dx,-5)+' Q'+p(m+18,-58)+' '+p(x+3,hip+2),i%2?(female?'#6a121e':'#ad8658'):'#ffe3bb','opacity="'+(i%2?.26:.28)+'"')
 })
 result+=path('M-21 '+hip+'Q'+p(-41+15*q,hip*.36)+' '+p(back-4,-6)+' Q'+p(back*.82,0)+' '+p(back*.43,-12)+' Q'+p(-22,hip*.35)+' 0 '+hip+'Z','url(#sl-moon)','opacity=".78"')
 result+=line('M'+p(back+7,-9)+' Q'+p(back*.54,-5)+' '+p(back*.5,-12)+' Q-26 '+(hip*.41)+' -3 '+hip,'#a67241',1,.65)
 if(!female)result+=path('M12 '+hip+'Q7 -110 22 -2Q50 -2 '+p(front,-7)+' Q'+p(42+wind,-57)+' 25 '+hip+'Z','#fff5de','opacity=".47"')
 if(q>0)result+=group('',path('M-21 -67Q57 -154 116 -90Q114 -61 64 -22Q16 -11 -19 -37Z','url(#sl-red)')+
  line('M-26 -44Q49 -45 111 -96M-17 -28Q47 -27 110 -81','#f2a270',1,.6)+path('M-58 -14Q28 -26 61 -43Q35 -5 -58 -14Z','#8c2019'),q)
 return result
}
function head(girl:boolean,angle:number,breeze:number,bow:number){
 // Low hairline, blank ivory face with a gentle profile and a single edge of light.
 const fall=218-bow*65
 const flow=-132+18*breeze+bow*32
 let back=path('M-19 -21 C-39 16 -26 77 '+p(flow,fall+12)+' Q'+p(-11,fall*.73)+' -4 20L7 -16Z',hair)
 back+=repeat(7,i=>line('M-19 -10C'+p(-24-i*4,29)+' '+p(-36+i*3,fall*.79)+' '+p(flow+i*9-20,fall+10*sin(i)+breeze*8),i%3?'#241a17':'#8c5e37',i%3?.95:.72,.81))
 let fore=path('M-14 -18Q10 -35 21 -12Q23 -4 21 2L24 8L21 10Q19 24 15 25Q9 26 -6 16Q-24 3 -14 -18Z',skin,'data-scene-face="'+(girl?'near':'far')+'"')
 fore+=path('M-20 21Q-29 5 -27 -14C-24 -39 11 -40 20 -21Q25 -14 22 -7Q8 -13 1 -20Q-3 -7 -12 -1L-15 21Z',hair)
 fore+=path('M-19 -10Q-9 -4 -10 25Q-7 52 -19 93Q-12 39 -19 30Z',hair)
 fore+=line('M-6 -20Q-7 -12 9 -6M10 -16Q23 -7 24 2M-18 -6Q-7 19 -11 51Q-13 70 -11 78','#3f2920',.85,.8)
 fore+=line('M-6 -25Q-17 -23 -23 -10M-7 -28Q6 -30 17 -20','#6b4b39',1,.8)
 if(girl){
  fore+=oval(-24,-25,14,15,hair)+oval(-19,-33,12,10,hair)
  fore+=line('M-28 -34Q-14 -31 -19 -21M-36 -24Q-31 -37 -19 -35M-34 -15L-14 -27','#b78342',1.15)
  for(const [x,y] of [[-35,-17],[-29,-13],[-24,-18]]){
   fore+=oval(x,y,4,4,'#a3291b')+oval(x-.5,y-1.5,1.45,1.45,'#ffad58')
  }
  fore+=line('M-30 -12Q-28 2 -32 14M-33 -14Q-34 -1 -40 6',gold,1.4)+oval(-32,15,2.3,3,'#d94224')+oval(-40,7,2.3,3,'#d94224')
  fore+=line('M-15 5L-15 18',gold,1)+oval(-15,21,1.8,3,'#efc581')
 }else{
  fore+=oval(-9,-38,13,12,hair)+path('M-21 -31Q-15 -35 4 -33L3 -27Q-10 -31 -21 -27Z','#996b37')
  fore+=line('M-20 -31Q-12 -33 4 -32',gold,2)
 }
 return {back:group('rotate('+angle+')',back),fore:group('rotate('+angle+')',fore)}
}
function hand(x:number,y:number,angle:number,closed:number,up=false){
 const curl=closed*9
 const shape=path('M-13 -6C-1 -6 3 -10 11 -7Q21 -5 26 -1Q29 1 24 2L17 0L'+p(26-curl,4+curl*.52)+'Q'+p(27-curl,7+curl*.4)+' '+p(22-curl,6+curl*.42)+'L8 4Q4 7 -2 5L-13 5Z',skin,'stroke="#a87a53" stroke-width=".68"')
   +line('M13 1L'+p(23-curl,3+curl*.5)+'M8 -5Q13 -5 16 0','#c99469',.85)
 return group(at(x,y,1,angle)+(up?' scale(1 -1)':''),shape)
}
function arm(s:XY,e:XY,h:XY,girl:boolean,near:boolean,angle:number,curl:number,bend:number,lift:boolean){
 const [x,y]=s,[u,v]=e,[a,b]=h
 const fall=min(-6,max(b+29,v+40)+39-bend*29)
 const top='M'+p(x-11,y-11)+'Q'+p(u-5,v-25)+' '+p(a-12,b-10)
 const back='C'+p(u-44,fall-17)+' '+p(x-25,y+48)+' '+p(x-15,y+9)+'Q'+p(x-15,y-6)+' '+p(x-11,y-11)+'Z'
 const sleeve=top+' Q'+p(a-3,b+20)+' '+p(a-3,fall-3)+' C'+p(a-43,fall-13)+' '+p(u-7,fall+20)+' '+p(u-28,fall-8)+' '+back
 let cloth=path(sleeve,near?'url(#sl-sleeve)':'#dfc79d','fill-opacity="'+(girl?.9:.97)+'" stroke="#986942" stroke-width=".66" stroke-opacity=".72"')
 cloth+=path('M'+p(x,y+3)+' Q'+p(u+3,v-13)+' '+p(a-13,b-8)+' Q'+p(a-14,b+28)+' '+p(a-26,fall-3)+' Q'+p(a-21,b+8)+' '+p(x,y+3)+'Z','#fffbeb','opacity=".56"')
 cloth+=line('M'+p(a-16,b-9)+' Q'+p(a-8,b+35)+' '+p(a-14,fall-2),girl?'#b15732':'#684d36',1.4,.76)
 cloth+=line('M'+p(a-21,b-8)+' Q'+p(a-11,b+35)+' '+p(a-19,fall-2),gold,1,.9)
 cloth+=repeat(3,i=>line('M'+p(a-18-i*5,b+2)+'Q'+p(a-29-10*i,b+28)+' '+p(u-27+13*i,fall-13),'#ac7c55',.9,.46))
 cloth+=line('M'+p(x-9,y+2)+'Q'+p(u-34,v+19)+' '+p(u-21,fall-18),'#fff9dc',2,.68)
 if(girl&&near)cloth+=repeat(4,i=>{
  const cx=a-25-i%2*7,cy=mix(b+8,fall-14,.15+i*.22)
  return repeat(5,k=>oval(cx+cos(k*PI*.4)*2,cy+sin(k*PI*.4)*2,1.6,1.5,i%2?'#ce9369':'#fff5dc',.64))
 })
 return hand(a,b,angle,curl,lift)+cloth
}
type Pose={t:number;x:number;y:number;scale:number;girl:boolean;pace:number;bend:number;reach:number;wind:number;bow:number;mode:'walk'|'stone'|'listen'|'root'|'light';release:number;alpha?:number}
function person({x,y,t,scale,girl,pace,bend:q,reach,wind,bow,mode,release,alpha=1}:Pose){
 const lighting=mode==='light',letter=mode==='root',stone=mode==='stone'
 const hip=-203+128*q,knee=-92+8*q
 const angle=2+19*q+bow*5
 const sh:XY=[7+36*q+bow*4,hip-94+q*4]
 const face:XY=[sh[0]+7+bow*5,sh[1]-45+6*q]
 const dy=abs(pace)*5
 const left=-24+pace*27,right=17-pace*23
 const neck=path('M'+p(face[0]-10,face[1]+5)+'L'+p(sh[0]-12,sh[1]+9)+'L'+p(sh[0]+16,sh[1]+5)+'L'+p(face[0]+4,face[1]+10)+'Z',skin)
 const headPose=head(girl,angle+bow*11,wind,q)
 const body=group(at(...sh,1,angle),
   path('M-10 -10Q-33 -4 -31 22L-27 93Q-4 105 27 93L33 21Q24 -5 10 -9L5 18Z',girl?'#eed5af':'url(#sl-moon)','stroke="#966340" stroke-opacity=".68" stroke-width=".6"')+
   path('M13 -8L-17 57L-25 96H19L30 22L19 -6L7 12Z',girl?'#bd3926':'#f5e4c4')+
   path('M-11 -12L18 26L28 9L30 19L18 40L-20 -6Z','#fff2d6')+
   line('M-15 -8L18 35L29 14M17 -6L10 9',girl?'#a53323':'#715846',1.6)+
   path('M-29 71L26 68L28 84L-28 89Z',girl?'#9a261b':'#795039')+
   line('M-27 72L26 69M-28 84L28 80',gold,1.5)+oval(17,77,4,5,'#ce9250'))
 const lower=dress(girl,hip,knee,left,right,q,wind)
 const trail=girl?repeat(2,i=>{
  const r=wind*(7+3*i),h=hip-23+7*i
  const shape='M-5 '+h+' C-63 '+(h-10)+' -93 '+(h-69+r)+' -150 '+(h-36+r)+'S-218 '+(h-21-r)+' -267 '+(h+2+r)+' Q-223 '+(h-14-r)+' -201 '+(h-15+r)+' C-140 '+(h+17+r)+' -126 '+(h-82+r)+' -54 '+(h-29+r)+' Q-22 '+(h-7)+' -5 '+(h+8)+'Z'
  return group('rotate('+(-15*i)+' -5 '+h+')',path(shape,i?'#c73422':'#af3023'),i?.71:.9)
 }):''
 const far:XY=[sh[0]+12,sh[1]+6]
 const near:XY=[sh[0]-12,sh[1]+4]
 const wrist:XY=[68+q*18+pace*17,sh[1]+76+pace*10]
 const target:XY=stone?stoneWrist(t):lighting?(girl?[174,-242]:[174,-344]):letter?[120,-137]:[79,sh[1]+60]
 const farWrist:XY=letter?[88,-133]:[50+12*q-pace*16,sh[1]+65-6*q]
 const actual:XY=[mix(wrist[0],target[0],reach),mix(wrist[1],target[1],reach)]
 const elbow:XY=[near[0]+(actual[0]-near[0])*.51,near[1]+(actual[1]-near[1])*.6+28]
 const farElbow:XY=[far[0]+14,far[1]+74]
 let items=''
 if(letter){
  const h=47*release
  items=group(at(100,-132,1,10),path('M-19 2L22 1L23 -'+h+'L-17 -'+(h+3)+'Z','#f5dcac','stroke="#aa8454" stroke-width="1.25"')+line('M-15 -4L-14 -'+max(4,h-3),gold,1))
 }
 const scene=trail+lower+group(at(...face),headPose.back)+
  arm(far,farElbow,farWrist,girl,false,0,1,q,false)+neck+body+items+
  arm(near,elbow,actual,girl,true,stone?stoneAngle(t):lighting?(girl?-7:33):letter?-63:-15,stone?1-release:letter?.35:.6,q,lighting&&girl||letter)+
  group(at(...face),headPose.fore)
 return group('translate('+p(x,y+dy)+') scale('+p(girl?scale:-scale,scale)+')',scene,alpha)
}
const abs=Math.abs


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
function lamp(t:number){
 const a=ease((t-.61)/.62),settle=max(0,t-.32)
 const swing=sin(settle*11)*6*exp(-4*settle)
 let body=line('M0 -5V15',hair,1.4)+path('M-12 13H12V18H-12Z','#5a311c')
 body+=oval(0,29,18,16,'url(#sl-light)',1,'stroke="#9f3021" stroke-width="1"')
 for(let i=-2;i<=2;i++)body+=line('M'+p(i*5,15)+'Q'+p(i*10,28)+' '+p(i*5,42),'#7e311d',.9,.57)
 body+=path('M-11 41H11V44H-11Z','#75351d')+line('M0 44V49L-1 61M1 49L2 62','#ba3022',1.4)
 body+=oval(0,28,38,36,'url(#sl-glow)',a*.9)+oval(0,29,6,11,'#fffddd',a*.89)
 const light=group(at(836,69+(1-ease(t/.35))*8,1,swing),body,ease((t-.05)/.32))
 const k=ease((t-.72)/.73)
 const stream=repeat(32,i=>{
  const y=403+i*7,x=836+sin(i*12+t*2)*10,dx=(1+sin(i*8+t*3))*(14+i*.4)+7
  return line('M'+p(x-dx,y)+'q'+p(dx,3*sin(t+i))+' '+p(dx*2,-.8),'#ffe584',1.5+i%3,k*clamp((k*35-i)/4)*(.36+.55*abs(sin(i+t*2))))
 })
 return light+oval(836,99,131,73,'url(#sl-glow)',a*.27)+stream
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
export const times=[1.3,1.4,1.15,1.5]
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
function stoneWrist(t:number):XY{
 const lift=ease((t+.73)/.62),coil=ease(t/.105),fly=ease((t-.085)/.184),rest=ease((t-.29)/.53)
 return [129+12*lift-24*coil+58*fly-8*rest,-8-95*lift-9*coil-21*fly+32*rest]
}
const stoneAngle=(t:number)=>27-17*ease((t+.73)/.62)-20*ease((t-.06)/.2)+26*ease((t-.28)/.57)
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
 const lift=66+abs(point.x-start.x)*.075
 return {x:mix(start.x,point.x,u),y:mix(start.y,point.y,u)-4*u*(1-u)*lift}
}
export function motion(act:number,t:number,clock=t,point:Point={x:495,y:564},transition=false){
 const intro=act===0
 const coming=act===3?ease((t+.03)/.42):0
 const f=intro?clamp((t+approachTime)/2.05):1
 const bend=intro?ease((t+1.95)/1.08):act===3?0:1
 const arrive=f<.83?f/ .915:1-((1-f)**2/.3111)
 const beat=sin(PI*5*f)*sin(PI*min(1,f*1.12))
 const wind=sin(clock*2.7)*.6+.34*sin(clock*4)
 const falling=t<0?1-ease((t+1)/.27):ease((t-.08)/.18)
 const reach=act===3?.73+.27*coming:intro?ease((t+1.64)/.86):act===2?.83+.17*ease(t/.58):.8
 const bow=intro?ease((t+1.6)/.95)*.96-ease((t+.61)/.48)*.48+ease(t/.28)*.25:act===2?ease((t-.28)/.64):act===1?.54-.33*ease(t/.37):.31
 const heroine:Pose={t,x:act===3?747:-83+238*arrive,y:act===3?230:540,scale:act===3?.46:1,girl:true,pace:beat,bend,reach,wind,bow,
  mode:['stone','listen','root','light'][act] as Pose['mode'],release:act===2?ease((t-.27)/.49):falling}
 const hero:Pose={...heroine,girl:false,x:act===3?930:1748-268*arrive,y:act===3?230:375,scale:act===3?.48:.77,bend:0,bow:act===1?.63*ease(t/.28):.3,pace:-beat,wind:-wind*.64,
  mode:act===3?'light':'walk',reach:act===3?.74+.26*coming:.48,alpha:act===2?.71:act===0?.96:1}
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
  surface+=ripple(586,566,300,t,'#ffdc96')+ripple(995,514,274,t-.12,'#f5b6a4')
  surface+=oval(792,538,84,25,'url(#sl-glow)',.42*ease((t-.52)/.35))
 }else if(act===2){
  surface+=ripple(586,566,300,1,'#ffda94',1-ease(t/.43))+under(t)
 }
 const shadow=act!==3?oval(heroine.x,543,123,11,'#6b291f',.2)+oval(hero.x,377,64,6,'#542d14',.3):''
 const rail=act===3?line('M708 194Q836 177 963 192','#37251b',5)+line('M708 213Q836 198 963 212','#68422a',4)+line('M709 179V238M809 174V225M912 175V226','#42271b',5):''
 const appear=transition?1-ease((t-impact(point)-.18)/.5):1
 return surface+group('',shadow+person(heroine)+person(hero),appear)+rail+(act===3?lamp(t):'')+petals(clock,act===3?6:14)
}


// The final light belongs to the two readers. No figures return after the hand-off.
export function finale(t:number){
 const atBridge='translate(836 183) scale(1.42) translate(-836 -70)'
 const a=ease((t-.45)/.7)
 const rings=ripple(596,553,300,t,'#ffda94',1-.68*a)+ripple(997,530,288,t-.12,'#f5b6a4',1-.68*a)
 const k=ease((t-.93)/1.05)
 const light=lamp(t-.12).split('</g>')[0]+'</g>'
 return rings+group(atBridge,light)+oval(836,226,134,148,'url(#sl-glow)',a*.57)+
  repeat(37,i=>{
   const x=836+11*sin(i*15+t*3),dx=6+(i%5+1)*5+sin(i*t)*6
   return line('M'+p(x-dx,406+i*7.5)+'q'+p(dx,1.8*sin(t+i))+' '+p(dx*2,1),'#ffe586',1+i%3,k*clamp((k*41-i)/4)*(.56+.38*abs(sin(i+t*2))))
  })+petals(t,11)
}
