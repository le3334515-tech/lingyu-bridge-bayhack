import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {extname} from 'node:path'
const mime={'.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml'}
function source(file){
 return 'data:'+mime[extname(file)]+';base64,'+fs.readFileSync((file.endsWith('.ttf')?'':'public/')+file).toString('base64')
}
const events=[
 ['00 — 12 秒','邀请一位评委投石','从「入画共读」开始，等女子拾起石子，请评委点一下水面。','你收到一句「都行」，会觉得对方真的不在意吗？'],
 ['12 — 32 秒','只挑愿意分享的那句','点「落子」，使用改约示例或语音。选出分享片段，展示下方预览。','我回了句「都行」，其实有点失落。'],
 ['32 — 50 秒','把手机交给搭档','素纸出现后交接。云舟点「听潮」写自己的版本，双方确认后停两秒。','我也想见你，想把周日整个晚上留给你。'],
 ['50 — 65 秒','把心意变成一次行动','点「回看自己」，留意私密提示。跳过也可以。进「结灯」，选改约示例。','下次改约时，说一声原因，再一起定个时间。'],
 ['65 — 90 秒','让一件小事值得再回来','回园看旧灯「周五改约」。小满放灯，云舟添茶，生成画笺。打开自卷，指给评委看一条依据和一条例外。','先读懂自己，再读懂彼此。']
]
const blocks=events.map(([range,label,act,quote],i)=>
 '<section><div class="art art'+i+'"></div><div class="body"><div class="head"><b>'+label+'</b><span>'+range+'</span></div><p>'+act+'</p><blockquote>“'+quote+'”</blockquote></div></section>').join('')
const html=`<!doctype html>
<html lang="zh-CN"><!-- ${fs.readFileSync('licenses/NotoSerifSC-OFL.txt','utf8')+'\n'+fs.readFileSync('public/art/font-OFL.txt','utf8')} --><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>灵语桥 · 九十秒路演手卡</title>
<style>
@page { size:A4; margin:0 }
@font-face{font-family:Song;src:url(${source('art/fonts/song.ttf')})}
@font-face{font-family:Body;src:url(${source('art/body.woff2')})}
@font-face{font-family:Brush;src:url(${source('art/fonts/brush.ttf')})}
*{box-sizing:border-box}body,article,h1,p,blockquote{margin:0}body{background:#bf996c;font:16px/1.48 Song,Body,"STSong",SimSun,serif;color:#3d2a20}
article{background:linear-gradient(130deg,#fff1d8cb,#fff8edf5),url(${source('art/paper.webp')});width:100%;max-width:794px;margin:auto;min-height:1122px}
header{position:relative;height:248px;padding:39px 0 0 49px;background:url(${source('art/garden.webp')}) center 34%/cover no-repeat}
header:after{position:absolute;content:'';left:0;right:0;bottom:0;height:30%;background:linear-gradient(transparent,#fdf0d8)}
h1{font:76px/1.25 Brush,serif;color:#3e2017;letter-spacing:.08em;margin:8px 0 7px}
.kicker{display:flex;align-items:center;gap:8px;font-size:15px;color:#892b21;letter-spacing:.09em}
.kicker img{width:27px;height:27px}
header p{letter-spacing:.07em;color:#6d442f;font-size:17px}
main{padding:2px 45px 20px}
section{display:flex;align-items:center;gap:23px;border-bottom:1px solid #c88e5e61;min-height:136px;padding:12px 0;break-inside:avoid}
section:last-child{border:0}
.art{width:100px;flex:none;height:104px;border-radius:50px 50px 6px 6px;border:1px solid #ae723b66;background-image:url(${source('art/emblems.webp')});background-size:400% auto;background-repeat:no-repeat}
.art0{background-image:url(${source('art/lake.webp')});background-size:auto 115%;background-position:33% 20%}.art1{background-position:0% 47%}.art2{background-position:33.33% 42%}.art3{background-position:100% 18%}
.art4{background-image:url(${source('art/table.webp')});background-size:auto 200%;background-position:82% 100%}
.body{flex:1;min-width:0}
.head{display:flex;align-items:center;justify-content:space-between;gap:9px;line-height:1.38}
b{font-size:21px;letter-spacing:.048em;font-weight:600}
span{color:#825234;font-size:14px;white-space:nowrap;letter-spacing:.035em}
section p{margin:6px 0;font-size:15px;line-height:1.5;color:#553322}
blockquote{color:#942b20;font-size:17px;line-height:1.48}
footer{background:#f5e3c4;padding:17px 22px 16px;border-left:3px solid #a93526;margin-top:10px;color:#63422f}
footer b{display:block;color:#832d1e;font-size:17px;margin-bottom:5px}footer p{font-size:14.5px;line-height:1.62;margin-top:2px}
@media screen and (max-width:675px){
 header{height:35vw;padding:5vw 0 0 5vw}.kicker{font-size:2.3vw;gap:1.1vw}.kicker img{width:4vw;height:4vw}h1{font-size:10.5vw;margin:1.7vw 0 1vw}header p{font-size:2.7vw;letter-spacing:0}
 main{padding:0 5vw 6vw}section{gap:15px;padding:18px 0;align-items:flex-start}.head{align-items:flex-start;flex-direction:column-reverse;gap:4px}.art{width:17vw;height:23vw;margin-top:4px}
 section p{font-size:16px;margin-block:10px}b{font-size:19px;letter-spacing:0}blockquote{font-size:17px}
 footer{padding:15px}footer p{font-size:15px}
}
</style></head><body><article>
<header><div class="kicker"><img alt="" src="${source('mark.svg')}">桃花共读 · 九十秒路演手卡</div><h1>灵语桥</h1><p>同一次改约，两个人的读法。</p></header>
<main>${blocks}
<footer><b>上场前，先把园子准备好</b>
<p>大屏保持未登录，开启乐声。手机同网扫码，各自注册并确认同行。演示只用虚构案例。</p>
<p>麦克风不可用时，选择录音或键盘听写。无法互访就打开「桃花共读.html」或播放短片。</p>
<p>同机五幕退出即清空。需要留存时用双机账号，两人都同意后才会收进桥灯。</p>
</footer></main></article></body></html>`
fs.writeFileSync('release/路演手卡.html',html)
if(fs.existsSync('.engine/body.ttf')){
 let page=html
 for(const [resource,file] of [['art/body.woff2','.engine/body.ttf'],['art/fonts/song.ttf','art/fonts/song.ttf'],['art/fonts/brush.ttf','art/fonts/brush.ttf']])page=page.replace(source(resource),pathToFileURL(file).href)
 fs.writeFileSync('.engine/hand.html',page.replaceAll('font-family:Brush;','font-family:LingBrush;').replace('76px/1.25 Brush,','76px/1.25 LingBrush,'))
}

