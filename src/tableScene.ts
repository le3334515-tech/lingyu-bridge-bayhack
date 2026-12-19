// The same poses and objects are used on the live terrace and on the printable keepsake.
// State is derived from the two saved contributions; only the path between them is transient.
import {person,type Pose} from './figures.ts'
import {at,clamp,ease,gradient,group,line,mix,n3,oval,path,repeat} from './ink.ts'
import {definitions} from './scene.ts'

export const restingTime=1.98
const {sin,PI}=Math
const use=(name:string,alpha=1)=>'<use href="#'+name+'" opacity="'+n3(alpha)+'"/>'
const stand=path('M-26 44Q0 48 26 44L28 57Q0 64 -28 57Z','url(#ly-brass)')+
 line('M-30 57Q0 63 30 57M-25 47Q0 51 25 47','#e4ae55',2)+
 repeat(9,i=>group(at((i-4)*5,53,1,45),path('M-1.4 -1.4H1.4V1.4H-1.4Z','#f1c177')))
const handle=line('M-22 -44C-34 -108 34 -108 22 -44','#4b2413',4)+
 line('M-22 -44C-34 -108 34 -108 22 -44','#dc9f48',1.6)
const cup=
 oval(0,-5,64,18,'#36251a',.6)+
 path('M-61 -18Q-59 1 0 1Q57 1 61 -18','url(#bowl-glaze)')+
 oval(0,-18,61,14,'#6d7351',1,'stroke="#d6a45e" stroke-width="2"')+
 oval(0,-18,51,10,'#52472e')+
 oval(-2,-17,48,9,'#aca273')+
 path('M-48 -61Q-42 -27 -28 -18Q0 -9 28 -18Q43 -29 48 -61Z','url(#bowl-glaze)','stroke="#58452a" stroke-width="1.3"')+
 line('M-26 -21Q0 -14 26 -21M-43 -47Q0 -36 43 -47M-44 -51Q0 -40 44 -51','#ecc886',1.25)+
 repeat(5,i=>group(at((i-2)*15,-32-(i-2)**2*.78,.6-(i-2)**2*.06,24+35*i),use('sl-flower'),.8))+
 oval(0,-61,48,10,'#d6d8b1',1,'stroke="#ffd792" stroke-width="2.1"')+
 oval(0,-61,44,7.7,'#816338')+
 oval(0,-59,42,5.8,'#be7530')+
 line('M-32 -59Q-24 -62 -7 -61M25 -58L35 -59','#ffd78e',1.7,.87)+
 line('M-41 -48Q-36 -30 -29 -26','#fff7c4',2,.6)
export const tableDefs=definitions+'<defs>'+
 gradient('bowl-glaze',['#686d53','#d4d5a5','#9da87b','#80926c','#475e4d','#47503a'])+
 '<clipPath id="shade-trim">'+path('M-60 -63H60V49H-60Z','#fff')+'</clipPath>'+
 '<g id="tea-cup">'+cup+'</g>'+
 '<g id="tea-shade">'+handle+use('ly-shell')+'</g>'+
 '<g id="tea-lattice"><g clip-path="url(#shade-trim)">'+use('ly-weave')+'</g>'+stand+'</g></defs>'

function tableLamp(placed:number,glow:number){
 const x=181,y=362
 return '<g data-tea-lamp="">'+
  oval(x,415,86,10,'#301315',placed*.5)+
  oval(x,413,205,48,'url(#ly-aura)',glow)+
  oval(x,437,80,25,'url(#ly-pool)',glow*.71)+
  oval(x,y,162,149,'url(#ly-aura)',glow*.68)+
  group(at(x-15*(1-placed),y-32*(1-placed),.855,(1-placed)*-6),
   use('tea-shade')+use('ly-fire-lit',glow)+use('tea-lattice')+
   oval(2,3,36,43,'url(#ly-warm)',.52*glow),placed)+'</g>'
}
function placeTea(placed:number){
 return '<g data-tea-cup="">'+oval(644,415,75,11,'#2c130d',placed*.41)+
  group(at(644+(1-placed)*18,419-(1-placed)*35,.91),use('tea-cup'),placed)+'</g>'
}
const steam=line('M630 355C654 325 606 326 643 285M650 354C663 333 633 324 657 310','#ffefcf',4,.22,'stroke-linecap="round"')
function terrace(t:number,state:number,last:number){
 const pair=state===3
 return [false,true].map(girl=>{
  const side=girl?1:2
  const adding=!!((state^last)&side)
  const u=t-(girl?0:.056)
  const stand=pair?ease((u-.22)/.44)-ease((u-1.2)/.51):0
  const walk=pair?clamp((u-.58)/.73):0
  const close=pair?ease((u-1.53)/.37):0
  const facePartner=state&side?(adding?ease(u/.48):1):0
  const step=sin(3*PI*walk)*sin(PI*walk)
  const x=mix(girl?227:609,girl?360:474,ease(walk))
  const y=308+(girl?9:1)+4*sin(PI*walk)
  const pose:Pose={t:u,x,y,girl,mode:'sit',scale:girl?.671:.689,pace:step,bend:1-stand,
   bow:.48-.43*facePartner+.72*close,wind:sin(t*2.61+(girl?1:0))*.44,reach:1-stand,
   leanIn:6*(1-facePartner)+close*(girl?5:9),release:0,
   hold:[(girl?117:96)-close*25,-94+12*close]}
  const shadow=oval(x,y-1,78-30*stand,6,'#281827',.54)
  return shadow+person(pose)
 }).join('')
}

// 0 empty, 1 lantern, 2 tea, 3 together. No elapsed wall time is persisted.
export function tableFrame(state:number,elapsed=restingTime,last=state,print=false){
 const t=clamp(elapsed/restingTime)*restingTime
 const arrival=(bit:number)=>!(state&bit)?0:last&bit?1:ease(t/.4)
 const light=arrival(1),tea=arrival(2)
 const warmth=light*(.41+(state===3?.59*ease((t-.33)/.74):0))
 const night=path('M0 0H836V470H0Z','#341b32','opacity=".08"')
 const close=state===3&&t>=1.9
 return '<g data-terrace="'+(close?'together':state===3?'meeting':'waiting')+'">'+night+
  terrace(t,state,last)+
  (light?tableLamp(light,warmth):'')+(tea?placeTea(tea):'')+(tea&&print?steam:'')+'</g>'
}
// Multiple copies can coexist in an open print dialog. Scope every paint server.
export function tableScope(xml:string,key:string){
 return xml.replace(/(id="|href="#|url\(#)([\w-]+)/g,'$1'+key+'-$2')
}
