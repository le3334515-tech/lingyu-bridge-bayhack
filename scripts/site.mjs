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
const description='一座两个人之间不用猜的桥。单人灵语可以整理思绪、回看手记。双人灵语扫码加入，一起落子、听潮、寻根、结灯。'
// This small classic script follows the blocking stylesheet. The entry script
// starts first; the painting can then transfer while the JS finishes loading.
// The LAN server uses a strict script policy and the offline HTML already embeds its art.
const preload=`<script>
(() => {
 const route=location.hash.split('/')[0]
 const matches=query=>matchMedia(query).matches
 let art
 if(!route||route==='#home'){
  if((navigator.maxTouchPoints>0||matches('(pointer:coarse)'))&&matches('(orientation:portrait) and (max-width:520px) and (max-height:1024px)')) art='garden-sm'
  else if(matches('(orientation:landscape) and (max-height:520px)')) art=matches('(max-width:1024px)')?'garden-sm':'garden'
  else if(matches('(orientation:portrait) and (max-width:560px)')) art='phone-sm'
  else art=matches('(max-width:740px),(max-aspect-ratio:4/5)')?'phone':'garden'
 }else if(route==='#scroll'||route==='#story'||route==='#practice'){
  const cards=!location.hash.endsWith('/film')
  art=(cards?'emblems':'lake')+(matches('(max-width:1024px)')?'-sm':'')
 }else return
 const link=document.createElement('link')
 link.rel='preload'
 link.as='image'
 link.fetchPriority='auto'
 link.href='./art/'+art+'.webp'
 document.head.append(link)
})()
</script>`
const html=original.replace('<html lang="zh-CN">','<html lang="zh-CN" data-edition="visit">')
 .replace('<script type="module"','<script type="module" fetchpriority="high"')
 .replace(/<link rel="stylesheet"[^>]*>/,tag=>tag+'\n  '+preload)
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
for(const name of readdirSync(resolve(source,'assets'))){
 if(/^(?:Self|peerLink|peerRoom)-[\w-]+\.js$/.test(name))chunks.push(name)
}
assert.equal(chunks.length,5,'Expected journal, peer transport and peer room')
for(const n of chunks)copy('assets/'+n)
for(const s of readdirSync(resolve(destination,'assets'))){
 if(!chunks.includes(s)&&/^(?:index|Self|style|peerLink|peerRoom)-[\w-]+\.(?:js|css)$/.test(s))unlinkSync(resolve(destination,'assets',s))
}
for(const file of ['mark.svg','app.webmanifest','sound/river.mp3','sound/stone.wav'])copy(file)
for(const n of readdirSync(resolve(source,'art'))){
 if(/^[\w-]+\.(?:webp|woff2|png|txt)$/.test(n))copy('art/'+n)
}
copyFileSync(resolve(root,'release/灵语桥-题图.jpg'),resolve(destination,'cover.jpg'))
writeFileSync(resolve(destination,'credits.txt'),['THIRD-PARTY.txt','licenses/PeerJS-LICENSES.txt','licenses/NotoSerifSC-OFL.txt'].map(p=>readFileSync(resolve(root,p),'utf8')).join('\n'))
writeFileSync(resolve(destination,'index.html'),html)
assert.ok(html.includes('data-edition="visit"')&&existsSync(resolve(destination,'art/lake.webp')))
if(pages)writeFileSync(resolve(destination,'.nojekyll'),'')
console.log(destination,chunks)

