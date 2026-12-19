// Soft plucked notes, generated locally. Start only in response to a user gesture.
let audio:AudioContext|undefined
let timer:number|undefined
function pluck(a:AudioContext, freq:number, delay:number, volume=.065) {
 const t=a.currentTime+delay
 for(const [multiple,strength] of [[1,1],[2,.29],[3,.13],[4.01,.06]]){
  const o=a.createOscillator(),g=a.createGain()
  o.frequency.setValueAtTime(freq*multiple*1.003,t)
  o.frequency.exponentialRampToValueAtTime(freq*multiple,t+.15)
  g.gain.setValueAtTime(.00001,t)
  g.gain.exponentialRampToValueAtTime(strength*volume,t+.018)
  g.gain.exponentialRampToValueAtTime(.00001,t+4.9/Math.sqrt(multiple))
  o.connect(g).connect(a.destination);o.start(t);o.stop(t+5)
 }
}
export function music(play:boolean){
 if(timer!==undefined)clearInterval(timer)
 if(!play){void audio?.close();audio=undefined;return}
 const a=new AudioContext()
 audio=a
 let i=0
 const song=[293.66,440,493.88,440,392,329.63,293.66,220,196,293.66,329.63,440,587.33,493.88,392,329.63]
 function bar(){
  if(document.hidden)return
  pluck(a,song[(i+1)%song.length]*.5,0,.044)
  pluck(a,song[i],.1)
  pluck(a,song[i+1],1.42,.05)
  if(i%4===0) pluck(a,song[i]*2,2.19,.023)
  i=(i+2)%song.length
 }
 bar();timer=window.setInterval(bar,3900)
}
export function note(n:number){if(audio)pluck(audio,[523.25,587.33,659.26,783.99][n],0,.044)}

