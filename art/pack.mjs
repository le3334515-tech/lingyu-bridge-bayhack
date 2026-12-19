import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs'
import {extname} from 'node:path'
import {standalone} from './standalone.mjs'
const read=key=>readFileSync('dist/'+key,'utf8')
const mime={'.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'}
const files={}
for (const name of ['mark.svg',...readdirSync('dist/sound').map(s=>'sound/'+s),...readdirSync('dist/art').map(s=>'art/'+s)]) {
 const type=mime[extname(name)]
 if(type&&(extname(name)!=='.svg'||name==='mark.svg')) files['./'+name]='data:'+type+';base64,'+readFileSync('dist/'+name).toString('base64')
}
const doc=read('index.html')
const js=standalone()
const css=read(doc.match(/href="(.+?\.css)"/)[1]).replace(/(home-brush\.woff2)\?v=\d+/g,'$1')
const license=[read('art/font-OFL.txt'),readFileSync('licenses/NotoSerifSC-OFL.txt','utf8'),readFileSync('THIRD-PARTY.txt','utf8'),readFileSync('licenses/PeerJS-LICENSES.txt','utf8')].join('\n').replace(/-->/g,'-- >')
if (js.includes('import.meta') || js.includes('</script>')) throw new Error('Unexpected script syntax')
const html=doc.replace(/<link rel="(?:manifest|apple-touch-icon)".*?>/g,'').replace(/<script type="module".*?<\/script>/,'').replace(/<link rel="stylesheet".+?>/,'').replace('./mark.svg',files['./mark.svg'])
const inject= '<!-- '+license+' -->\n<script>window.lingyuMedia='+JSON.stringify(files)+';const paper=document.createElement("style");paper.textContent='+JSON.stringify(css)+'.replace(/\\.\\.\\/art\\/[a-z0-9-]+\\.[a-z0-9]+/g,ref=>window.lingyuMedia[ref.slice(1)]);document.head.appendChild(paper)</script>'
const output=process.env.LINGYU_OUTPUT||'release'
mkdirSync(output,{recursive:true})
for(const [name,demo] of [['灵语桥',false],['桃花共读',true]]){
 const script=(demo?'if(!location.hash)location.hash="scroll";':'')+js
 writeFileSync(output+'/'+name+'.html',html.replace('</head>',()=>inject+'</head>').replace('</body>',()=>'<script>'+script+'</script></body>'))
}

