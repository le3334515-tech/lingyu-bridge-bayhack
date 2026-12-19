import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {createReadStream,existsSync,mkdirSync,renameSync,statSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=resolve(dirname(fileURLToPath(import.meta.url)),'..','.engine')
const asr='https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/'
const mind='Qwen3-4B-Q4_K_M.gguf'
const assets=[
 [mind,2497280256,'7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
  ['https://modelscope.cn/models/Qwen/Qwen3-4B-GGUF/resolve/master/'+mind,'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/'+mind]],
 ['asr/LICENSE',71,'221c6df10b0931a5629adad671ea48fb7747e034c414b6d2bfa275bc3dd4ea17',[asr+'LICENSE']],
 ['asr/tokens.txt',315894,'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc',[asr+'tokens.txt']],
 ['asr/model.int8.onnx',239233841,'c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51',[asr+'model.int8.onnx']]
]
const args=new Set(process.argv.slice(2))
const verify=args.has('--verify')
const matches=async(file,size,expected)=>{
 if(!existsSync(file)||statSync(file).size!==size)return false
 const hash=createHash('sha256')
 for await(const part of createReadStream(file))hash.update(part)
 return hash.digest('hex')===expected
}
function download(url,partial){
 const cli=process.platform==='win32'?'curl.exe':'curl'
 return new Promise((ok,fail)=>{
  const result=spawn(cli,['--location','--fail','--progress-bar','--proto','=https','--proto-redir','=https',
   '--connect-timeout','18','--speed-time','50','--speed-limit','2048','--max-time','2700','--retry','2',
   '--continue-at','-','--output',partial,url],{stdio:'inherit',windowsHide:true})
  result.once('error',fail)
  result.once('exit',c=>c===0?ok():fail(Error('下载中断，可运行相同命令续传。')))
 })
}
function keep(file){
 if(existsSync(file))renameSync(file,file+'.old-'+Date.now())
}
async function install([name,size,hash,urls]){
 const file=resolve(here,name),tmp=file+'.part'
 if(await matches(file,size,hash)){console.log('校验通过  '+name);return}
 if(verify)throw Error('缺少原版文件或校验不符，请运行 node scripts/models.mjs。')
 mkdirSync(dirname(file),{recursive:true})
 console.log('正在准备  '+name+'  '+(size/1048576).toFixed(1)+' MB')
 for(const url of urls){
  if(await matches(tmp,size,hash))break
  if(existsSync(tmp)&&statSync(tmp).size>=size)keep(tmp)
  try{
   await download(url,tmp)
   if(await matches(tmp,size,hash))break
   console.log('下载的文件校验不符，保留供检查。')
   keep(tmp)
  }catch(e){console.error(e.message)}
 }
 if(!await matches(tmp,size,hash))throw Error('文件未就绪，原有文件未被替换。')
 keep(file)
 renameSync(tmp,file)
 console.log('安装完成  '+name)
}
for(const item of assets){
 if(args.has('--voice')&&!item[0].startsWith('asr/'))continue
 if(args.has('--guide')&&item[0].startsWith('asr/'))continue
 try{await install(item)}catch(e){process.exitCode=1;console.error(item[0],e.message)}
}
if(!process.exitCode)console.log(verify?'所选模型均已通过校验。':'请重启灵语桥主机，启用已安装的模型。')

