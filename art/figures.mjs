import {p,l,g,tr,e,rep} from './pigment.mjs'
const ink='#211e1d',hair='#221d1a',skin='#f4e6ce',cinn='#b6382a',wine='#742522',white='#f3ecdd',gold='#d6a65c'
const f=(d,c,s='#5b3d30',w=.85,a=1)=>p(d,c,a,'stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round"')
export const lamp=p('M-23 -47Q-58 -38 -50 8Q-48 42 -19 48H19Q49 37 50 8Q58 -40 23 -47Z','#a62e20')+
e(0,0,45,49,'url(#lamp)')+rep(7,i=>{let q=(i-3)*9;return l('M'+[q*.62,-46]+'Q'+[q*2.15,0]+' '+[q*.62,46],'#742719',1.2,.8)})+
f('M-23 -52H23V-43H-23ZM-21 44H21V52H-21Z','#412b20')+l('M-22 -45H22M-21 47H21',gold,2)+l('M0 52V75',wine,2)+e(0,64,4.5,6,gold)+p('M-3 70Q-6 89 -8 104Q0 102 9 106L3 70Z',cinn)+l('M0 73V104',gold,1)
