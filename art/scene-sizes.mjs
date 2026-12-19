// The SVG animation keeps its 1672 × 941 coordinates. Resize the painted layers only.
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const file=name=>fileURLToPath(new URL('../public/art/'+name+'.webp',import.meta.url))
for(const [name,width,quality] of [['lake',1344,82],['emblems',1440,86]]){
 const original=sharp(file(name))
 const meta=await original.metadata()
 assert.equal(meta.width,1672)
 assert.equal(meta.height,941)
 const {size}=await original.resize(width).webp({quality,effort:6}).toFile(file(name+'-sm'))
 console.log(name,width,size)
}
