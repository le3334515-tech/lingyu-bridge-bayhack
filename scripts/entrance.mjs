import {writeFileSync,existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import QRCode from 'qrcode'

// Printed cards never inherit the current host, Wi-Fi address or tunnel.
export const publicGarden='https://le3334515-tech.github.io/lingyu-bridge/'
export const publicDuo=publicGarden+'#duo'
export function publicQR(duo=false){
 return QRCode.toBuffer(duo?publicDuo:publicGarden,{width:960,margin:4,errorCorrectionLevel:'Q',color:{dark:'#3B2018',light:'#FFFBF0'}})
}
export async function entrance(folder) {
 const key='公网共读入口'
 const png=await publicQR(true)
 const data='data:image/png;base64,'+png.toString('base64')
 const brush=resolve(folder,'../dist/art/brush.woff2')
 const font=existsSync(brush)?'@font-face{font-family:Brush;src:url(data:font/woff2;base64,'+readFileSync(brush).toString('base64')+')}':''
 const logo=resolve(folder,'../dist/mark.svg')
 const mark=existsSync(logo)?readFileSync(logo,'utf8'):''
 const background=name=>{
  const file=resolve(folder,'../dist/art/'+name+'.webp')
  return existsSync(file)?'url(data:image/webp;base64,'+readFileSync(file).toString('base64')+')':'none'
 }
 const heading='双人灵语 · 扫码进入桃花共读'
 writeFileSync(resolve(folder,key+'.png'),png)
 writeFileSync(resolve(folder,key+'.html'),`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>灵语桥 · ${key}</title><style>
${font}
*{box-sizing:border-box}
html,body{margin:0;color:#432a20;font:17px/1.8 'STSong','SimSun','Noto Serif CJK SC',serif;text-align:center;background:#efd5a6}
body{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:clamp(14px,4vh,54px) 4vw;background:linear-gradient(#ffeac03b,#eed4a78a),${background('lake')} center/cover}
main{width:min(94vw,500px);padding:clamp(25px,4.2vh,54px) clamp(22px,4vw,48px);border-radius:7px;background:linear-gradient(108deg,#fff3dbef,#fffaeffd),${background('paper')};box-shadow:0 18px 56px #4716032b;position:relative}
main:after{content:'';position:absolute;inset:9px;pointer-events:none;border:1px solid #c797626b}
h1{display:flex;align-items:center;justify-content:center;gap:10px;font:400 clamp(37px,5vh,53px)/1.1 Brush,'STKaiti',serif;letter-spacing:.08em;margin:0 0 .22em}
svg{width:1em;height:1em}h2{font-family:inherit;font-size:18px;font-weight:500;line-height:1.6;letter-spacing:.1em;color:#7c4934;margin:0 0 13px}
a{display:block;font:500 16px/1.6 system-ui,sans-serif;color:#932f1e;overflow-wrap:anywhere;text-underline-offset:4px}
img{display:block;width:min(71vw,41vh,342px);height:auto;outline:1px solid #c99258;outline-offset:3px;margin:0 auto 15px;border-radius:1px}
p{margin:13px auto 6px}small{display:block;font-size:14px;color:#78563c}
@media print{body{background:#fff}main{box-shadow:none}img{width:310px}}
</style><body><main><h1>${mark}灵语桥</h1><h2>${heading}</h2>
<a href="${publicDuo}"><img src="${data}" alt="扫码进入双人灵语">${publicDuo}</a>
<p>一人扫上方二维码，把页面里的邀请发给对方。<br>对方扫邀请二维码，或输入你的 10 位同行码。<br>两人到齐，自动开始。</p>
<small>无需登录，可用各自的网络。电脑关机后仍可扫码。</small></main></body></html>`)
 return png
}
