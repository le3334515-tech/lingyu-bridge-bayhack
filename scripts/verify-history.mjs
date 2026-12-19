import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {inflateRawSync} from 'node:zlib'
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

const continuity=JSON.parse(readFileSync(new URL('../evidence/continuity.json',import.meta.url),'utf8'))
const prefix='灵语桥/项目源码/'
assert.equal(continuity.archiveSha256,archive.archiveSha256)
assert.equal(continuity.firstCommit,start)
const release='225b3a3f593b20cfb90411ff370308060e474c56'
assert.equal(continuity.releaseCommit,release)
git('merge-base','--is-ancestor',release,'HEAD')
const stages=[
 ['stage-01-core',start],
 ['stage-02-guide','6118bce55bd04279a05b6893117d446aaf1cadae'],
 ['stage-03-checks','aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86'],
 ['stage-04-lantern',source],
 ['stage-05-garden',release],
]
let previous
for(const [name,id] of stages){
 assert.equal(rev('refs/tags/'+name+'^{commit}'),id,name)
 if(previous) git('merge-base','--is-ancestor',previous,id)
 previous=id
}
assert.equal(rev('refs/tags/v1.1.1^{commit}'),snapshot)
assert.equal(rev('refs/tags/v1.2.0^{commit}'),release)
console.log('OK · 5 chronological milestones and 2 version tags')
assert.equal(continuity.files.length,20)
assert.equal(new Set(continuity.files.map(row=>row.repoPath)).size,20)
for(const {zipPath,repoPath,sha256} of continuity.files){
 assert.match(repoPath,/^(?:[\w-]+\/)*[\w.-]+$/)
 assert.equal(zipPath,prefix+repoPath)
 const first=git('cat-file','blob',start+':'+repoPath)
 const last=git('cat-file','blob',release+':'+repoPath)
 assert.equal(sha(first),sha256,repoPath)
 assert.ok(first.equals(last),'Changed between first commit and v1.2.0: '+repoPath)
}
console.log('OK · 20 matching files at d4b6531 and v1.2.0 verified against the 0.5.0 manifest')

if(process.argv[2]){
 const zip=readFileSync(process.argv[2])
 assert.equal(sha(zip),archive.archiveSha256)
 console.log('OK · original ZIP matches recorded SHA-256')
 // Only the hash-matched 0.5.0 ZIP uses this reader. It has UTF-8 names,
 // DEFLATE data and exact sizes in each local header. No files are extracted.
 const entries=new Map()
 let pos=0
 while(zip.readUInt32LE(pos)===0x04034b50){
  assert.equal(zip.readUInt16LE(pos+6),0x0800)
  assert.equal(zip.readUInt16LE(pos+8),8)
  const nameEnd=pos+30+zip.readUInt16LE(pos+26)
  const name=zip.toString('utf8',pos+30,nameEnd)
  const offset=nameEnd+zip.readUInt16LE(pos+28)
  pos=offset+zip.readUInt32LE(pos+18)
  assert.ok(!entries.has(name),'Duplicate ZIP entry: '+name)
  entries.set(name,zip.subarray(offset,pos))
 }
 assert.equal(zip.readUInt32LE(pos),0x02014b50)
 assert.equal(entries.size,74)
 function checkEntry(path,digest){
  assert.ok(entries.has(path),'Missing ZIP entry: '+path)
  assert.equal(sha(inflateRawSync(entries.get(path))),digest,path)
 }
 for(const row of archive.sources) checkEntry(prefix+'src/'+row.file,row.sha256)
 for(const row of continuity.files) checkEntry(row.zipPath,row.sha256)
 console.log('OK · ZIP contents match all 16 source entries and all 20 continuity entries')
}
