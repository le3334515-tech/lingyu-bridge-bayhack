// Orthographic projection keeps the three visible faces in the same SVG.
// Nested CSS 3D layers can be flattened by mobile browsers under a translucent panel.
export const pips=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]]
const angles=[[0,0],[0,90],[90,0],[-90,0],[0,-90],[0,180]]
const rad=Math.PI/180

export function dieFaces(value:number,progress:number){
 const [endX,endY]=angles[value-1]
 const remaining=(1-progress)**2
 return angles.map(([fx,fy],index)=>{
  function project(x:number,y:number,z:number){
   function rotateX(angle:number){
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad)
    const next=c*y-s*z
    z=s*y+c*z;y=next
   }
   function rotateY(angle:number){
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad)
    const next=c*x+s*z
    z=c*z-s*x;x=next
   }
   rotateX(fx);rotateY(fy)
   rotateY(520*remaining-endY);rotateX(-480*remaining-endX)
   rotateY(19);rotateX(-16)
   return [x,y,z]
  }
  const [a,b]=project(1,0,0),[c,d]=project(0,1,0)
  const [x,y,depth]=project(0,0,20)
  return {index,depth,matrix:[a,b,c,d,x,y]}
 }).filter(f=>f.depth>0.01).sort((a,b)=>a.depth-b.depth)
}
