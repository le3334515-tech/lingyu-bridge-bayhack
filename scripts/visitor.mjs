// Public visitor card. No LAN address, pairing code or private account is used.
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
import {entrance,publicGarden as url,publicDuo,publicQR} from './entrance.mjs'
import jsQR from 'jsqr'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const release=resolve(root,'release')
mkdirSync(release,{recursive:true})
const png=await publicQR()
const duo=await entrance(release)
for(const [image,link] of [[png,url],[duo,publicDuo]]){
 const {data,info}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 assert.equal(jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data,link)
}
const cover=readFileSync(resolve(root,'public/art/garden.webp')).toString('base64')
const font=readFileSync(resolve(root,'public/art/brush.woff2')).toString('base64')
const html=`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>灵语桥 · 扫码入园</title>
<style>
@font-face{font-family:Ling;src:url(data:font/woff2;base64,${font}) format('woff2')}
*{box-sizing:border-box}html{background:#f2e1c9;color:#47281d}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;align-items:center;justify-items:center;padding:clamp(12px,3vw,40px);font:17px/1.7 "Songti SC","STSong","SimSun",serif}
main{display:grid;grid-template-columns:1.24fr 1fr;width:min(100%,1030px);background:#fffbf0;border:1px solid #a6704040;border-radius:12px;box-shadow:0 15px 64px #60441d14;overflow:hidden}
.art{min-height:15em;background:url(data:image/webp;base64,${cover}) 77% 46%/cover no-repeat}
section{padding:clamp(20px,4vw,44px) 18px;text-align:center}h1{font:400 clamp(44px,5vw,72px)/1.3 Ling,serif;letter-spacing:.1em;margin:0 0 12px .1em}
p{margin:3px auto}strong{font-weight:600;color:#873823}
img{display:block;margin:4px auto;max-width:min(100%,352px);height:auto}
a{color:#8d3021;text-underline-offset:.3em;display:inline-block;padding:10px 7px;min-height:44px}
nav{margin-top:6px}nav a:first-child{background:#9c3022;color:#fff7e7;border-radius:5px;padding-inline:20px;text-decoration:none;margin:4px}
small{display:block;color:#77523b;font-size:14px;line-height:1.7;margin-top:8px}
@media(max-width:740px){main{display:block;max-width:460px}.art{min-height:0;height:clamp(102px,32vw,186px);background-position:76% 42%}img{max-width:min(95%,268px)}}
@media print{body{padding:0}main{box-shadow:none;display:block}.art{height:18vh;min-height:0}img{max-width:105mm}nav{display:none}}
</style></head>
<body><main><div class="art" aria-hidden="true"></div>
<section><h1>灵语桥</h1><p>先读懂自己，再读懂彼此。</p>
<img width="960" height="960" alt="扫码打开灵语桥公开体验版" src="data:image/png;base64,${png.toString('base64')}">
<p><strong>扫码入园 · 无需登录</strong></p>
<nav aria-label="公开体验"><a href="${url}">进入园子</a><a href="${publicDuo}">双人灵语</a><a href="${url}#guide">新手指南</a><a href="${url}#practice">跟着做一遍</a></nav>
<small>想一起读？打开双人灵语，请对方扫你的邀请二维码或输入 10 位同行码。两人到齐，自动开始。</small>
</section></main></body></html>`
writeFileSync(resolve(release,'灵语桥-公网入口.png'),png)
writeFileSync(resolve(release,'灵语桥-公网入口.html'),html)
console.log('Verified QR',url,publicDuo)
