import {networkInterfaces} from 'node:os'
import {isIPv4} from 'node:net'
import {spawn} from 'node:child_process'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync,mkdirSync} from 'node:fs'
import {libraryServer} from './api/server.mjs'
import {entrance,publicDuo} from './scripts/entrance.mjs'
import {watchForExit} from './scripts/service.mjs'
const root=dirname(fileURLToPath(import.meta.url))
const port=Number(process.env.PORT||5196)
const bind=process.env.LINGYU_BIND
const share=process.argv.includes('--share')
const single=process.argv.includes('--solo')
const privateAddress=ip=>/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(ip)
const wifi=()=>Object.entries(networkInterfaces()).flatMap(([name,list])=>list.filter(n=>!n.internal&&isIPv4(n.address)&&privateAddress(n.address)).map(n=>({...n,name})))
 .filter(n=>bind?n.address===bind:!/virtual|wsl|docker|vpn|vethernet|vmware|bluetooth|vbox|hyper-v/i.test(n.name))
 .sort((a,b)=>Number(/wi-fi|wlan|无线/i.test(b.name))-Number(/wi-fi|wlan|无线/i.test(a.name)))
let net=single?undefined:wifi()[0]
const to32=ip=>ip.split('.').reduce((v,c)=>v*256+Number(c),0)
const onWifi=ip=>!!net&&isIPv4(ip)&&(to32(ip)&to32(net.netmask))===(to32(net.address)&to32(net.netmask))
const folder=resolve(root,'release')
mkdirSync(folder,{recursive:true})
let tunnel
const servers=[]
const site=libraryServer({model:process.env.LINGYU_AI==='off'?false:undefined})
let cleanup,closing=false
function stop(code=0){
 if(closing)return
 closing=true
 if(tunnel&&!tunnel.killed)tunnel.kill()
 for(const s of servers){s.close();s.closeAllConnections()}
 cleanup?.()
 site.close()
 process.exit(code)
}
for(const sign of ['SIGINT','SIGTERM','SIGHUP'])process.on(sign,()=>stop())
async function main(){
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('请选择有效的端口号。')
 if(!existsSync(resolve(root,'dist/index.html')))throw Error('请先在项目目录运行 npm run build 生成网页。')
 console.log('\n  公网共读  '+publicDuo)
 try{
  await entrance(folder)
  console.log('  扫码入园  '+resolve(folder,'公网共读入口.html'))
 }catch{
  console.error('  未能写入二维码文件，仍可用上方链接打开公网共读。')
 }
 console.log('  公网共读无需登录，电脑关机后仍可使用。\n')
 if(share){
  let domain=''
  const gateway=await site.listen({external:true,base:()=>domain})
  servers.push(gateway)
  const binary=[resolve(root,'runtime/cloudflared.exe'),'C:/Program Files (x86)/cloudflared/cloudflared.exe','C:/Program Files/cloudflared/cloudflared.exe'].find(p=>existsSync(p))||'cloudflared'
  tunnel=spawn(binary,['tunnel','--no-autoupdate','--url','http://127.0.0.1:'+gateway.address().port],{windowsHide:true,stdio:['ignore','pipe','pipe']})
  const timer=setTimeout(()=>{console.error('账号服务暂时无法建立外网连接，公网共读仍可使用。');stop(1)},45000)
  let log=''
  function found(chunk){
   if(domain)return
   log=(log+chunk).slice(-6000)
   const match=log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)
   if(match){
    domain=match[0];clearTimeout(timer)
    console.log('  账号模式临时网址  '+domain+'/\n  关闭窗口后，临时网址失效。')
   }
  }
  tunnel.stdout.on('data',found);tunnel.stderr.on('data',found)
  tunnel.on('error',()=>{console.error('没有找到 cloudflared，请先安装该工具。');stop(1)})
  tunnel.on('exit',()=>{console.log('外网连接已关闭。');stop(domain?0:1)})
  return
 }
 const local='http://127.0.0.1:'+port
 const home=()=>net?'http://'+net.address+':'+port:local
 servers.push(await site.listen({port,base:home}))
 console.log('  本机账号模式  '+local+'/')
 cleanup=watchForExit(port,()=>stop())
 if(!single){
  let lan,replacing=false
  const attach=async()=>{
   if(lan){lan.close();lan.closeAllConnections();servers.splice(servers.indexOf(lan),1);lan=null}
   if(!net){console.log('  本机账号服务已启用，连接 Wi-Fi 后将显示同网访问地址。');return}
   lan=await site.listen({port,host:net.address,base:home,permit:onWifi})
   servers.push(lan)
   console.log('  同网账号模式  '+home()+'/')
  }
  try{await attach()}catch{console.log('  同网账号服务暂不可用，仍可在本机登录。正在等待 Wi-Fi。')}
  setInterval(async()=>{
   if(replacing)return
   const current=wifi()[0]
   if(net?.address===current?.address&&net?.netmask===current?.netmask&&(!net||lan))return
   replacing=true
   try{net=current;await attach()}catch{console.log('  网络已更改，正在等待接入。')}finally{replacing=false}
  },5500).unref()
 }
 if(process.argv.includes('--warm'))site.guide.warm()
}
main().catch(e=>{console.error(e.code==='EADDRINUSE'?'灵语桥端口已在使用，请检查已有服务。':e.message);stop(1)})
