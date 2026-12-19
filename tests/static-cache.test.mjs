import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir,unlink,rmdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runServer} from './http-client.mjs'

async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'lingyu-cache-'))
 const script='console.log("灵语桥");\n'.repeat(320)
 const files={'index.html':'<h1>园子</h1>'.repeat(100),'assets/index-1234ABCD.js':script,'art/phone.webp':Buffer.from([23,33,104])}
 for(const dir of ['assets','art'])await mkdir(join(root,dir))
 for(const [name,body] of Object.entries(files))await writeFile(join(root,name),body)
 t.after(async()=>{
  for(const name of Object.keys(files))await unlink(join(root,name))
  for(const dir of ['assets','art'])await rmdir(join(root,dir))
  await rmdir(root)
 })
 const {a}=await runServer(t,{root})
 return {root,script,a}
}

test('同网静态脚本按设备协商 gzip，HEAD 与 GET 的编码和长度一致',async t=>{
 const {a,script}=await fixture(t)
 const url='/assets/index-1234ABCD.js'
 const headers={'Accept-Encoding':'br, GZip;q=0.8, deflate'}
 const response=await a.send(url,{headers})
 assert.equal(response.status,200)
 assert.equal(response.headers.get('content-type'),'text/javascript')
 assert.equal(response.headers.get('content-encoding'),'gzip')
 assert.equal(response.headers.get('vary'),'Accept-Encoding')
 assert.match(response.headers.get('cache-control'),/immutable/)
 assert.ok(Number(response.headers.get('content-length'))<Buffer.byteLength(script))
 assert.equal(await response.text(),script)
 const head=await a.send(url,{method:'HEAD',headers})
 assert.equal(head.status,200)
 for(const name of ['etag','content-type','content-encoding','content-length','vary'])
  assert.equal(head.headers.get(name),response.headers.get(name))
 assert.equal(await head.text(),'')
 const tag=response.headers.get('etag')
 const same=await a.send(url,{headers:{...headers,'If-None-Match':'"old", '+tag}})
 assert.equal(same.status,304)
 for(const name of ['etag','cache-control','vary'])assert.equal(same.headers.get(name),response.headers.get(name))
 assert.equal(await same.text(),'')
 const raw=await a.send(url,{headers:{'Accept-Encoding':'*;q=1, gzip;q=0','If-None-Match':tag}})
 assert.equal(raw.status,200)
 assert.equal(raw.headers.get('content-encoding'),null)
 assert.notEqual(raw.headers.get('etag'),tag)
 assert.equal(await raw.text(),script)
})

test('同网入口重新构建后立即返回新版，图片只验证不重复下载，私密接口不复用静态缓存',async t=>{
 const {root,a}=await fixture(t)
 const home=await a.send('/')
 const tag=home.headers.get('etag')
 assert.ok(tag)
 assert.equal(home.headers.get('cache-control'),'no-cache')
 const revised=(await home.text()).replaceAll('园子','观心')
 await writeFile(join(root,'index.html'),revised)
 const next=await a.send('/',{headers:{'If-None-Match':tag}})
 assert.equal(next.status,200)
 assert.notEqual(next.headers.get('etag'),tag)
 assert.equal(await next.text(),revised)
 const pic=await a.send('/art/phone.webp')
 assert.equal(pic.headers.get('content-type'),'image/webp')
 assert.equal(pic.headers.get('content-encoding'),null)
 assert.deepEqual(new Uint8Array(await pic.arrayBuffer()),new Uint8Array([23,33,104]))
 const check=await a.send('/art/phone.webp',{method:'HEAD',headers:{'If-None-Match':pic.headers.get('etag')}})
 assert.equal(check.status,304)
 for(const [path,status] of [['/api/state',200],['/art/missing.webp',404]]){
  const r=await a.send(path,{headers:{'If-None-Match':'*'}})
  assert.equal(r.status,status)
  assert.equal(r.headers.get('cache-control'),'private, no-store')
  assert.equal(r.headers.get('etag'),null)
  assert.equal(r.headers.get('content-encoding'),null)
  await r.json()
 }
})
