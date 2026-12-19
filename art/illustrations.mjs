// Prepare the licensed app-local illustrations. No network requests at runtime.
import sharp from 'sharp'
import {resolve} from 'node:path'
import {existsSync} from 'node:fs'
const source=process.argv[2]
if(!source || !existsSync(source))throw Error('请指定保存原始插画的目录')
const files={table:'exec-a164d6d1-25b7-4c84-bef1-1f4c625867fd.png',emblems:'exec-a1416df9-be9f-484b-a46c-8bebfbe17c43.png',study:'exec-7065ab6e-5cf6-43c6-b543-51ff4758f09a.png',phone:'exec-8df06f52-2a8f-4742-96ed-47e1ab976d7b.png',garden:'exec-3a576ab2-d93b-434e-b435-81c24fb45280.png',together:'exec-68a84afb-2d0d-44bd-a934-0718fb7c85d3.png',lake:'exec-715d8981-7bbd-4ad2-80ba-e4175a941775.png',visits:'exec-c1a8d64d-2fdb-44c8-bb75-c55bab62912a.png'}
for (const [dest,name] of Object.entries(files)){
 const f=resolve(source,name)
 await sharp(f).webp({quality:91,effort:5}).toFile('public/art/'+dest+'.webp')
 if(dest==='garden'){
  for(const [out,x,y] of [['a',972,146],['b',1238,93]]){
   await sharp(f).extract({left:x,top:y,width:234,height:234}).resize(140).webp({quality:95}).toFile('public/art/'+out+'.webp')
  }
 }
}
