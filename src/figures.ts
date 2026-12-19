import {clamp,ease,mix,n,p,path,line,n3,group,at,oval,repeat,gradient} from './ink.ts'
const {sin,cos,PI,min,max,abs}=Math
const hair='#231c1c',skin='#fff0d5',gold='#dfaf67'
type XY=[number,number]
type Steps={progress:number;distance:number;count:number}
export type Pose={t:number;x:number;y:number;scale:number;girl:boolean;pace:number;bend:number;reach:number;wind:number;bow:number;mode:'walk'|'stone'|'listen'|'root'|'light'|'sit';release:number;alpha?:number;hold?:XY;leanIn?:number;steps?:Steps}
export function stoneWrist(t:number):XY{
 const lift=ease((t+.73)/.62),coil=ease(t/.135),fly=ease((t-.124)/.208),rest=ease((t-.346)/.57)
 return [129+12*lift-24*coil+58*fly-19*rest,-8-95*lift-9*coil-28*fly+38*rest]
}
export const stoneAngle=(t:number)=>27-17*ease((t+.73)/.62)-20*ease((t-.06)/.2)+26*ease((t-.28)/.57)

// The two costumes share a palette and a cuff construction but not the same silhouette.
const ink='#30282a',slate='#3e4444',oat='#e0c59e',red='#ac2a21'
const edge='stroke="#7a442c" stroke-width=".7" stroke-opacity=".53" stroke-linejoin="round"'
const thin='stroke-linecap="round" stroke-linejoin="round"'
const wash=(d:string,c:string,a:number)=>path(d,c,'opacity="'+n3(a)+'"')
const stamp=(name:string,x:number,y:number,size=1,angle=0)=>'<use href="#sl-'+name+'" transform="'+at(x,y,size,angle)+'"/>'
const ornament=repeat(5,i=>group('rotate('+i*72+')',
 path('M0 0C-7 -5 -4 -12 0 -9C5 -12 6 -4 0 0','#f9d49b')+
 line('M0 -1L-1 -6M1 -2L2 -6','#bc5c34',.7)))+oval(0,0,1.9,1.9,'#f1ab4f')
const pin=path('M-23 -17C-40 -26 -43 -12 -33 -7C-28 -5 -22 -9 -20 -13Z',hair)+
 line('M-42 -10L-13 -23M-44 -13L-30 -14M-42 -9L-27 -12',gold,1.2)+
 line('M-39 -15Q-39 -25 -29 -22Q-21 -22 -18 -28M-37 -21L-42 -26',gold,1.1)+
 [[-40,-19],[-34,-24],[-28,-20]].map(([x,y])=>oval(x,y,3.7,3.7,'#8e221d')+oval(x,y-.7,3.1,3.1,'#e83d24')+oval(x-.9,y-2,.95,.86,'#ffe19a')).join('')+
 stamp('flower',-28,-14,.64,22)+stamp('flower',-35,-11,.37,57)
const crown=path('M-23 -37Q-25 -54 -17 -55Q5 -63 6 -42L3 -32Z',hair)+
 path('M-25 -34L-27 -49L-20 -46L-11 -53L-4 -48L5 -51L3 -35Z','#392d25',edge)+
 line('M-24 -34L-26 -48L-20 -45L-11 -51L-4 -47L4 -50L3 -34M-18 -44L-16 -36M-3 -45L-4 -37','#e2ae5d',1.3)+
 path('M-12 -49L-7 -42L-12 -36L-16 -42Z','#bc8d4d')+oval(-12,-42,2.2,3.1,'#eff1c9')+
 line('M-39 -39L12 -43','#82562f',3)+line('M-41 -40L12 -44','#f1c377',1.3)+
 path('M-30 -36Q-17 -39 7 -37L8 -32L-31 -30Z','#78552c')+line('M-29 -35Q-13 -38 7 -36',gold,1.6)
const jade=path('M0 0V18M-2 12L-4 37M2 12L4 37','none','stroke="#955130" stroke-width="1.5"')+
 oval(0,18,6,8,'#b48a4d')+oval(0,18,4.8,6,'#9bbaaa')+oval(-1,16,2,3,'#efe5c8')+
 path('M0 27Q-2 51 -7 59Q-1 64 4 61L3 29Z','#984032')+line('M0 30Q0 51 -3 60M-3 32H4M-3 35H4',gold,1.1)
export const actorInk=gradient('sl-carmine',['#8b1c1e','#c93523','#df482d','#a7231e','#751d20'],true)+
 gradient('sl-pearl',['#fff8e8','#fff5de','#f5e1c5','#e3bd93'],true)+
 gradient('sl-silk',['#fcf0d8','#e8d5b6','#fff3d8','#f5ebd4','#d5b68a'])+
 gradient('sl-ink',['#554941','#242122','#373535','#1f1e20'])+
 gradient('sl-locks',['#211d1d','#191719','#292021','#1f191a'],true)+
 gradient('sl-petal',['#fff6e2','#ffe7d5','#f4c4a4','#fff1cd'],true)+
 '<g id="sl-flower">'+ornament+'</g><g id="sl-pin">'+pin+'</g><g id="sl-crown">'+crown+'</g><g id="sl-jade">'+jade+'</g>'

// Both blank faces turn in profile. The gown's hair flows in two tapered locks;
// the other figure has a high tied guan, bare temple and a straight jaw.
function portrait(girl:boolean,angle:number,breeze:number,bend:number,listening=false){
 const g=girl
 const face=path(g?'M-21 -9C-22 -28 9 -32 17 -18Q21 -11 20 -4Q20 -1 23 4Q24 5.5 20.9 6L20 10Q20 21 15 23C10 25 -4 19 -12 13Z':
  'M-24 -14L-5 -29Q17 -30 21 -15L22 -4L21 0L26 7L22 8L21 17Q21 25 16 26L4 24L-13 13Z',skin,edge+' data-scene-face="'+(g?'near':'far')+'"')
 let fore:string,back:string
 if(g){
  const dx=breeze*8,dy=breeze*5,tail=-136+dx-8*bend,h=209-70*bend+dy
  // Hang the hair from the nape rather than rotating a rigid tail with the head.
  const lock=(w:number,k:number)=>'M-20 0C-40 60 '+p(-59-w,h*.43)+' '+p(-87-w,h*.55)+
   'C'+p(-123-w,h*.71)+' '+p(-108-w,h*.91)+' '+p(tail+k,h-k*.22)
  back=path(lock(6,-24)+'Q'+p(-129,h-15)+' '+p(-90,h*.82)+'C-21 99 -15 44 -8 6Z','url(#sl-locks)')+
   path(lock(-12,-12)+'Q'+p(-109,h-7)+' '+p(-85,h*.84)+'Q-12 74 -10 3Z',hair)+
   line(lock(13,-42)+lock(10,-37)+lock(-18,16),hair,.94,.91,thin)+
   line(lock(2,-1)+lock(-4,-15),'#835238',.82,.62,thin)
  fore=path('M-24 -12C-47 -14 -40 -39 -23 -38C-23 -51 3 -47 2 -32C13 -30 25 -21 22 -8Q19 -12 13 -21C9 -13 2 -10 -8 -4C-15 5 -11 11 -19 23C-30 15 -33 -4 -24 -12Z','url(#sl-locks)')+
   path('M-30 -12C-36 -39 -9 -34 2 -30Q-10 -28 -21 -5L-23 12L-28 17Z',hair)+
   line('M-30 -26C-22 -43 -3 -36 -12 -22M-21 -33C-18 -50 6 -45 -7 -33M-34 -29Q-22 -38 -18 -24M-14 -24Q4 -35 17 -21','#80533c',.83,.85)+
   line('M14 -24Q14 -13 2 -9M18 -18Q25 -10 23 -2M-25 -2Q-21 9 -27 16',hair,.84,.96,thin)+
   (listening?'':path('M-7 -10Q-11 2 -8 16C-6 29 -14 48 -19 54C-12 35 -14 24 -16 17L-17 -1Z',hair)+
   line('M-9 0C-8 21 -3 21 -10 41M-23 1Q-13 23 -27 41','#41231d',.74,.9,thin))+
   stamp('pin',0,0)+group(at(-33,-10,1,-angle+4*breeze),
    line('M0 0V20M-5 1V13',gold,1.2)+oval(0,11,1.25,1.9,'#ffdb88')+oval(0,22,2,3.3,'#c64027')+oval(-5,15,1.6,2.2,'#f7c675'))+
   (listening?'':group(at(-12,8,1,-angle+6*breeze),line('M0 0V15','#c7823f',1.3)+oval(0,16,1.9,3.4,'#ffe2aa')))
 }else{
  const drift=7*breeze
  back=path('M-18 -12C-25 10 -26 27 -38 37L-18 41L0 16L-7 -8Z',hair)+
   path('M-22 -23C-46 1 -27 34 -54 64C-78 90 -62 111 '+p(-97+drift,143)+'C-66 130 -74 101 -45 77Q-17 53 -15 -3Z',ink)+
   line('M-36 12C-34 74 -67 63 -66 101Q-69 126 '+p(-93+drift,140),'#906c43',.94)+
   path('M-27 -20C-38 46 -45 73 '+p(-105+drift,105)+'C-50 85 -38 64 -27 40Z',hair)
  fore=stamp('crown',0,0)+path('M-26 20C-26 8 -35 -9 -27 -23C-22 -37 3 -39 15 -29Q24 -23 22 -12L16 -19Q7 -15 -7 -14L-10 5L-14 -1Q-22 -1 -17 10L-16 14L-21 21Z','url(#sl-locks)')+
   path('M-27 -22C-18 -34 -3 -39 11 -27Q-7 -38 -27 -22Z','#594338')+
   line('M-26 -9Q-25 -22 -15 -29M-21 -7Q-17 -26 -7 -28M-12 -15Q5 -24 15 -22M-19 11L-21 20','#7b5c43',.8,.68,thin)+
   line('M-28 -27Q-15 -37 6 -33','#ce9956',1.6)+
   path('M-17 7L-11 12L-8 18L-15 14Z','#c18e62','opacity=".31"')
 }
 if(listening){
  // The near ear shows through a parted lock. Keep the earring vertical as she turns.
  fore+=path('M-6 -4C-13 -12 -18 -3 -14 5Q-9 13 -5 8L-3 4',skin,edge+' data-ear=""')+
   line('M-12 2Q-14 -4 -10 -4Q-6 -3 -9 1Q-10 3 -7 4','#b77955',1.15,1,thin)+
   line('M6 1Q10 5 16 1M14 2L17 3','#472728',1.22,.97,thin)+
   line('M5 -4Q10 -7 14 -5','#66392a',.93,.85,thin)+
   group(at(-9,8,1,-angle+breeze*6),oval(0,0,1.8,1.8,gold)+line('M0 0V9',gold,1.2)+oval(0,10,1.9,3,'#ad3124'))
 }
 return {back,face:group('rotate('+n(angle)+')',face+fore)}
}

// Knees and the supporting palm are planted on the ledge. The spine pivots from
// the hip and the chin turns independently to bring the ear down to the swell.
export function listener(t:number){
 const rise=ease((t-2.18)/1.16)
 const bow=-.045*ease(t/.26)+1.045*ease((t-.18)/1.24)-.82*rise
 const turn=ease((t-.65)/.97)-.81*ease((t-2.32)/.96)
 const breeze=.45*sin(3*t)+.18*sin(5*t)
 const tilt=32+29*bow+.7*sin(3.9*t)
 const rad=tilt*PI/180, hip:XY=[205+10*ease((t-.11)/1.03)-8*rise,481+6*bow]
 const shoulder:XY=[hip[0]+96*sin(rad),hip[1]-96*cos(rad)]
 const [x,y]=shoulder
 const hx=x+24+19*bow+3*turn,hy=y-36+32*bow+5*turn+1.35*sin(3.6*t)
 const angle=17+7*bow-30*turn+1.2*breeze
 const head=portrait(true,angle,breeze,1,true)
 const gown=group(at(hip[0],559),
  ties(hip[1]-559,1,breeze)+
  path('M-3 -96C-49 -102 -60 -30 -166 -13Q-106 0 -46 -4Q-4 6 15 -9L12 -77Z','url(#sl-red)',edge)+
  path('M-14 -90C-51 -84 -67 -29 -156 -14Q-51 -13 -14 -90','url(#sl-petal)')+
  line('M-154 -12Q-88 -8 -39 -50M-159 -10Q-88 0 -22 -13','#ecab6a',1.6,.8)+
  stamp('flower',-74,-19,.62,14)+stamp('flower',-64,-23,.36)+
  path('M-44 -26Q-25 -91 4 -92C47 -86 77 -42 74 -12Q59 3 20 0L-53 -4Z','url(#sl-carmine)',edge)+
  path('M-36 -17Q23 -23 32 -60Q48 -48 56 -22L-9 -6Z','#b22921')+
  line('M-40 -23Q22 -17 27 -53M-27 -10Q18 -10 43 -35','#fc9871',1.2,.83))
 const lag=ease((t-.38)/1.36)-.82*ease((t-2.35)/1.1)
 const tip=154+19*lag+6*sin(2.5*t-.9)
 const lock=(d:number)=>'M'+p(hx-18,hy-10)+'C'+p(hx-33,hy+57+d)+' '+p(221+46*lag,499+d+30*lag)+' '+p(tip-d,514+d+17*lag)
 const hairFall=path(lock(7)+'Q'+p(254+35*lag,509+33*lag)+' '+p(hx-9,hy+9)+'Z','url(#sl-locks)')+
  line(lock(0)+lock(12),hair,1.2,.88)+line(lock(5),'#965c3d',1,.78)
 const neck=path('M'+p(x-14,y-9)+'Q'+p(x+18,y-3)+' '+p(hx-13,hy-11)+'L'+p(hx+3,hy+11)+
  'Q'+p(x+19,y+8)+' '+p(x-5,y+16)+'Z',skin,edge)
 const brace=group(at(0,557),sleeve([x-9,y-557],[279,-7],6,.12,true,1,breeze))
 // The wrist follows an arc up to the hairline. The elbow trails the hand.
 const lower=ease((t-2.43)/.94)
 const lift=ease((t-.37)/.92)-lower,arc=sin(PI*lift)
 const [u,v]=[mix(290-9*lower,hx-30,lift)+26*arc,mix(502,hy+16,lift)-13*arc]
 const ex=x-19-9*bow+13*arc,ey=y+60+7*arc
 const hem='M'+p(u-11,v+9)+'Q'+p(ex+27,ey+12)+' '+p(ex-14,ey+4)
 const seam='M'+p(u-15,v+2)+'Q'+p(u-6,v+9)+' '+p(u+1,v+10)
 const cuff=palm(u,v,8-68*ease((t-.3)/.83)+61*lower,.12)+
  path('M'+p(x-19,y-8)+'C'+p(x+8,y-17)+' '+p(x+4,y+31)+' '+p(u-15,v+2)+
   seam.slice(seam.indexOf('Q'))+'Q'+p(u-2,v+13)+' '+p(u-11,v+9)+hem.slice(hem.indexOf('Q'))+
   'C'+p(ex-39,ey-4)+' '+p(ex-18,y+4)+' '+p(x-19,y-8)+'Z','url(#sl-pearl)',edge)+
  line(hem,'#a86840',1.3,.82)+line(seam,'#a73824',2)+
  line(seam,gold,1,1,'transform="translate(-3 2)"')+
  line('M'+p(x-24,y+5)+'Q'+p(ex-15,ey)+' '+p(ex+6,ey-3)+'Q'+p(u-17,v+18)+' '+p(u-17,v+8),'#d29767',1,.75)+
  stamp('flower',ex-6,ey-11,.63,tilt)
 return '<g data-listening="">'+oval(188,558,130,10,'#562419',.25)+gown+brace+neck+
  lapel(true,shoulder,tilt)+hairFall+group(at(hx,hy),head.face)+cuff+'</g>'
}

// The skirt pools onto the rock as the knee rises. One outline interpolates
// the standing and seated hems so no extra leg pops in when the walk stops.
function train(hip:number,q:number,step:number,wind:number){
 const trailing=-141+11*wind-30*q-13*step,front=49+65*q+17*step
 const knee= -101+6*q,peak=front-4
 const seam='M-33 '+hip+' C'+p(-48,hip+39)+' '+p(trailing+76,-24)+' '+p(trailing-18,-13)+
  'Q'+p(trailing+31,0)+' -62 -2 C-18 -10 -28 20 49 2 Q'+p(front-11,-4)+' '+p(front+16,-3)
 const silhouette=seam+' C'+p(front-8,-19)+' '+p(peak+13*q,-53)+' '+p(peak,knee)+
  'C'+p(peak-9,knee-23*q)+' '+p(51+21*q,hip-25*q)+' '+p(28,hip-10)+'Z'
 let cloth=path(silhouette,'url(#sl-carmine)',edge)+
  path('M-29 '+hip+'C-62 -71 -83 -33 '+p(trailing+2,-12)+'C-82 -12 -41 -26 -13 '+hip+'Z','#dc462c')+
  wash('M-22 '+hip+'C-22 -22 -52 -26 -100 -12C-65 -10 -48 -9 -20 -34Q-8 -57 -7 '+hip+'Z','#61201c',.55)+
  line(seam,'#ed9557',1.6,.88,'transform="translate(0 -3)"')+
  line(seam,'#8f2420',1,.86)+
  wash('M-17 '+hip+' C-23 -32 9 2 '+p(front+4,-6)+'Q'+p(front-22,-12)+' '+p(peak-15,knee+5)+'C'+p(peak-18,knee-20*q)+' '+p(36+21*q,hip-19*q)+' 9 '+hip+'Z','#f4502c',.64)
 cloth+=repeat(4,i=>{
  const a=-23+i*13,x=mix(-60,front-30,i/3)
  return wash('M'+p(a,hip+5)+' C'+p(a+6,hip+26)+' '+p(x+24*q,-17-i*4)+' '+p(x,-5)+'Q'+p(x+18,-29-i*5)+' '+p(a+6,hip+6),i%2?'#631b1b':'#ff9a60',.35)
 })
 const folds=path('M-28 -69C5 -42 65 -127 100 -109Q117 -102 111 -76C107 -56 54 -21 9 -22Q-21 -25 -28 -69Z','url(#sl-red)')+
  wash('M-36 -42Q37 -28 104 -100Q77 -47 1 -32Z','#7e1c1c',.43)+
  line('M-32 -47C22 -27 70 -108 99 -106M-35 -28Q36 -16 100 -79','#ff9973',1.25,.65)+
  path('M-25 -16C39 -26 54 -20 99 -56Q74 -26 -25 -16Z','#8c221e')
 cloth+=group('',folds,ease((q-.76)/.24))
 const white='M-34 '+hip+'C-55 '+(hip*.54)+' '+p(trailing+55,-26)+' '+p(trailing-10,-14)+
  'Q'+p(trailing+28,-12)+' -79 -21C-58 -27 -25 -32 -12 '+hip+'Z'
 cloth+=wash(white,'url(#sl-petal)',.91)+
  line('M-21 '+hip+'Q-55 -27 '+p(trailing+26,-17),'#f6ba8a',1.1,.8)+
  stamp('flower',-59,-18,.55,17)+stamp('flower',-48,-22,.33,10)
 return cloth
}
function ties(hip:number,bend:number,wind:number){
 const h=hip-18
 const sway=wind*13
 return group(at(-18,h,1,5*bend),
  path('M5 0C-50 12 -63 '+n(-54+sway)+' -123 '+n(-26+sway)+'S-196 29 -226 3Q-199 47 -122 '+n(-15+sway)+'C-61 '+n(-58+sway)+' -71 38 6 10Z','#b83023')+
  path('M1 2C-33 1 -62 75 -115 '+n(38-sway)+'Q-82 '+n(75-sway)+' -39 31Q-17 14 9 12Z','#ec5b37')+
  line('M-8 6C-55 2 -63 '+n(-46+sway)+' -115 '+n(-24+sway),'#f5a067',1.1))
}
function shoes(foot:number,lift:number,girl:boolean){
 return group(at(foot,-3-lift,1,lift*.8),
  path('M-18 -12L11 -13Q15 -10 29 -10L35 -14Q37 0 21 0L-18 0Z',girl?'#6b2622':'#251d1c')+
  line('M-17 1H21Q33 1 35 -8','#dcbb89',1.7))
}
function robe(step:number,wind:number,q=0){
 const b=-88+18*wind-18*step,f=59+step*17
 const hem='M'+p(b-9,-15)+' Q'+p(b+27,-5)+' -45 -8C-4 -12 3 6 30 -7Q'+p(f,-15)+' '+p(f+12,-10)
 const body=hem+'C'+p(f-14,-38)+' 42 -145 39 -223L-32 -224C-40 -156 -43 -49 '+p(b-9,-15)+'Z'
 const long=path(body,'url(#sl-silk)',edge)+
  group('translate(0 -4)',line(hem,slate,3.5,.94))+
  group('translate(0 -9)',line(hem,gold,1.25))+
  path('M-31 -221C-37 -161 -35 -46 '+p(b+10,-16)+'Q-32 -29 -23 -90L-10 -217Z','#b5a78f','opacity=".58"')+
  path('M9 -220Q5 -71 -25 -16L-14 -15Q12 -87 9 -220Z','#ac926c','opacity=".46"')+
  path('M21 -220Q29 -89 19 -11L32 -16Q24 -45 21 -220Z','#fff9e7')+
  line('M3 -217Q-14 -32 -44 -17M27 -218Q24 -71 '+p(f-11,-22),'#9d7445',1.12,.65)+
  line('M10 -218Q10 -77 -9 -17M-11 -197Q-14 -94 -24 -65','#f9edce',1.5)+
  path('M-38 -219C-39 -151 -76 -47 '+p(b-29,-27)+'Q'+p(b+27,-6)+' -44 -32Q-22 -85 -19 -219Z','url(#sl-pearl)',edge)+
  line('M-27 -204Q-35 -63 -50 -32Q-63 -21 '+p(b-15,-28),'#a48554',1.35)
 if(!q)return long
 // His forward knee lifts inside the robe. Keep the back folds planted on the terrace.
 const hemline='M-102 -12C-74 -19 -38 5 2 -5S85 -4 146 -9'
 const knee='M-38 -94C-68 -37 -36 -30 -102 -12Q-75 -9 -31 -3Q44 -12 146 -9Q123 -23 116 -66C112 -108 92 -119 57 -102L15 -84Z'
 const pooled=path(knee,'url(#sl-silk)',edge)+
  path('M-26 -80C-23 -41 55 -98 83 -99Q44 -91 14 -67C-32 -32 -3 -27 -69 -16Z','#ceb48e')+
  path('M45 -60Q94 -135 110 -65Q95 -109 45 -60M-29 -11Q31 -20 72 -64C51 -26 7 -9 -29 -11','#fff3d8')+
  line('M-20 -65C34 -67 71 -121 102 -93M24 -13Q86 -35 101 -77M-15 -13Q34 -42 43 -55','#9d794e',1.4,.79,thin)+
  line(hemline,slate,4)+line(hemline,gold,1,.88,'transform="translate(0 -5)"')
 return group('scale(1 '+n3(1-q*.56)+')',long,1-ease((q-.58)/.42))+group('',pooled,ease((q-.38)/.52))
}
function palm(x:number,y:number,angle:number,closed:number,up=false){
 const c=closed*6
 return group(at(x,y,1,angle)+(up?' scale(1 -1)':''),
  path('M-17 -6Q-7 -4 2 -6C8 -8 12 -8 16 -6L27 -2Q31 0 27 1L16 -1L'+p(26-c*.6,4+c*.28)+'Q'+p(28-c,6+c*.45)+' '+p(24-c,6+c*.5)+
   'L14 4Q8 7 2 5L-15 6Z',skin,edge)+
  line('M12 1L'+p(21-c*.6,4+c*.24)+'M6 -5C12 -4 13 -3 15 1','#b68052',.83,.89,thin))
}

// Sleeves are cut between shoulder, elbow and wrist. Let the silk lag the wrist
// and gather into curved folds rather than closing it with triangular polygons.
function sleeve(s:XY,h:XY,a:number,curl:number,girl:boolean,q:number,wind:number,up=false){
 const [x,y]=s,[u,v]=h
 const drop=min(-8,max(y+124-q*26,v+69-q*12)+wind*2)
 const d=drop-v,mid=(x+u)*.5
 const fold=mid-17+wind*2
 const seam=(i:number)=>'M'+p(u-9-i,v-8)+'C'+p(u-5-i,v+d*.27)+' '+p(u-19-i,v+d*.7)+' '+p(u-10-i,drop-8)
 const top='M'+p(x-12,y+4)+'C'+p(x-4,y-19)+' '+p(x+15,y+3)+' '+p(mid,y+(v-y)*.56-4)+
  'Q'+p(mid+14,v-11)+' '+p(u-9,v-8)
 const hem='C'+p(u-30,drop-22)+' '+p(fold+21,drop+18)+' '+p(fold,drop+1)+
   'C'+p(x-22,drop-25)+' '+p(x-26,y+33)+' '+p(x-12,y+4)+'Z'
 const tube=top+seam(0).slice(seam(0).indexOf('C'))+hem
 const shade='M'+p(x-10,y+4)+'Q'+p(x-17,y+47)+' '+p(fold,drop-8)+'Q'+p(x-29,y+55)+' '+p(x-10,y+4)
 const highlights='M'+p(x-10,y+3)+'Q'+p(mid-9,v-9)+' '+p(u-16,v-5)+'Q'+p(mid,v+4)+' '+p(x+10,y+22)+'Q'+p(x-4,y+12)+' '+p(x-10,y+3)
 const cuffColor=girl?'#a33e27':slate
 let silk=palm(u,v,a,curl,up)+path(tube,'url(#sl-pearl)',edge+' fill-opacity="'+(girl?.93:.99)+'"')+
  wash(shade,'#cb895e',.29)+wash(highlights,'#fffdf1',.55)+
  line(seam(5),cuffColor,girl?2.1:6,.96)+line(seam(girl?9:11),gold,1.2)+line(seam(0),'#8a5c39',1,.77)
 silk+=line('M'+p(x-3,y+21)+'Q'+p(x+1,y+67)+' '+p(fold+11,drop-7)+'M'+p(mid+5,drop-11)+'Q'+p(u-40,drop-20)+' '+p(u-21,v+4),'#b48159',1,.42,thin)+
  line('M'+p(x+2,y+24)+'Q'+p(mid-18,drop-29)+' '+p(u-28,drop-16),'#fff9de',1.6,.8,thin)
 if(girl&&d>29)silk+=group(at(u-24,v+d*.57,.67,-22),
  line('M-21 9Q-6 11 1 -12M-8 6Q-8 -2 -16 -3','#b67146',1.2)+
  wash('M-14 6Q-24 -1 -25 4Q-24 10 -14 6M-7 5Q-1 -2 3 5Q1 8 -7 5','#9f643a',.6)+
  path('M-6 -10Q-9 -17 -3 -16Q3 -21 4 -14Q10 -11 4 -7Q2 0 -4 -5Q-11 -4 -6 -10','#d97857')+
  oval(-1,-10,2,2,'#ffdc95')+oval(-15,-4,3.3,3.6,'#c36a50'))
 return silk
}

function lapel(girl:boolean,shoulder:XY,angle:number){
 const jacket=girl?
  path('M-9 -11Q-35 -5 -32 30L-27 105Q-7 112 34 100L36 41Q39 5 10 -9L6 14Z','url(#sl-petal)',edge)+
  path('M8 32L23 -1Q37 19 34 41L30 102L-30 99L-19 75Z','#b62a22')+
  path('M-16 -9L-6 -14L22 22L27 7L32 16L23 39Z','#fff3d7')+
  line('M-12 -11L23 31L29 11M17 0L10 12','#bc4730',1.7)+
  path('M-28 70L29 62L34 86L-32 92Z','#8e201d')+
  line('M-29 73L28 65M-31 88L32 82',gold,1.6)+
  stamp('flower',-16,81,.66,5):
  path('M-13 -16L-38 -5Q-58 0 -56 24Q-51 71 -43 105L42 107L49 40Q54 5 16 -13L11 10Z','url(#sl-silk)',edge)+
  path('M26 -7Q42 24 -3 82L-21 80L16 -13Z','url(#sl-ink)')+
  path('M-16 -20L32 32L21 50L-32 -9Z','url(#sl-ink)')+
  path('M-15 -16L30 30L34 10L18 -16L8 9Z','#f3e1c1')+
  line('M-19 -17L29 36L35 9M-31 -9L19 48L1 79','#bd9659',1.5)+
  line('M-32 -2L14 48L-5 74','#977551',1.1)+
  path('M-43 76Q2 84 44 73L45 97Q11 106 -42 100Z','url(#sl-ink)',edge)+
  line('M-42 79Q1 88 43 76M-42 97Q8 103 45 94','#c99a60',1.6)+
  path('M22 80L42 77L43 94L23 97Z','#c59651')+
  path('M25 82L39 80L40 92L26 94Z',ink)+oval(32,87,3.3,4.4,'#eac487')
 return group(at(...shoulder,1,angle),jacket)
}
// Overlapping sleeves cover the wrists in the resting pose. As he walks, the
// elbow and lower sweep trail his step, while the hands stay near his belt.
function foldedSleeve(step:number,wind:number){
 const sway=5*step+wind*2
 const hand=palm(50,70,2,.58)
 const cloth=path('M-47 -3C-66 27 -58 79 -66 104C-73 135 -73 155 -60 172Q-47 159 -14 154C28 146 37 131 62 120C56 99 64 85 55 66C8 65 -8 55 -13 26Q-19 -3 -47 -3Z','url(#sl-silk)',edge)+
  path('M-48 -3C-66 70 -43 73 -63 157Q-48 136 -43 94Q-42 62 -48 -3Z','#ccb396')+
  path('M-36 9C-26 71 -23 81 26 83C-23 87 -35 78 -36 9Z','#bb9c73')+
  path('M-21 48Q0 75 36 68Q-14 67 -21 48Z','#fff6df')+
  path('M41 65Q50 85 46 128L60 119Q56 96 55 66Z','url(#sl-ink)')+
  line('M44 66Q51 96 49 124M54 67Q57 99 58 119',gold,1.3)+
  line('M36 66Q45 89 40 130M-48 3Q-25 19 -35 62M-51 155C-31 133 -9 96 31 100','#aa8657',.95,.8,thin)+
  line('M-41 79C-17 99 16 90 32 85M-33 88Q-13 100 19 95M-41 13Q-58 72 -50 94','#997f60',1.16,.65,thin)+
  line('M-33 19C-25 79 -23 83 32 77M-53 154Q-38 134 -39 111','#fff4dd',2.1,.9,thin)+
  path('M-53 8Q-41 -14 -24 -9L-16 0Q-38 -3 -53 8Z',slate)+
  line('M-52 6Q-41 -5 -23 -5',gold,1.1)
 return group('rotate('+n(sway*.46)+' -35 0)',hand+cloth)
}
// Each planted shoe stays in world coordinates while the body passes over it.
function stride({progress,distance,count}:Steps,girl:boolean){
 const phase=progress*count,step=distance/count
 return repeat(2,i=>{
  const k=min(count-2+i,2*Math.floor((phase-i)/2)+i)
  const f=clamp(phase-k)
  const start=k<=1?(i?22:-18):(k-.5)*step
  const end=k<0?22:k>=count-2?distance+(k===count-1?22:-18):(k+1.5)*step
  return shoes(mix(start,end,ease(f))-distance*progress,10*sin(PI*f)**2,girl)
 })
}
export function person({x,y,t,scale,girl,pace,bend:q,reach,wind,bow,mode,release,alpha=1,hold,leanIn=0,steps}:Pose){
 const lighting=mode==='light',letter=mode==='root',stone=mode==='stone'
 const hip=-208+127*q
 const dy=-2.5*pace*pace, lean=girl?3+18*q+bow*4:1+bow*4
 const shoulder:XY=girl?[5+35*q+bow*6,hip-91+7*q]:[9+bow*6+14*q,hip-92]
 const [sx,sy]=shoulder
 const face:XY=[sx+(girl?7+q*10:6)+bow*7,sy-(girl?45:49)+6*q]
 const profile=portrait(girl,(girl?4+12*q:8)+bow*(girl?17:13),wind,q)
 const neck=path('M'+p(face[0]-(girl?13:16),face[1]+3)+'Q'+p(face[0]-7,face[1]+28)+' '+p(sx-14,sy+1)+'L'+p(sx+10,sy+17)+'L'+p(sx+17,sy-7)+'Q'+p(sx+12,sy-13)+' '+p(face[0]+8,face[1]+11)+'Z',skin)+
  wash('M'+p(face[0]-11,face[1]+10)+'l17 9 -6 7Z','#bb7e53',.32)
 const walk:XY=[54+10*q+12*pace,sy+81+9*pace]
 const end:XY=hold??(stone?stoneWrist(t):lighting?(girl?[174,-251]:[174,-344]):letter?[120,-137]:[78,sy+57])
 const wrist:XY=[mix(walk[0],end[0],reach),mix(walk[1],end[1],reach)]
 const backHand:XY=letter?[88,-134]:[sx+49-pace*3,sy+73]
 const farSleeve=girl?group(at(sx,sy),path('M6 9Q23 2 28 18Q32 50 52 71L38 94L17 89L5 36Z','url(#sl-petal)',edge))+palm(...backHand,letter?-5:6,.55):
  group(at(sx,sy),!lighting?path('M23 2Q40 9 50 55Q70 64 73 76Q80 102 69 146Q67 160 17 134L20 92Z','url(#sl-pearl)',edge)+line('M66 74Q61 84 69 138M50 66L47 101','#8e714c',1,.63):path('M27 12Q66 20 56 83L48 128L27 133L21 85Z','url(#sl-silk)',edge)+
   line('M45 37Q53 66 46 84','#ac8250',1.1,.6))
 const front=girl||lighting||mode==='sit'?sleeve([sx-(girl?8:30),sy+6],wrist,stone?stoneAngle(t):lighting?-8:letter?-62*release:-13,
  stone?1-release:letter?.35:.52,girl,q,wind,lighting||letter):group(at(sx,sy),foldedSleeve(pace,wind))
 const drape=girl?train(hip,q,pace,wind):robe(pace,wind,q)
 const legs=steps?stride(steps,girl):shoes(-18-29*pace,max(0,-pace*8),girl)+shoes(22+28*pace,max(0,pace*8),girl)
 const scarf=girl?ties(hip,q,wind):''
 const details=girl?group(at(sx,sy,1,lean),path('M-8 -9C-56 -2 -19 69 -48 100C-19 95 -50 26 4 6Z','url(#sl-pearl)',edge)+line('M-22 5Q-26 19 -30 44','#dc8755',.94,.7)):stamp('jade',sx+29,sy+93,1,4+wind*4+pace*5)
 let note=''
 if(letter){
  const h=47*release
  note=group(at(100,-132,1,10),path('M-19 2L22 1L23 -'+h+'L-17 -'+(h+3)+'Z','#f5dcac',edge)+line('M-15 -4L-14 -'+max(4,h-3),gold,1))
 }
 const upper=group(at(...face),profile.back)+farSleeve+neck+lapel(girl,shoulder,lean)+details+note+front+group(at(...face),profile.face)
 const layers=scarf+legs+drape+group('translate(0 '+n(dy)+')'+(leanIn?' rotate('+n(leanIn)+' 0 '+hip+')':''),upper)
 return group('translate('+p(x,y)+') scale('+n3(girl?scale:-scale)+' '+n3(scale)+')',layers,alpha)
}
