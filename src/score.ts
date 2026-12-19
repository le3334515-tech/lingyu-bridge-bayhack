// Two short cyclic pieces in pentatonic modes. Adjacent notes share a little
// resonance at the loop boundary. All parts use the context's own clock.
export function compose(a:AudioContext,calm:boolean){
 const rate=24000,beat=60/(calm?62:96),length=Math.round(rate*beat*64)
 const audio=a.createBuffer(2,length,rate),left=audio.getChannelData(0),right=audio.getChannelData(1)
 const tau=Math.PI*2
 function place(t:number,key:number,gain:number,pan:number,style:'zither'|'bow'|'bell'='zither',span=2.8){
  const f=440*2**((key-69)/12),offset=Math.round(t*beat*rate),bow=style==='bow',bell=style==='bell'
  const weightL=Math.sqrt((1-pan)/2)*gain,weightR=Math.sqrt((1+pan)/2)*gain
  const attacks=bow?.48:bell?.014:.004,decay=bow?1.5:bell?2.7:4.3
  for(let i=0;i<span*rate;i++){
   const v=i/rate,u=v/span
   const env=Math.min(1,v/attacks)*Math.exp(-decay*u)*Math.min(1,(1-u)*5)
   const phase=tau*f*v+(bow?.13*Math.sin(tau*v*4.7):.19*(1-Math.exp(-v*65)))
   const sample=env*(Math.sin(phase)+(.23*Math.sin(phase*(bell?2.019:2.001))+.105*Math.sin(phase*(bell?3.89:3.004)))*Math.exp(-v*2.5))
   const idx=(offset+i)%length
   left[idx]+=sample*weightL;right[idx]+=sample*weightR
   left[(idx+5359)%length]+=sample*weightR*.106;right[(idx+4193)%length]+=sample*weightL*.124
   const tail=(idx+9847)%length
   left[tail]+=sample*weightR*.047;right[tail]+=sample*weightL*.052
  }
 }
 const phrases=calm?[
  [69,0,0,67,64,0,62,0],[59,62,0,64,67,0,0,0],[71,0,69,0,67,64,0,62],[64,0,0,0,0,0,0,0],
  [62,0,64,67,69,0,0,71],[74,0,0,71,69,0,67,0],[64,0,62,0,59,0,57,0],[62,0,0,0,0,0,0,0]
 ]:[
  [62,64,67,69,0,67,64,0],[69,71,74,71,69,0,0,67],[64,62,64,67,0,69,67,0],[64,0,62,0,59,0,0,0],
  [67,69,71,74,76,0,74,71],[69,0,67,69,71,0,0,64],[67,0,71,69,67,64,62,59],[62,0,0,0,0,0,0,0]
 ]
 for(let bar=0;bar<8;bar++){
  const root=[50,43,47,45,43,47,45,50][bar],start=bar*8
  for(let i=0;i<2;i++){
   place(start+4*i,root,.122,-.18,calm?'bow':'zither',beat*4.75)
   place(start+4*i+1.06,root+7,.065,.42,'zither',2.45)
   if(!calm)place(start+4*i+2.47,root+12,.064,.08,'zither',1.74)
  }
  phrases[bar].forEach((note,i)=>{
   if(!note)return
   place(start+i+(i%2?.038:0),note,(i%2?.102:.137),-.14,'zither',calm?3.5:2.15)
   if(i===0&&bar%2===0)place(start+.024,note+12,.028,.36,'bell',3.75)
  })
 }
 return audio
}
