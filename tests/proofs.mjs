// Offline typesetting proof of the production DOM. This does not drive a browser.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import postcss from 'postcss'
import mediaQuery from 'css-mediaquery'
import {runServer} from './http-client.mjs'
import {screen} from './screen.mjs'

const wd='.engine/audit/'
fs.mkdirSync(wd,{recursive:true})
const font=key=>pathToFileURL(resolve('.engine/'+key+'.ttf')).href
const art=pathToFileURL(resolve('dist')+'/').href
const css=fs.readFileSync('dist/'+fs.readFileSync('dist/index.html','utf8').match(/href="(.+?\.css)"/)[1],'utf8')
const cleanup=[]
const t={after(f){cleanup.unshift(f)}}
const {a}=await runServer(t)
const s=await screen(t,a,'home')
const save=(name)=>{
 const doc=s.w.document.querySelector('#root').cloneNode(true)
 for(const el of doc.querySelectorAll('input,textarea'))if(!el.textContent&&el.placeholder)el.textContent=el.placeholder
 for(const el of doc.querySelectorAll('img,svg image')){
  const k=el.tagName.toLowerCase()==='img'?'src':'href'
  const u=el.getAttribute(k)
  if(u?.startsWith('./'))el.setAttribute(k,art+u.slice(2))
 }
 fs.writeFileSync(wd+name+'.htm',doc.outerHTML)
}
try{
 save('home')
 await s.go('guide')
 save('guide')
 await s.go('guide/voice')
 save('voiceguide')
 await s.set('撤回','.hb-search input')
 save('searchguide')
 await s.go('practice/cards')
 save('practice')
 await s.tap(s.q('.hb-practice .j-0'))
 save('practice-open')
 for(const page of ['solo','profile','read','daily','lights','letters','visits','album','connect','settings','echoes']){
  await s.go(page)
  save(page)
 }
 await s.go('lights/old')
 save('old')
 await s.tap('放上桥灯')
 await s.tap(s.q('.switch'))
 await s.tap('切换角色')
 save('switcher')
 await s.tap(s.q('.profile-role:not([aria-current="true"])'));await s.tap('放上茶盏')
 save('tea')
 await s.tap('留张画笺')
 save('gift')
 await s.go('scroll/cards')
 save('cards')
 await s.tap(s.q('.j-0'))
 save('write')
 await s.tap('语音')
 save('voice')
 await s.tap(s.q('[aria-label="取消语音输入"]'))
 await s.tap('用改约示例')
 await s.tap('选择分享片段')
 save('choose')
 await s.tap(s.q('.part'))
 await s.tap('确认分享，交给小满')
 save('handoff')
 await s.tap('我是小满，接过来')
 await s.tap(s.q('.j-1'));await s.tap('用改约示例');await s.tap('选择分享片段')
 for(const el of s.all('.part'))await s.tap(el)
 await s.tap('确认分享并揭晓')
 save('exchange')
 await s.go('story/cards')
 await s.tap(s.q('.j-1'))
 save('listen')
}finally{for(const f of cleanup)f()}

function render(w,h,pages){
 const document=postcss.parse(css)
 document.walkAtRules('media',rule=>{
  const ok=mediaQuery.match(rule.params,{type:'screen',width:w+'px',height:h+'px',orientation:w>h?'landscape':'portrait','aspect-ratio':w+'/'+h,hover:w>900?'hover':'none','prefers-reduced-motion':'no-preference'})
  if(ok)rule.replaceWith(...rule.nodes)
  else rule.remove()
 })
 document.walkAtRules('keyframes',rule=>rule.remove())
 document.walkAtRules('font-face',rule=>rule.remove())
 document.walkDecls(decl=>{
  if(['animation','transition','backdrop-filter','text-rendering','user-select','touch-action','filter','mix-blend-mode','-webkit-tap-highlight-color','pointer-events','appearance','scrollbar-width'].includes(decl.prop))decl.remove()
  if(decl.prop==='position'&&['fixed','sticky'].includes(decl.value))decl.value=decl.value==='fixed'?'absolute':'relative'
  decl.value=decl.value.replace(/env\(safe-area-inset-[a-z]+(?:,.*?)?\)/g,'0px').replace(/(-?(?:\d*\.)?\d+)([sdl]?v[hw])/g,(_,v,k)=>(Number(v)*(k.endsWith('w')?w:h)/100).toFixed(3)+'px').replaceAll('../art/',art+'art/').replaceAll('safe center','center')
 })
 const width=w+'px',height=h+'px'
 const style='@page{size:'+width+' '+height+';margin:0}@font-face{font-family:LingSong;src:url('+font('song')+')} @font-face{font-family:LingBrush;src:url('+font('brush')+')}'+
  document.toString()+
  'body,html{margin:0;padding:0} body{font:16px/1.55 Microsoft YaHei,LingSong,serif} .proof{position:relative;overflow:hidden;break-after:page;width:'+width+';height:'+height+'} .proof:last-child{break-after:auto}.shell{height:'+height+';overflow:hidden}.proof button{background-clip:padding-box}.j-tools,.j-shade{z-index:6}.j-shade{background-color:#432012a6!important}.j-emblem .leaf-accents,.leaf-accents{display:none!important}.proof .at-cards{width:100%;height:100%}.proof .j-focus{max-height:100%}'
 const sheet=pages.map(name=>'<div class="proof">'+fs.readFileSync(wd+name+'.htm','utf8')+'</div>').join('')
 fs.writeFileSync(wd+w+'.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>'+style+'</style><body>'+sheet+'</body></html>')
 fs.writeFileSync(wd+w+'.txt',pages.join('\n'))
}
const ordinary='home solo profile read daily lights letters visits album connect settings echoes old tea handoff write voice choose exchange cards listen guide voiceguide searchguide practice practice-open switcher'.split(' ')
for(const [w,h] of [[390,844],[320,650],[768,1024],[1440,900],[844,390]]){
 render(w,h,w===844?['home','cards','write','exchange','listen','handoff','guide','voiceguide','searchguide','practice','practice-open','switcher']:ordinary)
}
console.log(wd)

