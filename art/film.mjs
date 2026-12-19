// The screen segment is an unmodified recording of our own demonstration. The
// prologue, water scene and coda use the live character rig and original score.
// Run on Node 24 with the project fonts present. See README for commands.
import fs from 'node:fs'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {createCanvas,loadImage,GlobalFonts,ImageData} from '@napi-rs/canvas'
import {Resvg} from '@resvg/resvg-js'
import {definitions,motion,impact,approachTime} from '../src/scene.ts'
const exe=process.env.FFMPEG_PATH||'ffmpeg'
const capture='release/桃花共读-四牌动效实录.mp4'
const dir='.engine/rushes/'
fs.mkdirSync(dir,{recursive:true})
for (const family of ['brush','song']) {
 const font=['.engine/'+family+'.ttf','art/fonts/'+family+'.ttf','public/art/'+family+'.woff2'].find(p=>fs.existsSync(p))
 if(!GlobalFonts.registerFromPath(font,family))throw Error('请先生成字体。')
}
const [paper,garden,lake,table,emblems,mark]=await Promise.all(['art/paper.webp','art/garden.webp','art/lake.webp','art/table.webp','art/emblems.webp','mark.svg'].map(k=>loadImage('public/'+k)))
const {PI,sin,cos,round,max,min}=Math
const w=1672,h=941,W=1920,H=1080,fps=25
const main=createCanvas(W,H),c=main.getContext('2d')
const layer=createCanvas(w,h),ink=layer.getContext('2d')
c.scale(W/w,H/h)
c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
const clamp=x=>min(1,max(0,x))
function smooth(x){const v=clamp(x);return v*v*(3-2*v)}
function fade(t,start,duration){return smooth((t-start)/duration)}
function withAlpha(a,draw){if(a<=0)return;c.save();c.globalAlpha*=clamp(a);draw();c.restore()}
function pen(color,weight=1){c.strokeStyle=color;c.lineWidth=weight}
function rule(x,y,toX,toY,color,weight=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(toX,toY);pen(color,weight);c.stroke()
}
function word(s,x,y,size,fill='#3f241b',font='song',spacing=0,align='center'){
 c.save()
 c.fillStyle=fill;c.textBaseline='middle';c.font=size+'px '+font+',song,serif'
 c.textAlign='left'
 const letters=[...s],widths=letters.map(g=>c.measureText(g).width)
 const width=widths.reduce((a,b)=>a+b,0)+spacing*(letters.length-1)
 if(align==='center')x-=width/2
 if(align==='right')x-=width
 letters.forEach((g,i)=>{c.fillText(g,x,y);x+=widths[i]+spacing})
 c.restore()
}
function disc(x,y,r,color){
 c.beginPath();c.fillStyle=color;c.arc(x,y,r,0,PI*2);c.fill()
}
function ellipse(x,y,rx,ry,color,weight){
 if(rx<=0||ry<=0)return
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*PI);pen(color,weight);c.stroke()
}
function glow(x,y,rx,ry,inside='#ffeba2',out='#ffb24300'){
 c.save();c.translate(x,y);c.scale(1,ry/rx)
 const g=c.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,inside);g.addColorStop(1,out)
 disc(0,0,rx,g);c.restore()
}
function coast(a,b,t){
 const g=c.createLinearGradient(0,a,0,b)
 t.forEach(([n,k])=>g.addColorStop(n,k))
 c.fillStyle=g;c.fillRect(0,a,w,b-a)
}
function petals(t,num=6){
 for(let i=0;i<num;i++){
  const f=(i*.262+t*.148)%1
  c.save()
  c.translate(i*355-112+f*248+44*sin(i*2.103+f*5),-47+f*h*.92)
  c.rotate(6*f+i*12.6);c.scale(1.25+s(i),.97+.55*sin(f*9.86+i))
  c.globalAlpha*=.87*fade(f,0,.13)*(1-fade(f,.69,.31))
  c.beginPath();c.moveTo(-11,-1);c.bezierCurveTo(-7,-4,-2,-10,4,-4)
  c.quadraticCurveTo(11,-4,13,3);c.quadraticCurveTo(-2,8,-11,-1)
  c.fillStyle=i%2?'#c44b39':'#e57c5c';c.fill()
  rule(-9,-1,4,1,'#ffd2a6',.8);c.restore()
 }
 function s(i){return .23*(i%3)}
}
function drawScene(act,time,clock,target,cast=false){
 c.drawImage(lake,0,0,w,h)
 const code='<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941" viewBox="0 0 1672 941">'+definitions+motion(act,time,clock,target,cast)+'</svg>'
 const raw=new Resvg(code).render().pixels
 // resvg returns premultiplied RGBA, while ImageData takes straight alpha.
 for(let i=3;i<raw.length;i+=4){
  if(raw[i]&&raw[i]!==255){
   const k=255/raw[i]
   raw[i-3]=min(255,round(raw[i-3]*k))
   raw[i-2]=min(255,round(raw[i-2]*k))
   raw[i-1]=min(255,round(raw[i-1]*k))
  }
 }
 ink.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),w,h),0,0)
 c.drawImage(layer,0,0)
 c.save();c.globalCompositeOperation='multiply';c.globalAlpha=.12
 c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(0,0,w,h);c.restore()
}
function whitePage(){
 c.fillStyle='#f9e4bc';c.fillRect(0,0,w,h)
 withAlpha(.55,()=>{c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(0,0,w,h)})
 glow(836,372,1040,650,'#fff7e5aa','#ffdfad03')
}
function title(t){
 whitePage()
 const a=fade(t,0,.65),b=fade(t,1.5,.58),last=fade(t,3.35,.64)
 withAlpha(.19,()=>petals(t,10))
 for(let i=0;i<4;i++){
  const f=(t*.125+i*.25)%1
  withAlpha(.46*sin(f*PI),()=>{
   ellipse(365,508,65+f*622,17+f*175,'#b38154',1)
   ellipse(1368,434,65+f*700,17+f*188,'#c68159',1)
  })
 }
 withAlpha(a,()=>{
  c.drawImage(mark,799,120,74,74)
  word('晚饭改到周日？',750,340+20*(1-a),67,'#48261d','song',5)
  rule(429,410,429+a*634,410,'#a975455e')
 })
 withAlpha(b,()=>{
  word('都行。',1003,513+16*(1-b),101,'#a13423','brush',8)
 })
 withAlpha(last,()=>{
  word('你收到一句「都行」，会觉得对方真的不在意吗？',836,737,34,'#59321e','song',2)
  rule(770,829,902,829,'#a9342588',1.6)
 })
}
function hero(t){
 c.fillStyle='#f5dfbb';c.fillRect(0,0,w,h)
 c.save();c.translate(1150,410);let z=.985+.019*smooth(t/3)
 c.scale(z,z);c.translate(-1150,-410)
 c.drawImage(garden,-91,-3,1894,947);c.restore()
 glow(1241,412,92+10*sin(t*1.8),83,'#ffcf5652')
 petals(t+.6,6)
 const k=fade(t,.23,.9)
 withAlpha(k,()=>{
  c.drawImage(mark,156,227,78,78)
  word('灵语桥',143,437+24*(1-k),157,'#3d2119','brush',14,'left')
  rule(158,556,158+395*k,556,'#b37749',1.35)
  disc(557,556,4,'#a53320')
 })
 withAlpha(fade(t,.96,.86),()=>{
  word('先读懂自己，再读懂彼此。',155,626,35,'#832d21','song',1.4,'left')
 })
}
function tabletop(t){
 const width=table.width/2,height=table.height/2
 const place=i=>c.drawImage(table,i%2*width,(i>1?height:0),width,height,0,0,w,h)
 const tea=fade(t,1.15,.72),light=fade(t,2.45,1.06)
 c.save()
 const scale=1.035+smooth(t/5.8)*.027
 c.translate(836,441);c.scale(scale,scale);c.translate(-836,-441)
 place(0)
 withAlpha(tea,()=>place(2));withAlpha(light,()=>place(3))
 withAlpha(.33*light,()=>{glow(525,706,244+5*sin(t*3),260,'#ffdc57a9','#ff851500')})
 withAlpha(tea,()=>{
  for(let i=0;i<4;i++){
   const f=(t*.38+i*.21)%1
   c.save();c.translate(1101+i*5+5*sin(t*3),743-156*f)
   c.beginPath();c.moveTo(0,30);c.bezierCurveTo(9,1,-40,-4,-17,-42)
   c.globalAlpha*=.3*sin(PI*f)
   pen('#fff2d4',1.6+i*.83);c.stroke();c.restore()
  }
 })
 c.restore()
}
function listen(t){
 drawScene(1,t,t+.28)
 coast(625,941,[[0,'#efcb9100'],[.46,'#f9ddb1b2'],[1,'#f8dfb7ef']])
 const a=fade(t,.37,.72)
 withAlpha(a,()=>{
  const groups=[[436,'小满','我回了句「都行」，其实有点失落。','#943120'],[1236,'云舟','我也想见你，想把周日整个晚上留给你。','#36514b']]
  for(const [x,label,s,color] of groups){
   word(label,x,744,32,color,'song',6)
   for(const side of [-1,1])rule(x+side*65,744,x+side*128,744,'#92592d75',1)
   word(s,x,830+15*(1-a),33,'#3d2319','song',.6)
  }
 })
}
function spread(){
 c.drawImage(emblems,0,0,w,h)
 const a=['落子','听潮','寻根','结灯'],b=['发生了什么','看看两岸','回看自己','留一句话']
 a.forEach((label,i)=>{
  const x=w*(i+.5)/4
  if(i)rule(w*i/4,0,w*i/4,h,'#673c1c85',1)
  word(label,x,734,89,'#392018','brush',11)
  word(b[i],x,833,29,'#714128','song',4)
 })
}
function still(name,fn){
 fn()
 fs.writeFileSync('release/'+name+'.jpg',main.toBuffer('image/jpeg',95))
}
still('听潮-两岸各一句',()=>listen(1.39))
still('桃花共读-横卷',spread)
still('灵语桥-题图',()=>hero(3.2))


const cmd=(args,opts={})=>{
 const p=spawnSync(exe,['-v','error','-nostdin',...args],{windowsHide:true,maxBuffer:16*1024*1024,...opts})
 if(p.status!==0)throw p.error||Error(p.stderr?.toString()||'ffmpeg')
 return p.stdout
}
const frame=sec=>loadImage(cmd(['-ss',''+sec,'-i',capture,'-frames:v','1','-c:v','png','-f','image2pipe','pipe:1']))
const [quartet,meeting,last]=await Promise.all([frame(.04),frame(13.04),frame(27.16)])
const point={x:610,y:565}
const hit=impact(point),startWalk=5.72,toss=11.08
const show=(img,a=1)=>withAlpha(a,()=>c.drawImage(img,0,0,w,h))
function opening(t){
 if(t<6.42)title(t)
 if(t<startWalk)return
 const end=t-toss
 const walk=t-startWalk
 const scale=1+2.5*Math.pow(fade(end,hit+.13,1),3)
 const pose=walk<approachTime?walk-approachTime:end<=0?0:end
 withAlpha(fade(walk,0,.68),()=>{
  c.translate(point.x,point.y);c.scale(scale,scale);c.translate(-point.x,-point.y)
  drawScene(0,pose,walk,point,true)
  const showHint=fade(t,9.26,.53)*(1-fade(t,10.98,.32))
  withAlpha(showHint,()=>{
   c.fillStyle='#902f1fee';c.beginPath();c.roundRect(632,768,408,82,41);c.fill()
   pen('#f2bb7ec9',1.4);c.beginPath();c.roundRect(637,773,398,72,36);c.stroke()
   word('轻点水面，落下石子',836,809,29,'#fff2d6','song',2)
  })
  const touch=fade(t,10.5,.35)*(1-fade(t,11.08,.29))
  withAlpha(touch,()=>{
   disc(point.x,point.y,7,'#fff3c5')
   ellipse(point.x,point.y,42+touch*7,12+touch*2,'#ffe8aa',2.2)
   ellipse(point.x,point.y,64+touch*5,19+touch*2,'#ffeac680',1.4)
  })
 })
 show(quartet,fade(end,hit+.65,.56))
}
function interlude(t){
 listen(t)
 show(meeting,(1-fade(t,0,.43))+fade(t,5.05,.48))
}
function ending(t){
 tabletop(t)
 show(last,1-fade(t,.16,.85))
 withAlpha(fade(t,4.68,.98),()=>hero(t-4.7))
}
const pieces=[['opening',opening,360,[1,2.6,5,7.4,10.8,11.44,11.76,12.45,13.2]],
 ['reading',interlude,139,[1.45,4.3]],['end',ending,228,[1.95,4.24,7.4]]]
const args=process.argv.slice(2)
for(const [name,draw,n,samples] of pieces){
 if(args.includes('--preview'))for(const sec of samples){
  draw(sec);fs.writeFileSync(dir+name+sec+'.jpg',main.toBuffer('image/jpeg',95))
 }
 if(!args.includes('--render'))continue
 const target=dir+name+'.mp4'
 console.time(name)
 const proc=spawn(exe,['-v','error','-nostdin','-f','rawvideo','-pixel_format','rgba','-video_size',W+'x'+H,'-framerate',''+fps,'-i','pipe:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1','-c:v','libx264','-crf','13','-threads','5','-preset','veryfast','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-y',target],{windowsHide:true,stdio:['pipe','ignore','inherit']})
 const done=once(proc,'close')
 for(let i=0;i<n;i++){
  draw(i/fps)
  if(!proc.stdin.write(Buffer.from(main.data())))await once(proc.stdin,'drain')
 }
 proc.stdin.end()
 if((await done)[0])throw Error(name)
 console.timeEnd(name)
}
if(args.includes('--mix')){
 // Preserve the cadence of the four interactions. Extend the privacy hand-off
 // by 1.2 seconds, and cut to the two shores after both people confirm.
 const split='[1:v]scale=1920:1080:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709,setsar=1,format=yuv420p,split=3[A][B][C];'
 const filter=split+
 '[A]trim=start_frame=0:end_frame=139,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=30[a];'+
 '[B]trim=start_frame=139:end_frame=326,setpts=PTS-STARTPTS[b];'+
 '[C]trim=start_frame=326:end_frame=681,setpts=PTS-STARTPTS[c];'+
 '[0:v][a][b][2:v][c][3:v]concat=n=6:v=1:a=0,fps=25,format=yuv420p[v]'
 cmd(['-i',dir+'opening.mp4','-i',capture,'-i',dir+'reading.mp4','-i',dir+'end.mp4','-i',dir+'mix.wav','-filter_complex',filter,
 '-map','[v]','-map','4:a','-metadata','title=灵语桥 · 桃花共读','-metadata','comment=界面交互实录与同源动画分镜剪辑。配乐《桥上听雨》。',
 '-c:v','libx264','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-crf','16','-threads','6','-preset','fast','-c:a','aac','-b:a','192k','-movflags','+faststart','-y','release/桃花共读-横屏演示.mp4'])
}

