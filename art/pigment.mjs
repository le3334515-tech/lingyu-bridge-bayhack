import sharp from 'sharp'
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
let seed=47293
export const rnd=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296
export const R=(a,b)=>a+rnd()*(b-a)
export const pick=v=>v[Math.floor(rnd()*v.length)]
export const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const fmt=x=>Number(x.toFixed(2))
export const p=(d,c,a=1,s='')=>'<path d="'+d+'" fill="'+c+'" opacity="'+fmt(a)+'" '+s+'/>'
export const l=(d,c,w=1,a=1)=>p(d,'none',a,'stroke="'+c+'" stroke-width="'+fmt(w)+'" stroke-linecap="round" stroke-linejoin="round"')
export const e=(x,y,w,h,c,a=1,r=0)=>'<ellipse transform="translate('+fmt(x)+' '+fmt(y)+') rotate('+fmt(r)+')" rx="'+fmt(w)+'" ry="'+fmt(h)+'" fill="'+c+'" opacity="'+fmt(a)+'"/>'
export const g=(body,t='',a=1)=>'<g opacity="'+fmt(a)+'" transform="'+t+'">'+body+'</g>'
export const tr=(x,y,k=1,r=0)=>'translate('+fmt(x)+' '+fmt(y)+') rotate('+fmt(r)+') scale('+fmt(k)+')'
export const svg=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'
export function exportSVG(name,body){writeFileSync('public/art/'+name+'.svg',svg(180,110,body))}
export async function print(name,w,h,content,scale=1.3,power=1){
 const img=new Resvg(svg(w,h,content),{fitTo:{mode:'zoom',value:scale}}).render()
 const {width:W,height:H}=img
 const pix=await sharp(img.asPng()).blur(name==='together'?1.05:.73).raw().ensureAlpha().toBuffer()
 const base=sharp('art/xuan.png').greyscale()
 const ink=await base.clone().raw().toBuffer(),tone=await base.clone().blur(8).raw().toBuffer()
 const paper=new Float32Array(W*H)
 for(const [freq,amp] of [[3,5],[12,4],[34,5],[80,6],[200,5]]){
 const cols=Math.ceil(W/freq)+1, rows=Math.ceil(H/freq)+1
 const data=Float32Array.from({length:cols*rows},()=>rnd()-.5)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const ix=(x/freq)|0,iy=(y/freq)|0,u=x/freq-ix,v=y/freq-iy,o=iy*cols+ix
 paper[y*W+x]+=amp*((1-v)*((1-u)*data[o]+u*data[o+1])+v*((1-u)*data[o+cols]+u*data[o+cols+1]))
 }}
 const buf=Buffer.alloc(W*H*3)
 for(let n=0;n<W*H;n++){
 let off=(R(-1.1,1.1)+.095*paper[n])|0, pos=n+off
 if(pos<0||pos>=W*H)pos=n
 const x=n%W,y=Math.floor(n/W),ix=x%292,iy=y%688
 const uv=(ix<146?ix:291-ix)+(iy<344?iy:687-iy)*146
 const wash=power*(paper[n]+(rnd()+rnd()-1)*8+(ink[uv]-tone[uv])*.93)
 for(let c=0;c<3;c++)buf[3*n+c]=Math.min(255,Math.max(0,pix[4*pos+c]+wash))
 }
 await sharp(buf,{raw:{width:W,height:H,channels:3}}).webp({quality:92}).toFile('public/art/'+name+'.webp')
}
export function grad(id,stops,rad=false,horizontal=false){
 const tag=rad?'radialGradient':'linearGradient'
 return '<'+tag+' id="'+id+'" '+(rad?'':(horizontal?'':'x2="0" y2="1"'))+'>'+stops.map(([o,c,a=1])=>'<stop offset="'+o+'" stop-color="'+c+'" stop-opacity="'+a+'"/>').join('')+'</'+tag+'>'
}
export function tree(seedX,seedY,a,len,width,n,density=1,color='#342522',pale=false){
 let branches='',flowers=''
 function branch(x,y,angle,L,w,depth){
 const theta=angle+R(-.18,.18), nextX=x+Math.cos(theta)*L,nextY=y+Math.sin(theta)*L,midX=(x+nextX)*.5+R(-.13,.13)*L, midY=(y+nextY)*.5+R(-.13,.13)*L
 const xw=w*Math.sin(theta)*.55, yw=-w*Math.cos(theta)*.55
 branches+=p('M'+[x-xw,y-yw]+' L'+[midX-xw*.8,midY-yw*.8]+' '+[nextX-xw*.4,nextY-yw*.4]+' '+[nextX+xw*.4,nextY+yw*.4]+' '+[midX+xw,midY+yw]+' '+[x+xw,y+yw]+'Z',color,R(.74,1))
 if(w>6)branches+=rep(6,()=>{let q=R(-1,1);return l('M'+[x+xw*q,y+yw*q]+' Q'+[midX+xw*q,midY+yw*q]+' '+[nextX+xw*q*.45,nextY+yw*q*.45],pick(['#bc9361','#100f10']),R(.4,2.2),R(.15,.7))})
 if(depth<3){
 const near=w>1.4||depth===1, f=(near?6.4:4.8)*Math.min(1,len/143)
 flowers+=rep(Math.ceil(R(1,6)*density),()=>{
 let fx=nextX+R(-2.5,2.5)*f,fy=nextY+R(-2,2)*f, s=f*R(.42,1.25), c=pick(pale?['#ffefd5','#eed2b7','#d9957d','#f4dac1']:['#9e3128','#b53e30','#df7157','#a3251b','#cd4a38','#e58c75','#f6b596','#f5d7b4'])
 let angle=R(0,6)
 if(rnd()<.5)return e(fx,fy,s,s*.65,c,R(.55,1),R(0,180))
 return rep(5,i=>{let t=i*1.257+angle;return e(fx+Math.cos(t)*s*.67,fy+Math.sin(t)*s*.67,s*.73,s*.55,c,R(.73,1),t*57.3)})+e(fx,fy,s*.32,s*.32,'#8a3920',.75)+e(fx+1,fy-1,s*.15,s*.18,'#ffe9a0')})
 }
 if(depth>0){
 branch(nextX,nextY,theta+R(-.38,.38),L*R(.65,.91),w*.68,depth-1)
 branch(nextX,nextY,theta+pick([1,-1])*R(.38,1.13),L*R(.46,.83),w*.52,depth-1)
 if(depth>2&&rnd()<.66)branch(midX,midY,theta+pick([1,-1])*R(.4,1.1),L*.55,w*.44,depth-2)
 }}
 branch(seedX,seedY,a,len,width,n)
 return branches+flowers
}
export function bridge(x,y,W,H){
 // stone voussoirs below two lacquered rails
 let shape='',bars='',posts='',tiles=''
 const arch=(x,base,r,h)=>base-Math.sqrt(Math.max(0,1-((x-600)/r)**2))*h
 const deck=x=>arch(x,410,774,235)
 const span=(a,b,fn,n=84)=>Array.from({length:n+1},(_,i)=>{const x=a+(b-a)*i/n;return [fmt(x),fmt(fn(x))].join(' ')}).join(' L')
 const bottom=x=>arch(x,274,346,55)
 const main='M'+span(0,1200,deck)+' L1200 274 L'+span(1200,0,bottom)+' Z'
 shape+=p('M0 273L254 273A346 55 0 0 1 946 273H1200V283H933A317 52 0 0 0 299 283H0Z','#302a25',.94)
 shape+=p(main,'url(#stone)')
 for(let i=0;i<17;i++){
 let x1=254+692*(.5-.5*Math.cos(i/17*Math.PI)),x2=254+692*(.5-.5*Math.cos((i+1)/17*Math.PI))
 shape+=p('M'+span(x1,x2,bottom,9)+'L'+span(x2+(x2-600)*.07,x1+(x1-600)*.07,t=>bottom(600+(t-600)/1.07)-16,9)+'Z',pick(['#594a40','#907360','#be9b77','#736355']),R(.5,.9),'stroke="#45372c" stroke-width="1.4"')
 }
 shape+=l('M'+span(0,1200,bottom),'#3d2c25',3)
 shape+=rep(550,i=>{let x=R(1,1198),y=R(deck(x),bottom(x));return l('M'+[x,y]+'l'+[R(-5,6),R(1,4)],pick(['#453f37','#e4ca9d']),R(.5,1.7),R(.05,.5))})
 for(let s=0;s<2;s++){
 let inset=s?0:20,height=s?0:13,rail=''
 const ink=s?'#39251f':'#774333'
 for(let i=0;i<=24;i++){
 const x=i*50+inset,b=deck(x)-height,hh=i%4?45:56
 posts+=g(p('M-5 3L-4 -'+hh+'h8L5 3Z',ink)+p('M-4 1L-3 -'+hh+'h2L-1 1Z','#da9962',.72)+p('M-7 0h14l-2 -5H-5Z',ink)+e(0,-hh,5,6,ink)+e(-1,-hh-3,3,2,'#cca06a',.78),tr(x,b),s?1:.81)
 }
 for(let off of [15,39])rail+=l('M'+span(inset,1200+inset,x=>deck(x)-height-off),'#441f19',5.3)+l('M'+span(inset,1200+inset,x=>deck(x)-height-off-2),'#c47e4a',1.4)
 bars+=rail
 }
 for(let [off,c,w] of [[7,'#463125',14],[6,'#b28f66',6],[0,'#513c32',3],[-2,'#e3b878',3]]) tiles+=l('M'+span(0,1200,x=>deck(x)-off),c,w)
 return g(shape+tiles+bars+posts,'translate('+x+' '+y+') scale('+(W/1200)+' '+(H/274)+')')
}

