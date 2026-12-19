import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {match} from 'css-mediaquery'
import {JSDOM} from 'jsdom'

// Guard the shipped bytes, independent of a particular network or CDN.
test('手机首屏的脚本、字体和画稿合计保持在 450 KB 内',()=>{
 const html=readFileSync('dist/index.html','utf8')
 const files=[...html.matchAll(/(?:href|src)="(\.\/assets\/[^"]+\.(?:js|css))"/g)]
 assert.ok(files.length>=2)
 const compressed=files.reduce((n,[,path])=>n+gzipSync(readFileSync('dist/'+path)).length,0)
 const size=path=>statSync('dist/'+path).size
 const shared=['art/home-song.woff2','art/home-brush.woff2','art/entries.webp','art/paper-sm.webp','mark.svg']
 const cost=shared.reduce((n,file)=>n+size(file),compressed+Math.max(size('art/a.webp'),size('art/b.webp')))
 for(const name of ['garden-sm','phone-sm']){
  const bytes=cost+size('art/'+name+'.webp')
  assert.ok(bytes<450000,name+' '+bytes+' bytes')
 }
})

test('横竖屏和直达链接只提前下载本页的画，不预取其他页面',()=>{
 const script=readFileSync('scripts/site.mjs','utf8').match(/const preload=\x60<script>([\s\S]+?)<\/script>/)[1]
 const cases=[
  [390,844,'','garden-sm',false,true],[320,568,'#home','garden-sm',false,true],
  [390,844,'#guide','',false,true],[390,844,'#duo','',false,true],
  [390,844,'','phone-sm'],[560,840,'#home','phone-sm'],[561,840,'','phone'],
  [844,390,'','garden-sm'],[1024,510,'','garden-sm'],[1440,900,'','garden'],
  [390,844,'#guide',''],[390,844,'#practice','emblems-sm'],[390,844,'#solo',''],
  [390,844,'#scroll','emblems-sm'],[844,390,'#story/cards','emblems-sm'],
  [1440,900,'#scroll','emblems'],[390,844,'#scroll','emblems-sm',true],
  [1440,900,'#story','emblems'],[390,844,'#scroll/cards','emblems-sm'],
  [1440,900,'#story/film','lake'],[390,844,'#story/film','lake-sm',true]
 ]
 for(const [width,height,hash,name,quiet,touch] of cases){
  const {window:w}=new JSDOM('<head><script type="module" src="./app.js"></script></head>',{url:'https://test.invalid/garden/'+hash,runScripts:'outside-only'})
  try{
   Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?5:0})
   w.matchMedia=query=>({matches:match(query,{type:'screen',width:width+'px',height:height+'px',
    orientation:width>height?'landscape':'portrait','aspect-ratio':width+'/'+height})})
   if(quiet)w.localStorage.setItem('lingyu.motion','quiet')
   w.eval(script)
   const preload=[...w.document.querySelectorAll('link[rel=preload]')].map(link=>link.href)
   assert.deepEqual(preload,name?['https://test.invalid/garden/art/'+name+'.webp']:[],[width,height,hash].join(' '))
  }finally{w.close()}
 }
})
