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
  // No real microphone or speech service on the runner. Check the two available
  // layouts deterministically, including WebKit without a speech recognizer.
  await context.addInitScript(voice=>{
   class Recognition {
    start(){this.onstart?.()}
    stop(){
     const result=Object.assign([{transcript:'我想把周日留给你。'}],{isFinal:true})
     this.onresult?.({resultIndex:0,results:[result]})
     this.onend?.()
    }
    abort(){this.onend?.()}
   }
   for(const name of ['SpeechRecognition','webkitSpeechRecognition']){
    Object.defineProperty(window,name,{configurable:true,value:voice?Recognition:undefined})
   }
  },kind==='chrome')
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
   await page.screenshot({path:folder+kind+'-'+name+'.jpg',type:'jpeg',quality:86,fullPage:full,animations:'disabled',timeout:12000})
  }
  await page.goto(url,{waitUntil:'networkidle',timeout:30000})
  await find('.hb-home').waitFor()
  console.log(kind,await page.title(),await page.locator('script[type=module]').first().getAttribute('src'))
  async function audit(name,width,height,factor=1,take=false){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>{window.scrollTo(0,0);const flow=document.querySelector('.page-flow');if(flow)flow.scrollTop=0})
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
    // A closed details element can expose layout boxes for its unpainted answer.
    // The cards underneath a reading panel are inert until the user closes it.
    const visible=el=>!!el.getClientRects().length&&!el.closest('[hidden],[inert],details:not([open]) > :not(summary)')&&getComputedStyle(el).visibility==='visible'
    const $=s=>Array.from(document.querySelectorAll(s)).filter(visible)
    const message=new Set()
    const label=el=>el.tagName.toLowerCase()+'.'+(el.getAttribute('class')||'')+':'+el.textContent.trim().slice(0,12)
    if(document.documentElement.scrollWidth>innerWidth+2)message.add('page overflow')
    const overlap=(a,b,gap=2)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>gap&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>gap
    const peers=[
     '.hb-back,.hb-contents,.hb-top h1,.hb-progress','.hb-cover h2,.hb-cover p,.hb-caption,.hb-cover .btn,.hb-art',
     '.hb-steps>li,.hb-aside,.hb-index,.hb-faq,.hb-actions','.hb-result,.hb-results h2,.hb-suggestions,.hb-results>.hb-plain',
     '.hb-nav a,.hb-toc-title','.hb-actions button','.hb-index a','.hb-faq details',
     '.at-home .brand,.at-home .tools,.intro h1,.intro p,.hb-home,.entries .entry,.garden-foot',
     '.hb-target,.hb-leave,.hb-practice .j-tools>div>button','.hb-cue,.hb-practice .voice-field,.hb-practice .quiet-lock',
     '.j-card','.j-head h1,.j-exit','.mast .tools button','.nav-menu.is-open button','.dock button'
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
    const picked=$('.handbook :is(h1,h2,h3,p,summary,strong,button,a,.hb-word,.hb-result>small,.hb-result>span),.hb-target,.hb-leave,.mast .brand,.mast .tools,.mast .join,.mast .nav-menu button,.at-home .entry,.entry strong,.entry small,.garden-foot,.intro h1,.intro p,.hb-home,.j-card strong,.j-card .j-way,.j-card .j-sub,.hb-cue,.hb-cue span,.j-exit')
    for(const el of picked){
     const rect=el.getBoundingClientRect()
     if(rect.left< -2||rect.right>innerWidth+2)message.add('outside '+label(el))
     if(rect.width&&el.clientWidth&&el.scrollWidth>el.clientWidth+3)message.add('wider '+label(el)+' '+el.scrollWidth+'/'+el.clientWidth)
     if(el.clientHeight&&el.scrollHeight>el.clientHeight+4&&['hidden','clip'].includes(getComputedStyle(el).overflowY))message.add('clipped '+label(el))
    }
    for(const el of $('.entry strong')){
     const rect=el.getBoundingClientRect(),card=el.closest('.entry').getBoundingClientRect()
     if(rect.right>card.right+1||rect.left<card.left-1||rect.height>parseFloat(getComputedStyle(el).lineHeight)*1.6)message.add('entry label '+label(el))
    }
    const view=$('.with-dock .page-flow')[0],nav=$('.with-dock .dock')[0]
    if(nav){
     if(!view||overlap(view.getBoundingClientRect(),nav.getBoundingClientRect(),1))message.add('dock overlaps document')
     if(nav.getBoundingClientRect().bottom>innerHeight+1)message.add('dock offscreen')
     if(view&&view.scrollWidth>view.clientWidth+2)message.add('document width')
    }
    if($('main.garden').length){
     if($('.at-home .entry strong').map(el=>el.textContent).join(' ')!=='单人灵语 双人灵语')message.add('home entries')
     const tools=$('.at-home .mast .tools')[0]
     const brand=$('.at-home .mast .brand')[0]
     if(!brand||brand.textContent!=='灵语桥'||!$('.at-home .brand img').length||Math.abs(brand.getBoundingClientRect().left-brand.parentElement.getBoundingClientRect().left)>1)message.add('missing or misaligned home brand')
     if(document.querySelector('.at-home :is(.nav-menu,.nav-trigger,.dock)'))message.add('unexpected home navigation')
     if($('.at-home .mast button').map(el=>el.className).join(' ')!=='brand song bell tuning switch')message.add('missing home controls')
     if(!tools||Math.abs(tools.getBoundingClientRect().right-tools.parentElement.getBoundingClientRect().right)>1)message.add('home controls not aligned right')
    }
    for(const el of $('.shell main :is(h1,h2,h3,p,button,textarea,summary),.shell .nav-menu.is-open button')){
     const rect=el.getBoundingClientRect()
     if(el.closest('.j-shade,.at-cards,.j-front,.handbook,.rolling,.j-finale'))continue
     if(rect.left < -3||rect.right>innerWidth+3)message.add('edge '+label(el))
    }
    const words=[]
    for(const el of $('.handbook,.shell:not(.full-scene) .mast,.panel,.garden .intro,.garden .home-footer,.hb-practice .j-tools,.hb-practice .j-card,.hb-practice .j-focus')){
     const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
     while(walker.nextNode()){
      const node=walker.currentNode,owner=node.parentElement
      if(!node.nodeValue.trim()||!visible(owner)||owner.closest('svg,style,script'))continue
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
   if(issues.issues.length)console.log(id,issues.issues.slice(0,5))
   if(take||(name==='home'&&kind==='chrome'&&[360,375,414,430,568,667,768].includes(width))||issues.issues.length&&outcomes.filter(i=>i.issues.length).length<9){
    await shot([name,width,factor].join('-'))
    if(factor===1&&width===390&&kind==='chrome'&&['home','guide','voice','search'].includes(name))await shot('phone-'+name,false)
   }
   if(factor!==1)await page.evaluate(()=>document.querySelectorAll('[data-before]').forEach(el=>{el.style.fontSize=el.dataset.before;delete el.dataset.before}))
  }
  async function across(name,scale=false){
   for(const [w,h] of dims){
    await audit(name,w,h,1,screens.has(w))
    if(scale&&[320,390,844,1440].includes(w)){
     await audit(name,w,h,1.4,w===390)
     await audit(name,w,h,2)
    }
   }
   await page.setViewportSize({width:390,height:844})
  }
  await across('home')
  await click('.mast .tuning')
  await find('.preferences').waitFor()
  for(const [width,height] of [[320,568],[375,667],[390,844],[667,375],[844,390]]){
   await page.setViewportSize({width,height})
   await click('.nav-trigger')
   await find('.nav-menu.is-open').waitFor()
   const menu=await page.evaluate(()=>{
    const nav=document.querySelector('.nav-menu.is-open')
    return {width:nav.clientWidth,scroll:nav.scrollWidth}
   })
   if(menu.scroll>menu.width+2)errors.push([kind,width,'menu overflow',menu])
   if(width===320||width===844)await shot('menu-'+width,false)
   await click('.nav-trigger')
  }
  await page.setViewportSize({width:390,height:844})
  await click('.mast .brand')
  await click('.hb-home')
  await find('.hb-first').waitFor()
  await across('guide',true)
  async function openFaq(name){
   const summary=page.locator('.hb-faq summary')
   assert.ok(await summary.count()>0)
   for(const node of await summary.all())await node.click()
   assert.equal(await page.locator('.hb-faq details[open]').count(),await summary.count())
   for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]){
    await audit(name,w,h,1,w===390)
    await audit(name,w,h,2)
   }
   await page.setViewportSize({width:390,height:844})
   await page.locator('.hb-actions .hb-next').scrollIntoViewIfNeeded()
   assert.ok(await page.locator('.hb-actions .hb-next').evaluate(el=>{const rect=el.getBoundingClientRect();return rect.bottom<=innerHeight+1&&rect.top>=-1}))
   await page.evaluate(()=>window.scrollTo(0,0))
  }
  await openFaq('first-answers')
  await click('.hb-contents')
  await find('.hb-nav.is-shown').waitFor()
  for(const [w,h] of [[320,568],[375,667],[390,844],[768,1024]])await audit('toc',w,h,1,w===390)
  await page.setViewportSize({width:390,height:844})
  await click('.hb-nav a[href="#guide/voice"]')
  await find('.hb-cover.hb-first').waitFor({state:'hidden'})
  await across('voice',true)
  await openFaq('voice-answers')
  await find('.hb-search input').fill('撤回')
  assert.equal(await find('.hb-result').getAttribute('href'),'#guide/sharing')
  await across('search',true)
  await click('.hb-result')
  await find('.hb-faq summary').click()
  await shot('sharing-open')
  for(const id of ['solo','cards','together','sharing','daily','lights','profile','memory','visits']){
   await click('.hb-contents')
   await click('.hb-nav a[href="#guide/'+id+'"]')
   await find('.hb-sheet').waitFor()
   await page.evaluate(()=>document.querySelectorAll('.hb-faq details').forEach(el=>el.open=true))
   for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]){
    await audit('read-'+id,w,h,1,w===390&&kind==='chrome')
    if(w===320)await audit('read-'+id,w,h,1.4)
   }
   await page.setViewportSize({width:390,height:844})
  }
  await click('.hb-contents')
  await click('.hb-nav a[href="#guide/start"]')
  await click('.hb-first .primary')
  await find('.hb-practice .j-0').waitFor()
  await across('practice')
  await click('.hb-practice .j-0')
  await find('.hb-practice textarea').waitFor()
  await across('write')
  await page.setViewportSize({width:320,height:568})
  const example=page.getByRole('button',{name:'用改约示例',exact:true}).last()
  await example.scrollIntoViewIfNeeded()
  await example.click()
  await page.setViewportSize({width:390,height:844})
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
  for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[1366,768],[1812,1244]]){
   await page.setViewportSize({width:w,height:h})
   await settle()
   const reachable=await page.evaluate(async()=>{
    const scene=document.querySelector('.j-finale')
    scene.scrollTop=scene.scrollHeight
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const lantern=scene.querySelector('[data-lamp="painted"]')
    const note=scene.querySelector('.end-note')
    const hit=[...note.querySelectorAll('button')].every(el=>{
     const r=el.getBoundingClientRect()
     return r.width>0&&r.top>=0&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    })
    const lit=!!lantern&&!!scene.querySelector('[data-lamp-reflection]')&&lantern.getBoundingClientRect().width>12
    scene.scrollTop=0
    return hit&&lit&&note.querySelector('h1').offsetHeight>0&&note.querySelector('p').offsetHeight>0
   })
   assert.ok(reachable,'lamp and buttons must be reachable at '+w+'x'+h)
   if([320,390,568,844,1812].includes(w))await shot('finish-'+w,false)
  }
  await page.setViewportSize({width:390,height:844})
  await click('.end-note .btn.primary')
  await find('.hb-first').waitFor()
  console.log(kind,'practice complete')
  async function route(hash){
   await page.evaluate(s=>{location.hash=s},hash)
   await page.waitForTimeout(130)
   await settle()
  }
  for(const screen of ['single','duo','solo','profile','read','daily','lights','letters','album','visits','connect','settings','echoes']){
   await route(screen)
   for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]){
    await audit(screen,w,h,1,w===390&&kind==='chrome')
   }
   await page.setViewportSize({width:390,height:844})
   if(['profile','settings','echoes'].includes(screen)){
    await settle()
    const reachable=await page.evaluate(async()=>{
     const view=document.querySelector('.with-dock .page-flow')
     view.scrollTop=view.scrollHeight
     await new Promise(r=>requestAnimationFrame(r))
     const last=view.querySelector('main')
     return !!last&&last.getBoundingClientRect().bottom<=document.querySelector('.dock').getBoundingClientRect().top+1
    })
    assert.ok(reachable,screen+' must be readable to the end')
    if(kind==='chrome')await shot(screen+'-end',false)
   }
   if(screen==='solo'){
    await find('textarea').fill('我有点在意今天的事。')
    await click('.nav-trigger')
    await page.locator('.nav-menu.is-open button').filter({hasText:'新手指南'}).click()
    await find('.hb-cover').waitFor()
    assert.equal(await find('.hb-caption').textContent(),'观心')
    await click('.hb-back')
    assert.equal(await find('textarea').inputValue(),'我有点在意今天的事。')
    await click('.mic-key')
    await find('.speech.expanded').waitFor()
    if(kind==='chrome'){
     await press('说好了')
     const review=find('[aria-label="校对语音文字"]')
     await review.waitFor()
     assert.equal(await review.inputValue(),'我想把周日留给你。')
    }else{
     assert.match(await find('.speech.expanded').textContent(),/键盘|输入法/)
    }
    assert.equal(await find('textarea').inputValue(),'我有点在意今天的事。')
    await shot('microphone')
    const reach=await page.evaluate(async()=>{
     const view=document.querySelector('.with-dock .page-flow')
     view.scrollTop=view.scrollHeight
     await new Promise(r=>requestAnimationFrame(r))
     return view.querySelector('.sy').getBoundingClientRect().bottom<=document.querySelector('.dock').getBoundingClientRect().top+1
    })
    assert.ok(reach,'voice controls must scroll above the navigation')
    await shot('voice-end',false)
    await click('[aria-label="取消语音输入"]')
    await find('.mic-key').waitFor()
    assert.equal(await find('textarea').inputValue(),'我有点在意今天的事。')
   }
  }
  await page.setViewportSize({width:390,height:844})
  await route('visits/game')
  await click('.choice-face')
  await find('.choice-overlay[open]').waitFor()
  await shot('game-card',false)
  await click('.choice-overlay .choice-dismiss')
  assert.equal(await page.locator('.choice-face[aria-pressed=true]').count(),0)
  await click('.choice-face')
  await press('选这张')
  assert.equal(await page.locator('.choice-face[aria-pressed=true]').count(),1)
  await route('home')
  await click('.first-names button')
  await find('.named-dialog[open]').waitFor()
  await shot('nickname',false)
  await click('.named-dialog .btn.ghost')
  await page.setViewportSize({width:844,height:390})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await route('scroll')
  const analyzeHeads=()=> {
   const faces=[...document.querySelectorAll('.j-screen [data-scene-face]')]
   const settings=[...document.querySelectorAll('.rolling .j-tools button:not([hidden])')]
   const issues=[]
   for(const face of faces){
    const f=face.getBoundingClientRect()
    for(const control of settings){
     const r=control.getBoundingClientRect()
     if(Math.min(r.right,f.right)>Math.max(r.left,f.left)&&Math.min(r.bottom,f.bottom)>Math.max(r.top,f.top))issues.push('covered face '+face.dataset.sceneFace)
    }
    if(innerWidth>innerHeight&&(f.left<0||f.right>innerWidth||f.bottom>innerHeight||f.top<0))issues.push('face off screen '+face.dataset.sceneFace)
   }
   if(faces.length!==2)issues.push('expected two figures')
   return {issues,screen:[innerWidth,innerHeight],lines:0}
  }
  await find('.drop-action').waitFor({timeout:22000})
  await find('.drop-action').focus() // Retain explicit aim until all shoreline viewports have been checked.
  for(const [w,h] of dims){
   await page.setViewportSize({width:w,height:h})
   await settle()
   const a=await page.evaluate(analyzeHeads)
   outcomes.push({id:[kind,'riverside',w,h,1].join('-'),...a})
   if(a.issues.length)console.log(kind,w,h,'scene',a.issues)
   if([320,390,568,667,844,915,1366].includes(w))await shot('water-'+w,false)
  }
  await page.setViewportSize({width:844,height:390})
  await shot('throw',false)
  await find('.drop-action').tap()
  await find('.j-card').waitFor({timeout:11000})
  await page.waitForTimeout(620)
  await click('.j-card.j-0')
  await find('.j-focus').waitFor()
  await page.waitForTimeout(520)
  await shot('first-stone',false)
  await click('.j-exit')
  await find('.j-focus').waitFor({state:'hidden'})
  await route('story/cards')
  for(const [index,title] of ['落子','听潮','寻根','结灯'].entries()){
   await click('.j-card.j-'+index)
   await find('.j-focus').waitFor()
   assert.equal(await find('.j-focus').getAttribute('aria-label'),title)
   await page.waitForTimeout(360)
   await shot('open-'+index,false)
   await click('.j-exit')
   await find('.j-focus').waitFor({state:'hidden'})
  }
  console.log(kind,'page tour, draft, microphone UI, stone and four cards complete')
  await context.close()
 }finally{await browser.close()}
}
await Promise.all([[chromium,'chrome'],[webkit,'webkit']].map(async ([engine,name])=>{
 try{await review(engine,name)}catch(e){errors.push([name,e.message.slice(0,600)]);console.log(name,'test failed',e.message.slice(0,650))}
}))
outcomes.sort((a,b)=>a.id.localeCompare(b.id))
fs.writeFileSync(folder+'report.json',JSON.stringify({outcomes,errors},null,2))
const count=outcomes.filter(o=>o.issues.length).length
console.log(outcomes.length,'layout checks',count,'to review',errors.length,'run errors')
assert.ok(!count&&!errors.length)

