// Run this interactive viewport test from an isolated cloud runner, never on the user's desktop.
import fs from 'node:fs'
import assert from 'node:assert/strict'
if(!process.env.GITHUB_ACTIONS)throw Error('Use the isolated cloud runner for browser tests.')
const {chromium,webkit}=await import('playwright')
const url='https://le3334515-tech.github.io/lingyu-bridge/?review='+Date.now()
const folder='screens/'
fs.mkdirSync(folder,{recursive:true})
const outcomes=[],errors=[],screens=new Set([320,390,844,1440])
const dims=[[320,568],[360,740],[375,667],[390,844],[414,896],[430,932],[568,320],[667,375],[740,360],[768,1024],[812,375],[844,390],[915,412],[1024,768],[1366,768],[1440,900],[1920,1080]]
async function review(engine,kind){
 const browser=await engine.launch({headless:true,...(kind==='chrome'?{channel:'chrome'}:{})})
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'reduce'})
  const page=await context.newPage()
  page.setDefaultTimeout(7000)
  page.on('pageerror',e=>errors.push([kind,'runtime',e.message]))
  page.on('response',r=>{if(r.status()>=400)errors.push([kind,r.url().split('/').pop(),r.status()])})
  page.on('request',r=>{if(r.url().includes('/api/'))errors.push([kind,'hosted version requested the private API'])})
  const find=sel=>page.locator(sel).first()
  const click=async sel=>find(sel).click()
  const press=async text=>page.getByRole('button',{name:text,exact:true}).last().click()
  const settle=async()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))})
  const shot=async(name,full=true)=>{
   await settle()
   await page.screenshot({path:folder+kind+'-'+name+'.png',fullPage:full,animations:'disabled',timeout:12000})
  }
  await page.goto(url,{waitUntil:'networkidle',timeout:30000})
  await find('.hb-home').waitFor()
  console.log(kind,await page.title(),await page.locator('script[type=module]').first().getAttribute('src'))
  async function audit(name,width,height,factor=1,take=false){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>{window.scrollTo(0,0)})
   await settle()
   if(factor!==1){
    await page.evaluate(n=>{
     const nodes=Array.from(document.querySelectorAll('.handbook :is(button,a,span,h1,h2,h3,small,strong,p,summary,input,b,svg)'))
     const sizes=nodes.map(el=>parseFloat(getComputedStyle(el).fontSize))
     nodes.forEach((el,i)=>{el.dataset.before=el.style.fontSize;el.style.fontSize=(sizes[i]*n)+'px'})
    },factor)
    await settle()
   }
   const issues=await page.evaluate(()=>{
    const $=s=>Array.from(document.querySelectorAll(s)).filter(el=>el.getClientRects().length)
    const message=new Set()
    const label=el=>el.tagName.toLowerCase()+'.'+(el.getAttribute('class')||'')+':'+el.textContent.trim().slice(0,12)
    if(document.documentElement.scrollWidth>innerWidth+2)message.add('page overflow')
    const overlap=(a,b,gap=2)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>gap&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>gap
    const peers=[
     '.hb-back,.hb-contents,.hb-top h1,.hb-progress','.hb-cover h2,.hb-cover p,.hb-caption,.hb-cover .btn,.hb-art',
     '.hb-steps>li,.hb-aside,.hb-index,.hb-faq,.hb-actions','.hb-result,.hb-results h2,.hb-suggestions,.hb-results>.hb-plain',
     '.hb-nav a,.hb-toc-title','.hb-actions button','.hb-index a','.hb-faq details',
     '.at-home .brand,.at-home .tools,.at-home .nav-menu,.intro h1,.intro p,.intro-actions button,.hb-home,.entries .entry,.garden-foot',
     '.hb-target,.hb-leave,.hb-practice .j-tools>div>button','.hb-cue,.hb-practice .voice-field,.hb-practice .quiet-lock',
     '.j-card','.j-head h1,.j-exit'
    ]
    for(const sel of peers){
     const els=$(sel)
     for(let i=0;i<els.length;i++)for(const other of els.slice(i+1)){
      const el=els[i]
      if(el.contains(other)||other.contains(el))continue
      if(overlap(el.getBoundingClientRect(),other.getBoundingClientRect()))
       message.add('collision '+label(el)+' / '+label(other))
     }
    }
    const picked=$('.handbook :is(h1,h2,h3,p,summary,strong,button,a,.hb-word,.hb-result>small,.hb-result>span),.hb-target,.hb-leave,.at-home .brand,.at-home .tools,.at-home .join,.intro h1,.intro p,.hb-home,.j-card strong,.j-card .j-way,.j-card .j-sub,.hb-cue,.hb-cue span,.j-exit')
    for(const el of picked){
     const rect=el.getBoundingClientRect()
     if(rect.left< -2||rect.right>innerWidth+2)message.add('outside '+label(el))
     if(rect.width&&el.clientWidth&&el.scrollWidth>el.clientWidth+3)message.add('wider '+label(el)+' '+el.scrollWidth+'/'+el.clientWidth)
     if(el.clientHeight&&el.scrollHeight>el.clientHeight+4&&['hidden','clip'].includes(getComputedStyle(el).overflowY))message.add('clipped '+label(el))
    }
    const words=[]
    for(const el of $('.handbook,.hb-practice .j-tools,.hb-practice .j-card,.hb-practice .j-focus')){
     const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
     while(walker.nextNode()){
      const node=walker.currentNode,owner=node.parentElement
      if(!node.nodeValue.trim()||!owner.getClientRects().length||owner.closest('[hidden],svg,style,script'))continue
      const range=document.createRange()
      range.selectNodeContents(node)
      for(const rect of range.getClientRects()){
       if(!rect.width||!rect.height)continue
       for(const old of words)if(owner!==old.owner&&overlap(rect,old.rect,3))message.add('text '+label(owner)+' / '+label(old.owner))
       words.push({owner,rect})
      }
     }
    }
    return {issues:[...message],lines:words.length,screen:[innerWidth,innerHeight]}
   })
   const id=[kind,name,width,height,factor].join('-')
   outcomes.push({id,...issues})
   if(issues.issues.length)console.log(id,issues.issues.slice(0,3))
   if(take||issues.issues.length&&outcomes.filter(i=>i.issues.length).length<9)await shot([name,width,factor].join('-'))
   if(factor!==1)await page.evaluate(()=>document.querySelectorAll('[data-before]').forEach(el=>{el.style.fontSize=el.dataset.before;delete el.dataset.before}))
  }
  async function across(name,scale=false){
   for(const [w,h] of dims){
    await audit(name,w,h,1,screens.has(w))
    if(scale&&[320,390,844,1440].includes(w))await audit(name,w,h,1.4,w===390)
   }
   await page.setViewportSize({width:390,height:844})
  }
  await across('home')
  await click('.hb-home')
  await find('.hb-first').waitFor()
  await across('guide',true)
  await click('.hb-contents')
  await find('.hb-nav.is-shown').waitFor()
  for(const [w,h] of [[320,568],[375,667],[390,844],[768,1024]])await audit('toc',w,h,1,w===390)
  await page.setViewportSize({width:390,height:844})
  await click('.hb-nav a[href="#guide/voice"]')
  await find('.hb-cover.hb-first').waitFor({state:'hidden'})
  await across('voice',true)
  await find('.hb-search input').fill('撤回')
  assert.equal(await find('.hb-result').getAttribute('href'),'#guide/sharing')
  await across('search',true)
  await click('.hb-result')
  await find('.hb-faq summary').click()
  await shot('sharing-open')
  await click('.hb-contents')
  await click('.hb-nav a[href="#guide/start"]')
  await click('.hb-first .primary')
  await find('.hb-practice .j-0').waitFor()
  await across('practice')
  await click('.hb-practice .j-0')
  await find('.hb-practice textarea').waitFor()
  await across('write')
  await press('用改约示例')
  await press('选择分享片段')
  await click('.part')
  await shot('choose')
  await press('确认分享，交给云舟')
  await shot('handoff')
  await press('我是云舟，接过来')
  await click('.hb-practice .j-1')
  await press('用改约示例')
  await press('选择分享片段')
  await click('.part')
  await press('确认分享并揭晓')
  await find('.exchange').waitFor()
  await shot('exchange')
  await press('回看自己')
  await press('去结灯')
  await press('改约示例')
  await press('点亮桥灯')
  await find('.end-note').waitFor()
  await shot('finished')
  await click('.end-note .btn.primary')
  await find('.hb-first').waitFor()
  console.log(kind,'practice complete')
  await context.close()
 }finally{await browser.close()}
}
for(const [engine,name] of [[chromium,'chrome'],[webkit,'webkit']]){
 try{await review(engine,name)}catch(e){errors.push([name,e.message.slice(0,600)]);console.log(name,'test failed',e.message.slice(0,650))}
 fs.writeFileSync(folder+'report.json',JSON.stringify({outcomes,errors},null,2))
}
const count=outcomes.filter(o=>o.issues.length).length
console.log(outcomes.length,'layout checks',count,'to review',errors.length,'run errors')
assert.ok(!count&&!errors.length)

