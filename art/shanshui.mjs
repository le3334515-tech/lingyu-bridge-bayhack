import {p,l,g,e,tr,grad,rep,R,pick,rnd} from './pigment.mjs'
const w=1800
function ridge(seed,x0,L,h,y,col,alpha) {
 const amp=[.37,.22,.14,.08,.045,.03,.018,.012,.01]
 function level(x){
   let v=.72
   for(let i=0;i<amp.length;i++)v+=amp[i]*Math.sin(1.83**i*x*7+seed*2.3*i+Math.cos(x*(i+1)*4))
   return Math.max(0,1-Math.abs(x)**1.25)*v
 }
 let d='M'+[x0-L*.5,y],streaks='',r=0
 for(let i=-1;i<1;i+=.004){
  const x=x0+i*L/2; r=.85*r+R(-1.6,1.6)
  let z=y-level(i)*h+r
  d+='L'+[x,z]
  for(let j=0;j<2;j++)streaks+=l('M'+[x,z+R(-2,9)]+'q'+[R(-2,2),R(6,17),R(-25,0),R(18,104)],pick([col,'#f9e4bf',col]),R(.8,5),R(.01,.14))
  if(rnd()<.18)streaks+=e(x,z-1,R(2,6),R(2,7),col,.48)
 }
 return g(p(d+'L'+[x0+L*.5,y+25]+'H'+(x0-L*.5)+'Z',col)+streaks,'',alpha)
}
function shoreTrees(x,y,s,col){
 return g(rep(40,i=>{
   let u=R(-110,110),v=(115-Math.abs(u))*R(.21,.8)+20
   return p('M'+[u,y]+'l'+[-3,-v*.26]+'h-5l6 -7h-6l6 -7h-4L'+[u,y-v]+'l6 29h-2l4 8h-5l6 9h-8L'+[u+1,y]+'Z',col,.7)
 }),tr(x,y*(1-s),s))
}
const haze=(y,h,col,opacity)=>g(rep(220,()=>e(R(0,w),R(y-h,y),R(40,380),R(1,8),col,R(.05,.23))), '',opacity)
export function scenery(home){
 const b=home?564:374, c=home?'#fff1da':'#f3cf99'
 const sky=home?[[0,'#f5e9d7'],[.42,'#fcf3e4'],[.78,'#f6d6b2'],[1,'#e6d1b3']]:[[0,'#402330'],[.22,'#7c3431'],[.55,'#a4593f'],[.8,'#b88961'],[1,'#d7ac82']]
 return '<defs>'+grad('dusk',sky)+grad('solar',[[0,'#ffd88d',.62],[.53,'#ffca7e',.13],[1,'#ffc971',0]],true)+grad('orb',home?[[0,'#cc5238'],[.63,'#e18a64'],[1,'#f7cfa5',.55]]:[[0,'#ffebba'],[1,'#fac877']])+'</defs>'+
 p('M0 0H1800V'+b+'H0Z','url(#dusk)')+
 (home?'':rep(130,()=>e(R(0,1600),R(0,124),R(.4,1.3),R(.4,1.3),'#ffe4ae',R(.12,.76)))+e(632,130,338,338,'url(#solar)'))+
 (home?e(1204,278,172,172,'url(#orb)',.91):e(632,141,95,95,'url(#orb)'))+
 ridge(42,home?1690:1418,1145,b*.77,b,home?'#829295':'#564b49',.36)+
 ridge(15,home?786:279,945,b*.72,b,home?'#9d856d':'#755646',.44)+
 ridge(53,home?1009:1009,811,b*.44,b,home?'#6d807d':'#7a5a49',.4)+
 haze(b-80,b*.28,c,.65)+
 ridge(18,home?1691:1532,1065,b*.6,b,home?'#577472':'#4a423e',.5)+
 ridge(11,home?680:134,1152,b*.37,b,home?'#57716d':'#5b5247',.54)+
 haze(b-35,b*.13,c,.89)+
 g(shoreTrees(1321,b,.67,'#303632')+shoreTrees(1137,b,.31,'#433b33')+shoreTrees(750,b,.69,'#383a33'),'',.36)+haze(b,33,c,.84)
}
export function arch(x,y,W,H,home){
 // a single gently sweeping wooden span, dark mortised beams and a round opening
 const ts='translate('+x+' '+y+') scale('+(W/1200)+' '+(H/274)+')'
 const top=x=>241-89*Math.cos(Math.PI*(x-600)/1180)
 const row=(a,b,fn)=>Array.from({length:131},(_,i)=>{let u=a+(b-a)*i/130;return [u,fn(u)]}).join('L')
 const edge=(h,c,r,opacity=1)=>l('M'+row(0,1200,u=>top(u)+h),c,r,opacity)
 const wood=home?'#3b2522':'#281c24'
 let paths=p('M'+row(0,1200,top)+'L1200 280H1106C1092 230 990 220 954 280H884C842 151 345 151 313 280H249C210 228 103 229 85 280H0Z',wood)
 paths+=p('M'+row(0,1200,u=>top(u)+10)+'L1200 276H1110C1092 219 989 206 948 276H895C823 138 364 138 302 276H251C200 217 106 225 82 276H0Z',home?'#745445':'#442c29')
 paths+=l('M303 275C351 143 853 143 894 277M240 269C215 217 103 226 85 277M952 276C987 209 1093 221 1113 278','#bc8e62',2.7)
 for(let i=0;i<=15;i++){
  const u=i*80,y=top(u)
  paths+=g(p('M-4 0L-3 -32H3L4 0Z',wood)+p('M-5 -31H5L4 -35H-4Z',wood)+p('M-4 -35L0 -39L4 -35Z','#b9804a')+l('M-2 -29V-3','#ebba6c',1,.74),tr(u,y))
 }
 paths+=edge(-24,wood,4.5)+edge(-26,'#d1a56b',1.35)+edge(-8,wood,2.4)+edge(0,wood,9)+edge(-4,'#edba78',1.6)+edge(8,'#ba6339',3.2)+edge(11,'#452921',1.5)
 return g(paths,ts)
}
export function bank(x,y,k){
 let body=''
 for(let i=0;i<11;i++){
 const a=i*28-110,b=R(-26,4),height=R(17,57),w=R(66,127)
 let d='M'+[a-w/2,b]+'q'+[w*.12,-height,w*.62,-height]+'t'+[w*.54,height]+'q'+[-w*.5,5,-w*1.16,1]
 body+=p(d,'#463932',.95)+p('M'+[a-w/2,b]+'q'+[w*.12,-height,w*.62,-height]+'q'+[-w*.1,3,-w*.11,height*.48]+'Z','#c39972',.58)
 body+=rep(17,()=>{let xx=R(a-w*.32,a+w*.23),yy=R(b-12,b-4);return l('M'+[xx,yy]+'q'+[R(-4,4),-4,R(1,8),R(-21,-5)],pick(['#141a1c','#dbc198']),R(.5,2.3),R(.16,.62))})
 body+=rep(11,()=>{let xx=R(a-19,a+29);return l('M'+[xx,b-height+5]+'q'+[R(-3,3),-11,R(-18,24),R(-41,-8)],'#404238',R(.5,1.6),.73)})
 }
 return g(body,tr(x,y,k))
}
