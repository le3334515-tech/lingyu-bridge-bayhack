import {compose} from './score'
import {media} from './media'
export type SceneCue='stone'|'near'|'far'|'meet'|'root'|'lit'|'tide'
type Cue=SceneCue|'step'|'paper'|'reveal'|'touch'|'mail'
let ctx:AudioContext|undefined
let song:GainNode,fx:GainNode,ducking:GainNode,space:ConvolverNode
let songBuffer:AudioBuffer|undefined,stone:AudioBuffer|undefined
let stem:AudioBufferSourceNode|undefined
let on=false,recording=false
let musicLevel=.73,fxLevel=.74
try{
 const saved=localStorage.getItem('lingyu.mix')
 if(saved){const [m,f]=JSON.parse(saved);if(Number.isFinite(m)&&Number.isFinite(f)&&m>=0&&m<=1&&f>=0&&f<=1){musicLevel=m;fxLevel=f}}
}catch{}
export const enabled=()=>on&&!paused&&musicLevel>0
export const volume=()=>[musicLevel,fxLevel]
export function level(m:number,f:number){
 musicLevel=m;fxLevel=f
 if(ctx){song.gain.setTargetAtTime(m*m,ctx.currentTime,.08);fx.gain.setTargetAtTime(recording?0:f*f,ctx.currentTime,.05)}
 try{localStorage.setItem('lingyu.mix',JSON.stringify([m,f]))}catch{}
 changed()
}
function attenuate(v:number,time=.06){
 if(!ctx)return
 const now=ctx.currentTime
 ducking.gain.cancelScheduledValues(now)
 ducking.gain.setTargetAtTime(recording?0:v,now,time)
}
export function duck(isRecording:boolean){
 recording=isRecording
 attenuate(1,isRecording?.008:.11)
 // Silence even the decaying reverb from the preceding card while recording.
 if(ctx){
  fx.gain.cancelScheduledValues(ctx.currentTime)
  fx.gain.setTargetAtTime(isRecording?0:fxLevel**2,ctx.currentTime,isRecording?.005:.09)
 }
}
function pan(node:AudioNode,x:number,amount=.16){
 const a=ctx!
 const pos=a.createStereoPanner?.()??a.createGain()
 if('pan' in pos)pos.pan.value=x
 node.connect(pos).connect(fx)
 const send=a.createGain()
 send.gain.value=amount;pos.connect(send).connect(space)
}
function tone(f:number,wait:number,loud:number,duration:number,x=0,slide=1,metal=false){
 const a=ctx!,start=a.currentTime+wait,body=a.createGain()
 pan(body,x,metal?.3:.15)
 for(const [multiple,intensity] of (metal?[[1,1],[2.013,.2],[2.77,.14],[4.13,.065],[5.27,.026]]:[[1,1],[2.001,.32],[3.004,.125],[5.02,.055]])){
  const o=a.createOscillator(),g=a.createGain()
  const life=duration/Math.sqrt(multiple)
  o.frequency.setValueAtTime(f*multiple*slide,start)
  o.frequency.exponentialRampToValueAtTime(f*multiple,start+min(life*.46,.18))
  g.gain.setValueAtTime(0,start)
  g.gain.linearRampToValueAtTime(loud*intensity,start+.008)
  g.gain.exponentialRampToValueAtTime(.00001,start+life)
  o.connect(g).connect(body);o.start(start);o.stop(start+life+.02)
 }
}
const {min,random}=Math
function rustle(delay:number,duration:number,loud:number,freq:number,x=0){
 const a=ctx!,t=a.currentTime+delay
 const data=a.createBuffer(1,Math.ceil(duration*a.sampleRate),a.sampleRate)
 const samples=data.getChannelData(0)
 for(let i=0;i<samples.length;i++){
  const v=i/samples.length
  samples[i]=(random()*2-1)*Math.min(1,v*18)*Math.exp(-v*5.5)*loud
 }
 const src=a.createBufferSource(),f=a.createBiquadFilter()
 src.buffer=data;f.type='bandpass';f.Q.value=.86
 f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(freq*.35,t+duration)
 src.connect(f);pan(f,x,.08);src.start(t)
}
function water(t:number,x=0,loud=.64){
 const a=ctx!
 if(stone){
  const b=a.createBufferSource(),g=a.createGain()
  b.buffer=stone;g.gain.value=loud
  b.playbackRate.value=1-.08*x
  b.connect(g);pan(g,x,.135);b.start(a.currentTime+t)
  return
 }
 // If the sound was requested before the file loaded, keep the impact on time.
 tone(331,t,.15,.14,x,.91);tone(876,t+.052,.059,.12,x,.85)
 rustle(t,.34,.115,3040,x)
}
// One close wash. A common low swell keeps the water centred on mono speakers.
// The finer foam opens a little later, separately on each side, then recedes.
function tide(x:number){
 const a=ctx!,rate=a.sampleRate,length=Math.round(.95*rate)
 const buffer=a.createBuffer(2,length,rate)
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
 const pole=(hz:number)=>1-Math.exp(-2*Math.PI*hz/rate)
 const low=pole(105),mid=pole(470),edge=pole(2200),soft=pole(980)
 const gain=.48*Math.sqrt(rate/48000)
 let current=0,deep=0,l=0,r=0,foamL=0,foamR=0
 for(let i=0;i<length;i++){
  const u=i/(length-1)
  const rise=min(u/.39,(1-u)/.61)
  const swell=rise*rise*(3-2*rise)
  const crest=swell*u*(1-u)*4
  current+=mid*(random()*2-1-current)
  deep+=low*(current-deep)
  const body=current-deep
  const air=soft+(edge-soft)*crest
  l+=air*(random()*2-1-l);r+=air*(random()*2-1-r)
  foamL+=mid*(l-foamL);foamR+=mid*(r-foamR)
  const drift=(u-.42)*.24
  left[i]=gain*swell*((.88-drift)*body+.32*crest*(l-foamL))
  right[i]=gain*swell*((.88+drift)*body+.32*crest*(r-foamR))
 }
 const src=a.createBufferSource()
 src.buffer=buffer
 pan(src,x*.5,.06)
 src.start(a.currentTime)
}
function shimmer(){
 ;[293.665,440,587.33,880,1174.66].forEach((f,i)=>tone(f,i*.089,.119/(1+i*.45),3.6-i*.18,-.4+i*.2,1.003,true))
}
export function feedback(which:Cue,x=0){
 if(!on||!ctx||document.hidden||recording)return
 if(which==='tide'&&fxLevel>0)tide(x)
 if(which==='stone')water(0,x*.8)
 if(which==='near')water(0,-.52,.44)
 if(which==='far')water(0,.52,.41)
 if(which==='meet')tone(587.33,0,.088,2.4,0,1.001,true)
 if(which==='root')tone(293.66,0,.109,2.4,-.36,1.015)
 if(which==='step'){rustle(0,.24,.147,1020,-.37);tone(117,0,.038,.22,-.4,1.15)}
 if(which==='paper'){rustle(0,.28,.118,2800,-.14);rustle(.083,.19,.052,3560,.22)}
 if(which==='lit'){shimmer();attenuate(.62);ducking.gain.setTargetAtTime(1,ctx.currentTime+.72,.55)}
 if(which==='reveal'){water(0,-.52,.44);water(.15,.52,.41);tone(587.33,.35,.088,2.4,0,1.001,true)}
 if(which==='touch')tone(440*([1,1.3333,1.5][Math.floor(random()*3)]),0,.049,.52,0,1.02)
 if(which==='mail'){tone(880,0,.072,1.42,-.4,1.001,true);tone(587.33,.17,.067,1.93,.35,1.001,true)}
}
export function note(i:number,delay=.06,x=0){
 if(!on||!ctx||document.hidden||recording)return
 if(i===0)water(delay,x*.8)
 if(i===1)feedback('reveal')
 if(i===2){feedback('paper');tone(293.66,.12,.109,2.4,-.36,1.015)}
 if(i===3)feedback('lit')
}
async function loadAudio(a:AudioContext,path:string){
 const src=media(path)
 if(src.startsWith('data:'))return a.decodeAudioData(Uint8Array.from(atob(src.split(',')[1]),x=>x.charCodeAt(0)).buffer)
 const controller=new AbortController()
 const timer=window.setTimeout(()=>controller.abort(),7000)
 try{
  const response=await fetch(src,{signal:controller.signal})
  if(!response.ok)throw Error('Audio unavailable')
  return a.decodeAudioData(await response.arrayBuffer())
 }finally{clearTimeout(timer)}
}
export const songs=[{name:'桥上听雨',for:'认真共读'},{name:'花径初晴',for:'轻松相识'},{name:'一灯两影',for:'结灯依偎'}]
let choice=0,serial=0,paused=false,offset=0,began=0,channel:GainNode|undefined
let previewTimer=0,previewing=false
const imports:File[]=[]
const changed=()=>window.dispatchEvent(new Event('lingyu:music'))
export const soundtrack=()=>({choice,paused,on,previewing,playing:enabled()})
export function addMusic(files:File[]){
 const before=songs.length
 for(const file of files){
  if(!file||file.size===0||file.size>65*1024*1024||!(/^audio\//.test(file.type)||/\.(mp3|aac|wav|m4a|ogg|flac)$/i.test(file.name)))continue
  if(imports.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))continue
  if(imports.length>=12)break
  imports.push(file)
  songs.push({name:file.name.replace(/\.[^.]+$/,'').slice(0,60)||'本机歌曲',for:'本机导入'})
 }
 changed()
 return songs.length-before
}
function fadeOut(){
 const playing=stem
 if(playing&&ctx){
  const now=ctx.currentTime
  offset=(offset+Math.max(0,now-began))%(playing.buffer?.duration||1)
  channel?.gain.setTargetAtTime(0,now,.067)
  playing.stop?.(now+.37)
 }
 stem=undefined;channel=undefined
}
export function pauseScore(){
 serial++;clearTimeout(previewTimer);previewing=false
 fadeOut();paused=true;changed()
}
export function chooseScore(index:number,preview=false){
 if(!songs[index])return
 const a=ctx||setup()
 if(musicLevel===0)level(.73,fxLevel)
 clearTimeout(previewTimer);previewing=preview
 fadeOut()
 if(index!==choice||preview)offset=0
 choice=index;paused=false;on=true;attenuate(1)
 void playScore(a);changed()
}
export function forgetMusic(){
 if(choice>=3){pauseScore();choice=0;offset=0}
 imports.length=0;songs.splice(3);changed()
}
async function resumeAudio(a:AudioContext){
 let timer=0
 try{
  // Call resume directly in the click handler, before fetching the score.
  await Promise.race([a.resume(),new Promise<never>((_,reject)=>{
   timer=window.setTimeout(()=>reject(Error('Audio suspended')),3000)
  })])
 }finally{clearTimeout(timer)}
}
function playbackIssue(){
 music(false)
 window.dispatchEvent(new CustomEvent('lingyu:audio-issue'))
}
async function playScore(a:AudioContext){
 const ticket=++serial,index=choice
 try{
  await resumeAudio(a)
  if(ticket!==serial||!on||a!==ctx)return
  let buffer:AudioBuffer
  if(index===0){
   try{
    songBuffer??=await loadAudio(a,'./sound/river.mp3')
    buffer=songBuffer
   }catch{
    if(ticket!==serial||!on||a!==ctx)return
    // The second piece is synthesized locally and needs no network or MP3 decoder.
    choice=1;offset=0;buffer=compose(a,false);changed()
   }
  }else if(index<=2){
   await new Promise(resolve=>setTimeout(resolve,18))
   if(ticket!==serial||!on||a!==ctx)return
   buffer=compose(a,index===2)
  }else buffer=await a.decodeAudioData(await imports[index-3].arrayBuffer())
  if(!on||a!==ctx||stem||paused||ticket!==serial)return
  stem=a.createBufferSource();stem.loop=true;stem.buffer=buffer
  channel=a.createGain();channel.gain.setValueAtTime(.0001,a.currentTime)
  channel.gain.setTargetAtTime(index>=3?.68:1,a.currentTime,.115)
  stem.connect(channel).connect(song);began=a.currentTime;stem.start(0,offset)
  if(previewing)previewTimer=window.setTimeout(()=>{if(ticket===serial)pauseScore()},12000)
 }catch{
  if(a!==ctx||ticket!==serial)return
  playbackIssue()
 }
}

function setup(){
 const Audio=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
 const a=new Audio()
 const master=a.createDynamicsCompressor()
 master.threshold.value=-9;master.ratio.value=5;master.knee.value=6;master.attack.value=.004;master.release.value=.28;master.connect(a.destination)
 song=a.createGain();fx=a.createGain();ducking=a.createGain()
 song.connect(ducking).connect(master);fx.connect(master)
 song.gain.value=musicLevel**2;fx.gain.value=recording?0:fxLevel**2
 space=a.createConvolver()
 const ir=a.createBuffer(2,Math.round(a.sampleRate*1.74),a.sampleRate)
 for(let ch=0;ch<2;ch++){
  const s=ir.getChannelData(ch)
  for(let i=0;i<s.length;i++)s[i]=(random()*2-1)*Math.exp(-i/s.length*6.8)
 }
 space.buffer=ir;space.connect(fx)
 if(!stone)void loadAudio(a,'./sound/stone.wav').then(b=>stone=b).catch(()=>{})
 ctx=a
 return a
}
export function music(play:boolean){
 if(!play){
  clearTimeout(previewTimer);serial++;previewing=false;fadeOut();on=false
  if(ctx){
   const old=ctx
   attenuate(0,.05);fx.gain.setTargetAtTime(0,old.currentTime,.03)
   setTimeout(()=>void old.close().catch(()=>{}),240)
   ctx=undefined;stem=undefined
  }
 }else{
  chooseScore(choice)
  feedback('mail')
  return
 }
 changed()
}
document.addEventListener('visibilitychange',()=>{
 if(!ctx||!on)return
 if(document.hidden)void ctx.suspend().catch(()=>{})
 else {
  const a=ctx,ticket=serial
  void resumeAudio(a).catch(()=>{if(a===ctx&&ticket===serial&&!document.hidden)playbackIssue()})
 }
})

