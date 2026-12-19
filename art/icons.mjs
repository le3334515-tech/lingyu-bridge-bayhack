import {readFileSync} from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
const marks=readFileSync('public/mark.svg','utf8').split('fill="none">')[1].split('</svg>')[0]
// The installed app has room for a card. Keep the original masthead mark intact.
const card=`<rect x="20.5" y="9" width="11" height="16" rx="1.5" fill="#982319" stroke="#ffefbd" stroke-width="1.15"/>
 <path d="M26 13C27 11 29 12 28 15C31 14 31 18 28 18C29 21 26 22 26 19C26 22 23 21 24 18C21 18 21 14 24 15C23 12 25 11 26 13" fill="#ffc978"/>
 <circle cx="26" cy="16.5" r="1" fill="#982319"/>`
for(const size of [180,192,512]){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 68 68">'+
  '<defs><radialGradient id="paper"><stop stop-color="#fff6e4"/><stop offset="100%" stop-color="#f4dbb2"/></radialGradient></defs>'+
  '<rect width="68" height="68" fill="url(#paper)"/><g fill="none" transform="translate(8 8)">'+marks+card+'</g></svg>'
 writeFileSync('public/art/icon'+size+'.png',new Resvg(svg).render().asPng())
}
