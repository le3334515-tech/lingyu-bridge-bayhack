import {writeFileSync,existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {qrData} from '../api/server.mjs'

// QR code + a local printable page. A PNG stays usable if copied to another screen.
export async function entrance(folder, url, share) {
 const title = share?'外网临时入口':'同网入口'
 const key = share?'外网入口':'同网入口'
 const link=url+'/#connect'
 const data=await qrData(link)
 const brush=resolve(folder,'../dist/art/brush.woff2')
 const font=existsSync(brush)?'@font-face{font-family:Brush;src:url(data:font/woff2;base64,'+readFileSync(brush).toString('base64')+')}':''
 const logo=resolve(folder,'../dist/mark.svg')
 const mark=existsSync(logo)?readFileSync(logo,'utf8'):''
 const note=share?'临时网址随窗口关闭而失效。新用户请先从同伴处取得同行码。':'请让手机和电脑连接同一个 Wi-Fi。若无法进入，请检查网络是否允许设备互访。'
 const heading=share?'扫码入园':'同一片园子，分两边写'
 writeFileSync(resolve(folder,key+'.png'),Buffer.from(data.split(',')[1],'base64'))
 writeFileSync(resolve(folder,key+'.html'),`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>灵语桥 · ${title}</title><style>
${font}
*{box-sizing:border-box}
html,body{margin:0;color:#432a20;font:17px/1.8 'STSong','SimSun','Noto Serif CJK SC',serif;text-align:center;background:#efd5a6}
body{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:clamp(14px,4vh,54px) 4vw;background:linear-gradient(#ffeac03b,#eed4a78a),url(../dist/art/lake.webp) center/cover}
main{width:min(94vw,500px);padding:clamp(25px,4.2vh,54px) clamp(22px,4vw,48px);border-radius:7px;background:linear-gradient(108deg,#fff3dbef,#fffaeffd),url(../dist/art/paper.webp);box-shadow:0 18px 56px #4716032b;position:relative}
main:after{content:'';position:absolute;inset:9px;pointer-events:none;border:1px solid #c797626b}
h1{display:flex;align-items:center;justify-content:center;gap:10px;font:400 clamp(37px,5vh,53px)/1.1 Brush,'STKaiti',serif;letter-spacing:.08em;margin:0 0 .22em}
svg{width:1em;height:1em}h2{font-family:inherit;font-size:18px;font-weight:500;line-height:1.6;letter-spacing:.1em;color:#7c4934;margin:0 0 13px}
a{display:block;font:500 16px/1.6 system-ui,sans-serif;color:#932f1e;overflow-wrap:anywhere;text-underline-offset:4px}
img{display:block;width:min(71vw,41vh,342px);height:auto;outline:1px solid #c99258;outline-offset:3px;margin:0 auto 15px;border-radius:1px}
p{margin:13px auto 6px}small{display:block;font-size:14px;color:#78563c}
@media print{body{background:#fff}main{box-shadow:none}img{width:310px}}
</style><body><main><h1>${mark}灵语桥</h1><h2>${heading}</h2>
<a href="${link}"><img src="${data}" alt="扫码进入灵语桥">${url}</a>
<p>两人分别登录，一人生成同行码，<br>另一人扫码或输入，确认昵称后结伴。</p>
<small>${note}</small></main></body></html>`)
 console.log('\n  灵语桥  '+title+'\n  '+url+'/\n  二维码  '+resolve(folder,key+'.html')+'\n  按 Ctrl+C 关闭此入口。')
}
