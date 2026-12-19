const clamp=(x:number)=>min(1,max(0,x))
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const n=(x:number)=>Math.round(x*10)/10
const p=(x:number,y:number)=>n(x)+' '+n(y)
const path=(d:string,fill:string,attr='')=>'<path d="'+d+'" fill="'+fill+'" '+attr+'/>'
const line=(d:string,color:string,w=1,opacity=1,attr='')=>path(d,'none','stroke="'+color+'" stroke-width="'+w+'" opacity="'+n3(opacity)+'" '+attr)
const n3=(x:number)=>Math.round(x*1000)/1000
const group=(transform:string,body:string,alpha=1)=>'<g transform="'+transform+'" opacity="'+n3(alpha)+'">'+body+'</g>'
const at=(x:number,y:number,scale=1,angle=0)=>'translate('+p(x,y)+') rotate('+n(angle)+') scale('+n3(scale)+')'
const oval=(x:number,y:number,rx:number,ry:number,c:string,a=1,attr='')=>'<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(rx)+'" ry="'+n(ry)+'" fill="'+c+'" opacity="'+n3(a)+'" '+attr+'/>'
const repeat=(count:number,f:(i:number)=>string)=>Array.from({length:count},(_,i)=>f(i)).join('')
function gradient(id:string,stops:string[],vertical=false){
 return '<linearGradient id="'+id+'" '+(vertical?'x2="0%" y2="100%"':'')+'>'+stops.map((c,i)=>'<stop offset="'+(i/(stops.length-1))+'" stop-color="'+c+'"/>').join('')+'</linearGradient>'
}
const {min,max}=Math
export {clamp,ease,mix,n,p,path,line,n3,group,at,oval,repeat,gradient}
