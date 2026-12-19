import {useEffect, useLayoutEffect, useRef} from 'react'
import {createPortal} from 'react-dom'
import {SkipForward} from 'lucide-react'
import {LeafPainting} from './LeafPainting'
import {sceneArt} from './media'
import {approachTime, definitions, impact, motion, petals} from './scene'
import {person} from './figures'
import {at, clamp, ease, group, line, mix, n, oval, path, repeat} from './ink'
import {feedback} from './sound'
import './leaf.css'
import './chapter-spread.css'

const titles = ['落子', '听潮', '寻根', '结灯'] as const
const seals = {empty:'', draft:'草稿', waiting:'待合', private:'自留', open:'已开'}
const subjects = ['走到岸边，投下一颗石子', '两道水纹在桥下交汇', '俯身拨开落花，看见水下的桃根', '两人走到桥心，合拢手中的灯']
type SpreadProps = {
  next:number
  states:ReadonlyArray<keyof typeof seals>
  onOpen:(index:number,rect:DOMRect)=>void
}

export function ChapterSpread({next, states, onOpen}:SpreadProps) {
  // Start the shared backdrop after the paper plates, before the first tap.
  // A saver connection, a quiet visit or a portable file needs no extra fetch.
  useEffect(()=>{
    const nav = window.navigator as Navigator & {connection?:{saveData?:boolean}}
    if(nav.connection?.saveData || /jsdom/i.test(nav.userAgent) || location.protocol==='file:' ||
       document.documentElement.dataset.motion==='quiet' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
    const lake = new window.Image()
    lake.fetchPriority = 'low'
    lake.src = sceneArt('lake')
  },[])
  return <div className="j-cards chapter-spread" role="group" aria-label="桃花共读四张牌">
    {titles.map((name,i)=>{
      const state = states[i] ?? 'empty'
      const label = [name,seals[state],i===next?'从这里继续':''].filter(Boolean).join('，')
      return <button key={name} type="button" className={'j-card cs-card j-'+i}
        data-index={i} data-state={state} aria-label={label} aria-haspopup="dialog"
        aria-current={i===next?'step':undefined} onClick={e=>onOpen(i,e.currentTarget.getBoundingClientRect())}>
        <span className="cs-print" aria-hidden="true"><LeafPainting name={name} preview/></span>
        <span className="cs-sign" aria-hidden="true">{name}<span className="cs-seal">{seals[state]||'壹贰叁肆'[i]}</span></span>
      </button>
    })}
  </div>
}

const aim = {x:490, y:566}
const durations = [2.36, 1.45, 1.88, 2.37]
const {sin, abs, min, max, PI} = Math

// Five petals, their centres and water reflections are shared across the two middle chapters.
const bloom = repeat(5,i=>group('rotate('+i*72+')',
  path('M0 0C-14 -7 -9 -21 -2 -16Q4 -23 8 -15Q11 -7 0 0','#f6a18a')+
  path('M-6 -14Q-13 -7 0 0Q-6 -8 -6 -14','#ffead0')+
  line('M0 0L3 -10M0 0L-5 -8','#cb553b',1.1,.86)))+oval(0,0,3.6,3.6,'#ffe19b')
function blossom(x:number,y:number,size:number,turn:number) {
  return group(at(x,y,size),oval(0,5,20,6,'#853524',.27)+
    line('M-24 1Q-19 11 18 7M12 -6Q35 -2 19 5','#ffe2a5',1.6,.9)+
    group('scale(1 .58) rotate('+n(turn)+')',bloom))
}

// The root starts under the stone ledge. The wrist pushes the flowers outwards,
// then the water clears and reveals the darker heartwood under a fine gold edge.
const fibres = [
  'M278 534C320 535 323 559 358 571L381 573Q397 588 429 584C456 601 465 590 486 611Q501 623 512 627L539 628Q563 646 590 649',
  'M349 567C362 570 383 553 404 567L428 575Q461 560 477 569T532 580',
  'M409 583C430 588 408 616 436 638C445 661 476 654 482 680Q484 693 503 703',
  'M438 589Q458 579 481 591T540 610',
  'M490 615Q522 630 555 615Q573 618 573 611T607 599',
  'M439 647Q418 661 449 682',
  'M379 574Q394 599 380 610L376 629M384 608L399 624',
  'M519 628Q530 651 555 670M539 656L541 676',
]
function roots(t:number) {
  const bend = mix(.24,1,ease(t/.62)), bow = ease((t-.1)/.56)
  const part = ease((t-.63)/.62), settle = ease((t-1.02)/.68)
  const wrist = 123+39*bow+29*part-50*settle
  const girl = person({t,x:155,y:540,scale:1,girl:true,pace:0,bend,bow,reach:1,
    wind:sin(4*t)*.6,mode:'stone',release:1,hold:[wrist,-183+174*bow-72*settle]})
  const wood = path('M273 547Q301 525 324 554Q339 564 352 563L358 569C380 565 388 577 409 580Q421 580 441 590Q422 584 422 595Q419 588 403 586C368 571 344 584 328 559Q298 537 273 547Z',
    '#794126','opacity="'+(.64*ease((t-.59)/.51))+'"')+fibres.map((d,i)=>{
    const show = ease((t-.60-(i?i*.058+.10:0))/.83)
    const stroke = 'pathLength="1" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="'+(1-show)+'"'
    const width = [5.5,3.1,3.3,2.3,1.9,1.6,1.5,1.4][i]
    return line(d,'#75432e',width,.61*show,stroke)+line(d,'#f8ca85',width*.34,.85*show,stroke+' transform="translate(0 -1.6)"')
  }).join('')
  const water = oval(419,593,229,147,'url(#sl-glow)',.51*part)+wood+
    repeat(10,i=>line('M'+n(355+i*20+sin(5*t+i)*5)+' '+(573+i*10)+'q19 2 44 0','#ffdfa9',1.8,.66*part))
  const flowers = repeat(5,i=>blossom(332+14*i+part*(66+19*i),536+sin(i*12)*12+part*(i%2?28:-30),
    .35+(i%3)*.19,36*i+part*64))
  return water+flowers+oval(155,543,123,11,'#6b291f',.18)+girl+petals(t,7)
}

// While the two people walk, each half follows its palm in scene.meeting's
// joint space. At rest the edges coincide with the single shade at (836,110.53).
const halves = ['left','right'].map((side,i)=>
  '<clipPath id="cs-'+side+'"><rect x="'+(i?0:-60)+'" y="-55" width="60" height="180"/></clipPath>').join('')
function carrying(t:number) {
  return repeat(2,i=>{
    const u = clamp((t-i*.04)/.73), direction = i?1:-1, scale = i?.462:.454
    const stride = -direction*sin(PI*5*u)*sin(PI*u)
    const distance = 97+(1-ease(u))*(i?158:168)
    const reach = ease((t-.31)/.4)
    const x = 836+direction*(distance-97+(89-12*stride)*scale*(1-reach))
    const y = 110.53+.00012*(distance**2-97**2)+3*abs(stride)+(-41-i+9*stride)*scale*(1-reach)
    return group(at(x,y,.61),
      '<g clip-path="url(#cs-'+(i?'right':'left')+')"><use href="#ly-shell"/><use href="#ly-weave"/>'+
      '<use href="#ly-fringe" transform="translate(0 69)"/></g>'+
      line('M0 -46V47','#ffce75',1.5,1-ease((t-.57)/.18)))
  })
}

function frame(index:number,t:number,aspect:number) {
  if(index===2)return roots(t)
  const ink = motion(index,t,t,aim)
  if(index===1){
    // Keep both centres in view on a narrow phone. The paint and flowers stay at their native scale.
    const spacing = min(1,1.45*aspect)
    return group('translate(791 0) scale('+spacing+' 1) translate(-791 0)',ink)+
      blossom(791-205*spacing,565+2*sin(t*6),1.3,27*t)+blossom(791+204*spacing,514+sin(t*7),1.12,-21*t)
  }
  if(index===3&&t<.84)return '<g class="cs-joining">'+ink+'</g>'+carrying(t)
  return ink
}

// Portrait crops follow the hand toward the stone. The last shot is framed
// from the bridge crest down to the reflection even on short landscape screens.
function view(index:number,t:number,aspect:number) {
  const follow = ease((t-.04)/.74)
  const width = min(1672,941*aspect,[1672,1672,1180-130*ease(t/1.65),1310-142*ease(t/1.68)][index])
  const height = width/aspect
  const x = [min(836, max(245,width/2)+follow*150),791,310,836][index]
  const y = [387,385,413+74*ease(t/.98),0][index]
  const left = max(0,min(1672-width,x-width/2))
  const top = max(0,min(941-height,y-height/2))
  return [left,top,width,height].map(n).join(' ')
}

function sceneTime(index:number,s:number) {
  // Shorten the approach, keeping the release, flight and impact continuous.
  if(index===0)return s<1.18?mix(-approachTime,0,s/1.18):(s-1.18)*1.23
  return s
}
const sounds:[number,Parameters<typeof feedback>[0]][][] = [
  [[-3.23,'step'],[-2.27,'step'],[impact(aim),'stone']],
  [[0,'near'],[.12,'far'],[.56,'meet']],
  [[.59,'near'],[.9,'root']],
  [[.21,'step'],[.5,'step'],[.78,'paper'],[1.12,'lit']],
]

export function ChapterAction({index,onDone}:{index:number;onDone:()=>void}) {
  const canvas = useRef<SVGSVGElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const callback = useRef(onDone)
  const finished = useRef(-1)
  callback.current = onDone
  function finish() {
    if(finished.current===index)return
    finished.current = index
    callback.current()
  }
  useLayoutEffect(()=>{
    const svg = canvas.current
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if(!svg || !titles[index] || /jsdom/i.test(window.navigator.userAgent) || !window.requestAnimationFrame ||
       reduced?.matches || document.documentElement.dataset.motion==='quiet'){
      finish()
      return
    }
    skip.current?.focus({preventScroll:true})
    svg.innerHTML = definitions+'<defs>'+halves+'</defs><image width="1672" height="941" preserveAspectRatio="none"/><g/>'
    const lake = svg.querySelector('image')!
    lake.setAttribute('href',sceneArt('lake'))
    const layer = svg.lastElementChild!
    let aspect = 1, token = 0, last = -1, previous = -Infinity
    const start = performance.now()
    const duration = durations[index]
    const resize = ()=>{aspect = (svg.clientWidth||window.innerWidth)/(svg.clientHeight||window.innerHeight)}
    const tick = (now:number)=>{
      if(finished.current===index)return
      const s = max(0,(now-start)/1000)
      if(s>=duration||document.hidden||reduced?.matches){finish();return}
      token = window.requestAnimationFrame(tick)
      if(s-last<.028)return
      const t = sceneTime(index,s)
      svg.setAttribute('viewBox',view(index,t,aspect))
      layer.innerHTML = frame(index,t,aspect)
      for(const [time,sound] of sounds[index]){
        if(previous<time && time<=t)feedback(sound)
      }
      previous = t
      last = s
    }
    const key = (e:KeyboardEvent)=>{
      if(e.key==='Tab'){e.preventDefault();skip.current?.focus();return}
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish()}
    }
    resize()
    window.addEventListener('resize',resize)
    window.addEventListener('keydown',key,true)
    const timer = window.setTimeout(finish,duration*1000+60)
    tick(start)
    return ()=>{
      window.clearTimeout(timer)
      window.cancelAnimationFrame(token)
      window.removeEventListener('resize',resize)
      window.removeEventListener('keydown',key,true)
    }
  },[index])
  return createPortal(<div className="chapter-action" role="dialog" aria-modal="true" aria-label={subjects[index]}>
    <button ref={skip} type="button" onClick={finish} aria-label={'跳过'+titles[index]+'动画'}>
      <svg ref={canvas} aria-hidden="true" preserveAspectRatio="xMidYMid slice" focusable="false"/>
      <span>跳过<SkipForward size={15}/></span>
    </button>
  </div>,document.body)
}
