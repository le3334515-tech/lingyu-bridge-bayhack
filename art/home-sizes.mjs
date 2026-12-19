// Rebuild after replacing an original in public/art: node art/home-sizes.mjs
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const art=name=>fileURLToPath(new URL('../public/art/'+name+'.webp',import.meta.url))
const encode=async (name,image,quality)=>{
 const {size,width,height}=await image.webp({quality,effort:6}).toFile(art(name))
 console.log(name,width,height,size)
}

// Full paintings stay available for larger screens.
await encode('phone-sm',sharp(art('phone')).resize(900),81)
await encode('garden-sm',sharp(art('garden')).resize(1440),82)
await encode('paper-sm',sharp(art('paper')).resize(256),78)

// A single strip replaces two full scene sheets for the three garden links.
// Include the union of both crops for each emblem (see garden.css).
const side=384
const tiles=await Promise.all([
 ['visits',836,471,836,470],
 ['emblems',418,228,418,418],
 ['emblems',1254,149,418,418]
].map(async ([name,left,top,width,height],index)=>{
 const src=sharp(art(name))
 const meta=await src.metadata()
 assert.ok(meta.width===1672&&meta.height===941,'Review home crops for '+name)
 const input=await src.extract({left,top,width,height}).resize(side,side,{fit:'fill'}).png().toBuffer()
 return {input,left:index*side,top:0}
}))
await encode('entries',sharp({create:{width:side*3,height:side,channels:3,background:'#f6e9d3'}}).composite(tiles),82)

// The guide shows a different crop of the same cover on rotation. Preserve
// the complete scene, but ship only the quadrant that belongs to its chapter.
// The two lake chapters share the guide background from scene-sizes.mjs.
await encode('guide-start',sharp(art('garden')).resize(960),78)
await encode('guide-together',sharp(art('together')).resize(960),76)
for(const [topic,name,col,row] of [
 ['solo','study',0,0],['sharing','study',1,0],['profile','study',0,1],
 ['daily','visits',1,1],['visits','visits',0,0],
 ['lights','table',1,1],['memory','table',0,1]
]){
 const src=sharp(art(name))
 const {width,height}=await src.metadata()
 assert.ok(width===1672&&height===941,'Review guide crops for '+name)
 const frame=src.extract({left:836*col,top:471*row,width:836,height:470})
 await encode('guide-'+topic,frame.resize(768),76)
}
