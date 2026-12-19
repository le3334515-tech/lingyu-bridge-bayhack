import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'

// The offline HTML and JSDOM have no module server. Bundle the same production
// entry and all deferred routes once, without requiring a second Vite build.
export function standalone(){
 const file=readFileSync('dist/index.html','utf8').match(/src="(.+?\.js)"/)[1]
 return buildSync({
  entryPoints:['dist/'+file],bundle:true,format:'iife',write:false,minify:true,
  define:{'import.meta.url':'document.baseURI'},legalComments:'none'
 }).outputFiles[0].text
}
