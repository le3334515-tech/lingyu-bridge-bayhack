import {readFileSync} from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
const marks=readFileSync('public/mark.svg','utf8').split('fill="none">')[1].split('</svg>')[0]
for(const size of [180,192,512]){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 68 68">'+
  '<defs><radialGradient id="paper"><stop stop-color="#fff6e4"/><stop offset="100%" stop-color="#f4dbb2"/></radialGradient></defs>'+
  '<rect width="68" height="68" fill="url(#paper)"/><g fill="none" transform="translate(8 8)">'+marks+'</g></svg>'
 writeFileSync('public/art/icon'+size+'.png',new Resvg(svg).render().asPng())
}
