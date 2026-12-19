import {existsSync,readFileSync,copyFileSync,writeFileSync,mkdirSync,readdirSync,unlinkSync,lstatSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const pages=process.argv.includes('--pages')
const destination=resolve(root,pages?'.engine/github-web':'.engine/lingyu-public/dist')
const source=resolve(root,'dist')
const origin=process.argv[2]?new URL(process.argv[2]):null
if(origin)assert.ok(origin.protocol==='https:'&&!origin.search&&!origin.hash&&!origin.username&&!origin.password)
const inDir=(folder,file)=>resolve(folder,file)
const copy=(name,to=name)=>{
 const src=inDir(source,name),dst=inDir(destination,to)
 assert.ok(lstatSync(src).isFile()&&dst.startsWith(destination))
 mkdirSync(dirname(dst),{recursive:true})
 copyFileSync(src,dst)
}
const original=readFileSync(resolve(source,'index.html'),'utf8')
const description='把说不出口的小事写下来，再选一句想让对方听见的话。轻点水面，走进灵语桥的桃花共读。'
const html=original.replace('<html lang="zh-CN">','<html lang="zh-CN" data-edition="visit">')
 .replace('</title>',`</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_CN">
<meta property="og:title" content="灵语桥 · 先读懂自己，再读懂彼此">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${origin?new URL('./cover.jpg',origin):'./cover.jpg'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="referrer" content="no-referrer">`)
 .replace('<div id="root"></div>','<div id="root"></div><noscript>请用开启 JavaScript 的浏览器打开灵语桥。</noscript>')
const chunks=[...html.matchAll(/\.\/assets\/([\w-]+\.(?:js|css))/g)].map(m=>m[1])
assert.equal(chunks.length,2)
for(const n of chunks)copy('assets/'+n)
for(const s of readdirSync(resolve(destination,'assets'))){
 if(!chunks.includes(s)&&/^(?:index|style)-[\w-]+\.(?:js|css)$/.test(s))unlinkSync(resolve(destination,'assets',s))
}
for(const file of ['mark.svg','app.webmanifest','sound/river.mp3','sound/stone.wav'])copy(file)
for(const n of readdirSync(resolve(source,'art'))){
 if(/^[\w-]+\.(?:webp|woff2|png|txt)$/.test(n))copy('art/'+n)
}
copyFileSync(resolve(root,'release/灵语桥-题图.jpg'),resolve(destination,'cover.jpg'))
writeFileSync(resolve(destination,'credits.txt'),['THIRD-PARTY.txt','licenses/NotoSerifSC-OFL.txt'].map(p=>readFileSync(resolve(root,p),'utf8')).join('\n'))
writeFileSync(resolve(destination,'index.html'),html)
assert.ok(html.includes('data-edition="visit"')&&existsSync(resolve(destination,'art/lake.webp')))
if(pages)writeFileSync(resolve(destination,'.nojekyll'),'')
console.log(destination,chunks)

