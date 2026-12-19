import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd,windowsHide:true})
const rev=s=>git('rev-parse',s).toString().trim()
const sha=b=>createHash('sha256').update(b).digest('hex')
const source='9806287eb763f7647b0228a9205035f23dd3ba6d'
const snapshot='4574ca612e77c4ef6eb2603b415665e8b0c44af9'
const start='d4b65310bff388e9e0ae665afa313980135464f6'
assert.equal(rev('--is-shallow-repository'),'false','Please use a full Git clone.')
for(const ref of [start,source,snapshot]) git('merge-base','--is-ancestor',ref,'HEAD')
const history=git('rev-list','--reverse',source).toString().trim().split(/\r?\n/)
assert.equal(history.length,12)
assert.equal(history[0],start)
console.log('OK · 12 development commits reachable from HEAD')
for(const group of ['src','api','art','public','tests']){
 const id=rev(source+':'+group)
 assert.equal(id,rev(snapshot+':'+group),group)
 console.log('OK · v1.1.1',group,id)
}
const archive=JSON.parse(readFileSync(new URL('../evidence/archive.json',import.meta.url),'utf8'))
assert.equal(archive.sources.length,16)
for(const s of archive.sources){
 assert.match(s.file,/^[A-Za-z-]+\.(?:ts|css|tsx)$/)
 const data=git('show','HEAD:evidence/v0.5.0/'+s.file)
 assert.equal(sha(data),s.sha256,s.file)
}
const early=archive.sources.find(row=>row.file==='Scroll.tsx')
for(const ref of [start,source,snapshot]){
 assert.equal(sha(git('show',ref+':src/Scroll.tsx')),early.sha256)
}
console.log('OK · 16 archived sources and Scroll.tsx across three Git revisions')
if(process.argv[2]){
 assert.equal(sha(readFileSync(process.argv[2])),archive.archiveSha256)
 console.log('OK · original ZIP matches recorded SHA-256')
}
