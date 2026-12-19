import sharp from 'sharp'
import {p,l,g,e,tr,grad,rep,R,pick,rnd,tree,bridge,print,exportSVG} from './pigment.mjs'
import {scenery,arch,bank} from './shanshui.mjs'
import {woman,man,kneel,silk} from './silk.mjs'
import {lamp} from './figures.mjs'
const ink='#302820',blush='#bb4931',gold='#f3c978',paper='#f8e0b6'
const defs='<defs>'+silk+
grad('stone',[[0,'#e6c7a2'],[.55,'#ac896a'],[1,'#584636']])+
grad('lamp',[[0,'#ffed88'],[.52,'#ee8b36'],[1,'#b3361d']],true)+
grad('sky',[[0,'#ead5b0'],[.52,'#f9e7c9'],[1,'#b89a6d']])+
grad('water',[[0,'#bea385'],[.22,'#78685d'],[.39,'#987a60'],[.69,'#B89A6D'],[1,'#d5b584']])+
grad('lake',[[0,'#f4e3cc'],[.34,'#b3c0b7'],[1,'#fff5e4']])+
grad('sun',[[0,'#e37850'],[1,'#f3b28a',.18]])+
grad('mist',[[0,'#fffaeb'],[.48,'#fcf4e6',.95],[.83,'#fef4df',.4],[1,'#fbefdb',0]],false,true)+
grad('glow',[[0,'#ffdb80',.75],[1,'#ffd278',0]],true)+grad('fall',[[0,'#fff2cf',0],[1,'#ffe7b8',.26]])+
'</defs>'
function mountains(w,base,peak,x0,c,opacity){
 const dots=[],max=w/2
 const height=x=>base-(.95-.83*Math.min(1,Math.abs(x-x0)/max))*peak*(.9+.16*Math.sin(x/89)+.09*Math.cos(x/34)+.03*Math.cos(x/9))
 let r=0,body=''
 for(let i=-80;i<w+80;i+=3){r=r*.93+R(-4,4)
 let y=height(i)+r;dots.push([i,y])
 if(rnd()<.52)body+=l('M'+[i,y]+'q'+[R(-6,5),R(10,25),R(-30,30),R(34,99)],pick([c,'#fff3df']),R(.4,3),R(.18,.45))
 if(rnd()<.44)body+=e(i,y-R(0,6),R(2,5),R(3,7),c,.6)
 }
 let fill=''
 for(let i=0;i<8;i++)fill+=p('M-100 '+base+' L'+dots.map(([x,y])=>[x+R(-6,6),y+i*5+R(-5,5)].join(',')).join(' ')+'L'+(w+90)+' '+base+'Z',c,.22)
 return g(fill+body,'',opacity)
}
function rocks(x,y,s,col='#504339'){
 let d='M-120 0L-75 -51L-20 -64L12 -51L32 -60L91 -38L140 -5L98 5L41 12L-40 7Z'
 return g(p(d,col)+p('M-120 0L-75 -51L-20 -64L12 -51L32 -60L91 -38L33 -41L-5 -27L-55 -35Z','#dfc19b',.42)+
 p('M-75 -51L-30 -31L-20 3L-64 -5L-56 -30L-105 -8M23 -36L8 4L50 0L88 -32L44 -20','#1c2526',.39)+
 rep(35,()=>{let a=R(-70,85),b=R(-36,-14);return l('M'+[a,b]+'l'+[R(-15,10),R(4,19)],pick(['#312c29','#fcdeac']),R(.4,2),R(.12,.5))})+
 rep(20,()=>e(R(-70,42),R(-45,-39),R(1,7),R(1,3),'#283a33',R(.15,.6))),tr(x,y,s))
}
function pagoda(x,y,s,c){
 const roof=p('M-80 0Q-34 0 0 -44Q34 0 80 0Q61 11 36 9L-55 8Z',c)+l('M-91 -12Q-80 6 -37 -10M91 -12Q75 5 34 -12M0 -55V-34',c,3)
 return g(rep(3,i=>g(roof+p('M-45 6H45V43H-45Z',c,.65)+rep(5,j=>l('M'+[j*22-44,0]+'v44',c,4)),tr(0,-i*40,1-i*.15)))+p('M-80 40H80L95 56H-95Z',c),tr(x,y,s))
}
const ripples=(x,y,rx,ry,c='#ffe2a2')=>rep(4,i=>{let a=rx*(1-i*.22),b=ry*(1-i*.22)
 return l('M'+[x-a,y]+'a'+[a,b,0,1,0,2*a,0]+'a'+[a,b,0,1,0,-2*a,0],c,1.2+i*.37,.6+i*.09)+l('M'+[x-a,y+2]+'a'+[a,b,0,0,0,1.68*a,b*.74],'#593c31',1,.56)})
const roots=p('M1174 409Q1140 450 1090 451Q1040 458 1010 497Q978 539 925 541Q986 544 1024 497Q1032 530 1011 571Q1047 530 1033 491Q1088 452 1137 467Q1107 488 1100 528Q1109 494 1178 471L1203 442Z','#5c3c2b')+
l('M1155 421Q1115 468 1161 520L1163 562M1137 457Q1096 474 1067 529L1042 557M1108 486L1101 511L1065 562L1072 581M984 528Q970 555 923 568M1064 470Q1006 453 974 486T903 514M1011 492Q962 509 964 486','#68402f',3,.83)+l('M991 525L1040 475L1145 442M1040 505L1026 540M1126 485L1151 461','#dbc197',1.6)
const birds=(x,y,s)=>g(rep(8,i=>{let t=R(0,130);return g(p('M-18 -6Q-3 -6 0 0Q8 -5 19 -1Q7 -2 0 5Q-6 -3 -18 -6Z','#4d3b30'),tr(t,Math.sin(t/37)*41+R(-24,24),R(.32,1),R(-20,18)),.69)}),tr(x,y,s))
function petals(x,y,w,h,num,sz=1){
 return rep(num,()=>e(R(x,x+w),R(y,y+h),R(2,6)*sz,R(1.1,2.6)*sz,pick(['#b03125','#db6244','#e0a282','#fff0ce']),R(.55,1),R(-50,50)))
}
const strokes=(w,b,h,num,scale=1)=>rep(num,()=>{let x=R(0,w),y=R(b,h),a=R(10,160)*scale;return p('M'+[x,y]+'q'+[a*.35,R(-3,3),a,R(-1,1)]+'q'+[-a*.45,R(-.7,4),-a,0],pick(['#fff2ce','#fffee6','#715c46','#74685d']),R(.09,.74))})
const shadow=(x,y,w,h,c,n=180)=>rep(n,()=>{const v=rnd(),u=R(-1,1)*w*(1-.45*v)
 return e(x+u,y+h*v,R(3,w*.28),R(.4,3.6),c,R(.05,.47)*(1-v),R(-2,2))})
const boat=g(p('M-84 -12Q-47 0 77 -7L94 -11L73 1Q12 4 -62 1Z',ink)+p('M-26 -5Q-35 -34 -11 -33H28Q46 -29 40 -5Z','#997d5f')+e(-18,-18,10,14,ink)+l('M-52 -8L-45 -43L-40 -17M-76 8L-27 -30',ink,3)+e(-45,-49,4,5,ink)+p('M-55 -48L-46 -55L-33 -48Z',ink),tr(896,660,.78))
const fiber=(w,h,n)=>rep(n,()=>l('M'+[R(0,w),R(0,h)]+'l'+[R(-15,15),R(-10,10)],pick(['#594a37','#fff8dc']),R(.3,1.1),R(.07,.3)))
const base=(w,home=false)=>{
 let b=home?558:369
 return defs+p('M0 0H'+w+'V900H0Z',home?'#fcf3e3':'url(#sky)')+
 e(home?1213:680,home?282:139,home?146:90,home?146:90,'url(#sun)',home?.97:.65)+
 mountains(w,b,home?255:188,w*.4,home?'#ac9990':'#927959',.35)+mountains(w,b,home?368:284,w*.95,home?'#82908e':'#6a6452',.38)+
 mountains(w,b,home?252:151,w*.83,home?'#5e7778':'#645546',.35)+
 g(pagoda(w*.89,b-132,.72,'#58493c')+pagoda(w*.85,b-76,.42,'#695442'),'',.47)+
 mountains(w,b,home?213:128,w*.92,home?'#525f62':'#645548',.46)+
 mountains(w,b,home?119:85,w*.23,home?'#677975':'#756147',.55)+
 rep(95,()=>e(R(0,w),R(b-148,b),R(60,470),R(1,16),'#fff3d9',R(.03,.29)))+
 scenery(home)+p('M0 '+b+'H'+w+'V900H0Z',home?'url(#lake)':'url(#water)')+strokes(w,b,766,490)+
 shadow(w*.49,b+8,w*.42,200,'#4d453d',320)
}
function lantern(x,y,k){return l('M'+[x,y-115*k]+'v'+65*k,'#382a1f',2*k)+e(x,y,113*k,113*k,'url(#glow)')+g(lamp,tr(x,y,k))}
function scroll(){
 return base(1600)+birds(846,94,.86)+
 g(tree(1530,316,3.86,138,23,5,1,'#61442d',true),'',.67)+
 g(tree(185,370,-.97,127,16,6,.7,'#58493c',true),'',.58)+
 g(arch(119,-6,1400,380,false),'translate(0 756) scale(1 -1)',.14)+
 arch(119,-6,1400,380,false)+shadow(535,375,74,170,ink)+shadow(1141,371,65,110,ink)+
 p('M1064 412Q1175 344 1448 327L1600 293V428Q1465 397 1236 466L1102 451Z','#5a4636')+
 bank(1198,435,.64)+bank(1530,411,.99)+
 g(tree(1146,425,-1.87,61,13,5,.4,'#42342b',true),'',.88)+
 g(roots,'',.84)+strokes(1600,461,605,200,.47)+
 g(man,tr(1474,109,.71))+shadow(1480,400,54,158,paper)+
 shadow(1315,413,28,202,'#fdba46',380)+rep(29,()=>e(R(1280,1322),R(420,578),R(3,25),R(.65,2.1),'#ffdb80',R(.33,.93)))+
 l('M1265 286L1274 208L1341 208L1352 197','#33231d',8)+l('M1271 251L1315 206','#39281e',5)+lantern(1319,315,.94)+
 p('M0 280Q196 316 297 487L338 546Q192 627 0 646Z','#5e503c')+
 bank(75,592,1.04)+bank(-65,628,.88)+
 g(tree(-80,473,-1.39,132,45,5,.65),'',.99)+tree(-37,53,-.06,126,18,6,.6)+tree(-44,156,-.71,98,14,5,.66)+
 g(kneel,tr(176,301,.92))+
 petals(0,164,460,391,46)+petals(383,437,950,184,55,.68)+
 ripples(348,540,60,18)+e(348,538,5,4,'#593f2e')+e(347,537,4,2,'#fbe3bb')+e(332,519,2,5,paper,1,-38)+e(358,527,2,4,paper,1,29)+
 ripples(534,525,119,30)+ripples(680,504,107,29,'#edd1c1')+
 p('M0 600H1600V900H0Z','url(#fall)')+fiber(1600,900,2000)
}
function garden(){
 return base(1800,true)+birds(955,221,.96)+
 g(tree(1705,496,-2.43,166,30,6,.72,'#624b45',true),'',.74)+
 g(tree(707,545,-1.58,105,26,6,1.25,'#584136'),' ',.69)+
 g(arch(635,164,1170,405,true),'translate(0 1138) scale(1 -1)',.19)+
 arch(635,164,1170,405,true)+
 g(woman,tr(1153,171,.60))+g(man,tr(1276,146,.666))+
 shadow(1145,573,36,145,blush,110)+shadow(1284,571,40,146,paper,130)+
 shadow(870,564,91,145,ink)+shadow(1578,564,81,153,ink)+
 bank(531,576,1.08)+
 bank(1760,586,1.22)+
 tree(1954,545,-1.9,236,54,5,1)+tree(1950,92,3.33,159,27,6,1.35)+tree(1948,33,2.49,145,30,5,1.4)+
 petals(1327,134,485,503,64)+petals(657,571,1064,149,102,.72)+
 ripples(1214,642,151,22,'#fff5ce')+ripples(1440,671,107,14,'#f8d2ac')+g(boat,'',.77)+shadow(891,668,56,36,ink,40)+
 p('M0 0H1030V900H0Z','url(#mist)')+p('M0 720H1800V900H0Z','url(#fall)',.45)+fiber(1800,900,1430)
}
await print('together',1600,900,scroll(),1.5,1.13)
await print('garden',1800,900,garden(),1.43,.66)
for(const [n,x,y] of [['a',1515,150],['b',1720,117]])await sharp('public/art/garden.webp').extract({left:x,top:y,width:230,height:230}).resize(128).webp({quality:96}).toFile('public/art/'+n+'.webp')
await print('paper',512,512,p('M0 0H512V512H0Z','#efdab3')+fiber(512,512,2700),1,1.52)
exportSVG('deng',defs+g(tree(172,6,3,40,5,3,1.2),'',.87)+g(lamp,tr(91,43,.63))+l('M91 0V14',ink,1.5)+petals(27,33,122,58,10,.53))
exportSVG('luo',defs+g(tree(-3,0,.22,44,6,4,3),'',.89)+ripples(94,81,69,14,'#ba7e48')+e(95,71,9,7,ink)+petals(65,19,80,60,16,.65))
exportSVG('gen',g(roots,'translate(-444 -188) scale(.5)')+g(tree(142,33,-2.89,32,7,4,3),'',.84))
exportSVG('chao',defs+g(bridge(14,-4,149,55),'')+ripples(71,81,42,8,'#d89856')+ripples(115,72,38,9,'#bd6348')+petals(24,32,114,56,12,.52))

