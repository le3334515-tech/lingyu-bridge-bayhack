import {createCanvas,Image,GlobalFonts} from '@napi-rs/canvas'
import {existsSync,readFileSync} from 'node:fs'
export function canvasForTests(w){
 for(const [file,family] of [['brush','LingBrush'],['song','LingSong']])if(existsSync('art/fonts/'+file+'.ttf'))GlobalFonts.registerFromPath('art/fonts/'+file+'.ttf',family)
 const byNode=new WeakMap()
 const origin=w.HTMLCanvasElement.prototype
 for(const prop of ['width','height']){
  const d=Object.getOwnPropertyDescriptor(origin,prop)
  Object.defineProperty(origin,prop,{...d,set(n){d.set.call(this,n);const canvas=byNode.get(this);if(canvas)canvas[prop]=n}})
 }
 origin.getContext=function(type){
  if(type!=='2d')return null
  if(!byNode.has(this))byNode.set(this,createCanvas(this.width,this.height))
  return byNode.get(this).getContext('2d')
 }
 origin.toDataURL=function(...args){return byNode.get(this)?.toDataURL(...args)}
 w.Image=class extends Image{
  set src(value){
   if(typeof value==='string'&&/^\.\/art\/[a-z]+\.webp$/.test(value))super.src=readFileSync('dist/'+value)
   else super.src=value
  }
 }
}
