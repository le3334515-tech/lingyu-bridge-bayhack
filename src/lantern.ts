import {at,clamp,ease,group,line,n,n3,oval,p,path,repeat,gradient} from './ink.ts'
const {sin,cos,exp,PI,sqrt}=Math
const bronze='#58251b',gold='#efb253'
const use=(id:string,transform='',opacity=1)=>'<use href="#ly-'+id+'" transform="'+transform+'" opacity="'+n3(opacity)+'"/>'
const symbol=(id:string,body:string)=>'<g id="ly-'+id+'">'+body+'</g>'
const color=(id:string)=>'url(#ly-'+id+')'
const fade=(id:string,stops:[number,string,number][],center='')=>
 '<radialGradient id="ly-'+id+'" '+center+'>'+stops.map(([offset,c,o])=>'<stop offset="'+offset+'" stop-color="'+c+'" stop-opacity="'+o+'"/>').join('')+'</radialGradient>'
const round='stroke-linecap="round" stroke-linejoin="round"'
const shade='M-17 -44C-38 -40 -55 -24 -55 1C-55 23 -43 39 -17 45Q0 50 17 45C43 39 55 23 55 1C55 -24 38 -40 17 -44Q0 -49 -17 -44Z'
const blossom=repeat(5,i=>group('rotate('+i*72+')',
 path('M0 0C-1 -1 -5 -4 -2 -6Q-1 -7 0 -6Q3 -8 3 -4Q3 -2 0 0Z','#ffdfa4')+
 line('M0 0L-1 -4M0 -1L1 -3','#ff9347',.5)))+
 oval(0,0,1.5,1.5,'#aa361b')+oval(.5,-.6,.72,.7,'#ffe588')
const twig=path('M-49 26Q-40 26 -34 21L-20 17L-9 8L4 5L17 -4L27 -5Q34 -15 51 -17L52 -11Q37 -13 29 -2L18 -1L5 8L-7 10L-19 19Q-35 24 -45 31Z','#73231a')+
 line('M-48 25Q-37 26 -34 20L-22 18M-9 8L5 5L16 -3M28 -5Q34 -12 46 -15','#ffb855',1,.94,round)+
 line('M-23 18L-29 11L-31 0M-29 10L-37 7L-40 3M-17 17L-9 21L-1 21M-4 9L-1 1L-4 -8M-2 1L5 -4L8 -11M25 -4L23 -14L14 -19M23 -15L26 -22M36 -10L39 0L45 4',bronze,1.3,.93,round)+
 [[-37,6,.45],[-31,1,.74],[-24,13,.6],[-13,17,.79],[-6,22,.41],[-3,-6,.62],[4,6,.96],[9,-8,.5],[18,-17,.65],[26,-22,.36],[29,-5,.68],[37,-14,.42],[40,1,.51]].map(([x,y,s],i)=>use('bloom',at(x,y,s,23*i))).join('')
// Copper caps. Gold studs and cloud scrolls stay visible as the wick brightens.
const cap=path('M-18 1L-17 -6Q0 -9 17 -6L18 1Q0 6 -18 1Z',color('brass'),'stroke="#4a2117" stroke-width=".85"')+
 line('M-18 0Q0 4 18 0M-17 -5Q0 -8 17 -5','#ffc674',.98)+
 repeat(7,i=>group(at((i-3)*4.7,-1.2-(i-3)**2*.18,.88),line('M-2 0L0 -2L2 0L0 1Z','#fdba60',1)))+
 oval(0,-7,12,1.75,'#6a2b19')+line('M-10 -7Q0 -6 10 -7',gold,.8)
const ribs=repeat(9,i=>{
 const a=sin((i-4)*PI/10)
 const d='M'+p(a*16,-44)+'C'+p(a*67,-36)+' '+p(a*67,36)+' '+p(a*16,45)
 return line(d,'#921d15',1.05,.63)+line(d,'#ffd77a',.75,.56,'transform="translate(1.15 0)"')
})
// Small silk fibres, registered with the pigment. They never jump between frames.
function noise(i:number){const v=sin(i*76.513+1.73)*21787.89;return v-Math.floor(v)}
const grain=repeat(2,k=>path(repeat(340,i=>{
 const x=noise(i+k*340)*110-55,y=noise(1600+i+k*340)*93-46
 return 'M'+p(x,y)+'l.38 '+n(.46+noise(i+2)*1.3)+'l-.71 -.2Z'
}),k?'#ffdf93':'#8c1f18','opacity=".29"'))
const thread=path('M-4 2C-3 19 -6 39 -7 45L-3 42L-3 47L1 44L4 46L4 40L7 44C5 33 4 13 4 2Z',color('threads'))+
 repeat(10,i=>line('M'+p((i-5)*.68,2)+'Q'+p((i-5)*.92,28)+' '+p((i-5)*1.56,41+noise(i+55)*6),i%3?'#811d19':'#ffc477',.74,.78))+
 path('M-5 0Q0 -6 5 0V5H-5Z',color('brass'))+line('M-4 1H4M-4 4H4',gold,.85)
export const lanternInk=
 fade('silk',[[0,'#db4b23',1],[.53,'#bd321c',1],[.86,'#872019',1],[1,'#571e1b',1]])+
 fade('fire',[[0,'#fff5bb',1],[.21,'#ffdc7a',1],[.49,'#ff9c42',1],[.73,'#ed5123',1],[.93,'#bd2e1a',1],[1,'#911f17',1]],'cx=".49" cy=".55" r=".56"')+
 fade('aura',[[0,'#ffcb64',.82],[.34,'#ffae42',.51],[.61,'#f68427',.19],[1,'#f78c39',0]])+
 fade('warm',[[0,'#fff6b1',.98],[.17,'#ffe07b',.76],[.56,'#f69241',.28],[1,'#ff8839',0]])+
 fade('wash',[[0,'#fff095',.92],[.26,'#ffa33d',.78],[.52,'#eb6620',.48],[.77,'#dd4019',.13],[1,'#e14416',0]])+
 fade('pool',[[0,'#ffed9c',.85],[.42,'#ffbf58',.52],[.77,'#f78928',.22],[1,'#f99735',0]])+
 gradient('ly-dusk',['#3a1026','#7c3122','#733420','#3f2922','#be8953','#eed2a5'],true)+
 gradient('ly-brass',['#512018','#8f401c','#dc9744','#84401f','#562114'])+
 gradient('ly-threads',['#832318','#dc3b1d','#9a2417','#dc4321','#6a1919'])+
 gradient('ly-gilt',['#db5e28','#ffbb58','#fff6b4','#ffe895','#e2722f'])+
 '<clipPath id="ly-curve">'+path(shade,'#fff')+'</clipPath>'+
 symbol('bloom',blossom)+symbol('twig',twig)+symbol('cap',cap)+symbol('fringe',thread)+
 symbol('shell',path(shade,color('silk'),'stroke="#782112" stroke-width="1.2"'))+
 symbol('fire-lit',path(shade,color('fire')))+
 symbol('weave','<g clip-path="url(#ly-curve)">'+grain+ribs+use('twig')+
 line('M-52 5Q-54 -19 -39 -29M-44 26Q-42 31 -37 33','#ffc15a',1.2,.65)+'</g>'+
 use('cap','translate(0 -43)')+use('cap','translate(0 45) scale(1 -1)')+
 line('M0 53V72',bronze,2)+oval(0,59,3.7,4,'#ba3219')+oval(-1.1,58,1.4,1.3,'#ffb95c')+
 oval(0,64,2.3,1.7,'#633121')+oval(0,67,3,2.2,gold))


// A tapered disturbance is defined at each wave crest. It moves the reflection
// sideways, exposing a broken glimpse of silk with a much narrower golden core.
function mirrored(t:number,strength:number,offset:number,sway:number){
 if(strength<.001)return ''
 const reaches=ease((t-.65)/1.15)
 const light=836+offset*.64
 const pigment=['#b8391e','#d44920','#ef6420','#ff9233','#ffba54','#ffea8c','#fff3b5']
 const banks=pigment.map(()=>'')
 const fleck=(k:number,x:number,y:number,w:number,h:number,r:number)=>{
  banks[k]+='M'+p(x-w,y)+'q'+p(w*.77,-h)+' '+p(w*1.12,-h*.48+r)+'l'+p(w*.88,h*.46-r)+'q'+p(-w*.7,.46*h)+' '+p(-1.1*w,r*.5+h*.3)+'Z'
 }
 for(let i=0;i<83;i++){
  const u=(i+noise(i)*.94)/83
  if(u>reaches)continue
  const y=401+u*271+2*sin(t*1.85+u*13)
  const z=sin(t*2.2+i*1.21)+.45*sin(t*3.1-i*.48)
  const ridge=sin(i*.43+t*1.65)*4+2*z
  const x=light+ridge+sin(i*.17-t*.88)*6+u*sway
  const fade=clamp(1-u**1.5)*ease((reaches-u)*15)
  const peach=exp(-((u-.32)**2)*17)
  const radius=(18+sqrt(u)*26+peach*17)*fade
  const span=(.58+noise(i+440)*.52+.07*z)*radius
  const lean=noise(i+400)>.48?1:-1
  const h=(.3+noise(i+228)*1.62+.54*peach)*fade
  const glint=(noise(i+38)*.7+.26+.19*z)
  fleck(i%3,x+z*3,y,span,h*1.46,z*.55)
  fleck(3,x+6*z,y-.3,span*.81,h*.79,z*.48)
  fleck(glint>.66?5:4,x+z*2,y-.2,span*(.24+.34*glint),h*.9,z*.58)
  if(glint>.46)fleck(6,x,y-.34,span*(.04+.23*glint),h*.74,z*.28)
  if(i%3)fleck(i%2?4:2,x+lean*span*1.18,y+.7,span*noise(i+5)*.49,h*.44,z*.31)
  if(i%4===0)fleck(6,x-lean*span*.62,y+1.8,span*.09,h*.34,z*.35)
 }
 const reflected=oval(light,493,113,146,color('wash'),.71)+oval(light,477,43,149,color('pool'),.91)+
  oval(light+4,547,36,143,color('warm'),.61)+
  banks.map((d,i)=>d?path(d,pigment[i],'opacity="'+[.33,.49,.6,.68,.88,.91,.98][i]+'"'):'').join('')
 return '<g clip-path="url(#sl-water)" data-lamp-reflection="">'+group('',reflected,strength)+'</g>'
}

export function lantern(t:number,bridge:boolean,hung=1){
 const k=ease((t-.60)/.81)
 const elapsed=Math.max(0,t-.27)
 // The body and the silk threads below it have different inertia.
 const angle=(6.6*exp(-1.35*elapsed)*sin(6.2*elapsed)+.65*sin(1.24*t))*hung
 const following=12*exp(-.9*elapsed)*sin(6.2*elapsed-1.1)+2.2*sin(1.8*t-.6)
 const scale=bridge?.61+.39*hung:.356
 const y=bridge?66+112*hung:68
 const shift=-sin(angle*PI/180)*74*scale
 const flicker=.955+.027*sin(6.7*t)+.016*sin(11.3*t)
 const intensity=k*flicker
 const alpha=ease((t+.04)/.41)
 const hook=line('M0 0V24','#522519',2.4)+line('M1 2V24','#ecae56',.75)+
  oval(0,0,4.1,3.8,'#642e17')+oval(-.7,-.7,2.2,2,gold)+
  path('M0 9L4 14L0 19L-4 14Z',color('brass'))+
  line('M-4 22Q0 13 4 22','#50331e',1.3)
 const lamp=use('shell')+use('fire-lit','',intensity)+
   oval(1,4,38,36,color('warm'),intensity*.71)+use('weave')+
   use('fringe',at(0,69,1,following))+
   oval(4,7,22,21,color('warm'),.13*intensity)
 const beam=oval(836+shift,y+73*scale,197*scale,153*scale,color('aura'),intensity*.84)+
   oval(836+shift,y+73*scale,101*scale,106*scale,color('warm'),intensity*.55)
 const body=group(at(836,y,scale,angle),hook+group(at(0,73+(1-alpha)*6),lamp),alpha)
 return mirrored(t,intensity,shift,following)+beam+'<g data-lamp="painted">'+body+'</g>'
}

// The dusk wash fades towards the lower paper margin to keep the note legible.
export function dusk(t:number){
 return path('M0 0H1672V941H0Z',color('dusk'),'opacity="'+n3(.36*ease((t-.04)/1.38))+'"')
}

