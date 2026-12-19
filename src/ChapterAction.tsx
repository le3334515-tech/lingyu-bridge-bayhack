import {useLayoutEffect, useRef} from 'react'
import {createPortal} from 'react-dom'
import {SkipForward} from 'lucide-react'
import {sceneArt} from './media'
import {approachTime, bridgeStep, definitions, finale, impact, motion, petals} from './scene'
import {person} from './figures'
import {listeningView,listenTime,tideCue} from './tide'
import {at, clamp, ease, group, line, mix, n, oval, path, repeat} from './ink'
import {feedback} from './sound'
import './chapter-action.css'

const titles = ['落子', '听潮', '寻根', '结灯'] as const
const subjects = ['走到岸边，投下一颗石子', '微微前倾，拢手侧耳听潮，花瓣随波起伏', '俯身拨开落花，看见水下的桃根', '两人走到桥心，合拢手中的灯']

const aim = {x:490, y:566}
const durations = [3.32, listenTime, 2.85, 3.18]
const {sin, min, max, PI} = Math

// Five petals and their reflections in the shallows.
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
  const bend = mix(.48,1,ease(t/.79)), sweep = ease((t-.98)/.51)
  const lift = ease((t-1.47)/.77), settle = ease((t-1.72)/.93)
  const bow = .14+.51*ease((t-.13)/.84)-.39*settle
  const lean = 2+21*ease((t-.15)/.88)+8*sweep-24*settle
  // Resolve the wrist in torso space. The fingertips skim the surface even
  // while the shoulder continues to move over the planted knee.
  const a = lean*PI/180, c = Math.cos(a), s = sin(a), hip = -208+127*bend
  const x = 162+31*sweep+9*sin(PI*lift)-28*Math.cos(a+16*PI/180)
  const y = 3+9*sweep+4*sin(PI*sweep)-28*sin(a+16*PI/180)-hip
  const reach = ease((t-.33)/.68)*(1-lift)
  const girl = person({t:t+.85,x:174,y:543,scale:1,girl:true,pace:0,bend,bow,reach:1,
    leanIn:lean,wind:sin(3*t)*.48,mode:'stone',release:1,
    hold:[mix(88+10*bend,x*c+y*s,reach),mix(hip-13+7*bend,hip+y*c-x*s,reach)-13*sin(PI*lift)]})
  const part = ease((t-1.01)/.86)
  const wood = path('M273 547Q301 525 324 554Q339 564 352 563L358 569C380 565 388 577 409 580Q421 580 441 590Q422 584 422 595Q419 588 403 586C368 571 344 584 328 559Q298 537 273 547Z',
    '#794126','opacity="'+(.64*ease((t-1.04)/.56))+'"')+fibres.map((d,i)=>{
    const show = ease((t-1.08-(i?i*.049+.08:0))/.76)
    const stroke = 'pathLength="1" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="'+(1-show)+'"'
    const width = [5.5,3.1,3.3,2.3,1.9,1.6,1.5,1.4][i]
    return line(d,'#75432e',width,.61*show,stroke)+line(d,'#f8ca85',width*.34,.85*show,stroke+' transform="translate(0 -1.6)"')
  }).join('')
  const water = oval(419,593,229,147,'url(#sl-glow)',.51*part)+wood+
    repeat(10,i=>line('M'+n(355+i*20+sin(5*t+i)*5)+' '+(573+i*10)+'q19 2 44 0','#ffdfa9',1.8,.66*part))
  const flowers = [[336,546,.66,64,-33],[350,534,.43,96,-45],[360,558,.74,88,52],
    [384,543,.58,118,-22],[403,563,.46,147,29]].map(([x,y,size,dx,dy],i)=>{
    // A short push followed by a long coast. Distant flowers catch the wake later.
    const age = max(0,t-.99-(x-336)*.006)
    const flow = (4.7-size)*age, drift = 1-(1+flow)*Math.exp(-flow)
    return blossom(x+dx*drift+2*sin(3*(t-1)+i),y+dy*drift+5*sin(PI*drift+i)-5*sin(i)+sin(t*5+i),
      size,36*i+Math.sign(dy)*drift*(98-i*11)+4*sin(t*3+i))
  }).join('')
  const wake = repeat(3,i=>{
    const u = clamp((t-.99-i*.22)/1.14)
    if(!u||u===1)return ''
    const r = 5+(142-i*13)*u*(1.55-.55*u)
    return oval(336+i*15,546+i*5,r,r*.22,'none',.75*sin(PI*u)*(1-u),
      'stroke="#fff4c1" stroke-width="2.2"')
  })
  // A bead leaves the retreating fingertip with a little horizontal velocity.
  const drop = clamp((t-1.74)/.16), ring = clamp((t-1.90)/.58)
  const bead = drop<1?oval(353-8*drop,539-5*drop+22*drop*drop,1.9,2.6,'#fff8d9',ease(drop*4)):
    oval(345,556,3+43*ring,1+9*ring,'none',.8*(1-ring),'stroke="#fff1bf" stroke-width="1.7"')
  return water+'<g clip-path="url(#sl-water)">'+wake+bead+'</g>'+flowers+
    oval(174,546,123,11,'#6b291f',.18)+girl+petals(t,7)
}

// While the two people walk, each half follows its palm in scene.meeting's
// joint space. At rest the edges coincide with the single shade at (836,110.53).
const halves = ['left','right'].map((side,i)=>
  '<clipPath id="cs-'+side+'"><rect x="'+(i?0:-60)+'" y="-55" width="60" height="180"/></clipPath>').join('')
const shades=repeat(2,i=>
  '<g><g clip-path="url(#cs-'+(i?'right':'left')+')"><use href="#ly-shell"/><use href="#ly-weave"/>'+
  '<use href="#ly-fringe" transform="translate(0 69)"/></g>'+line('M0 -46V47','#ffce75',1.5)+'</g>')

// Keep the two detailed lanterns mounted. Rebuilding their nested SVG use
// trees on every frame can stall WebKit, including while dismissing the shot.
function carrying(hands:Element,t:number) {
  for(let i=0;i<2;i++){
    const direction = i?1:-1
    const {pace:stride,distance,reach,scale}=bridgeStep(t,!i)
    const x = 836+direction*(distance-97+(89-12*stride)*scale*(1-reach))
    const y = 110.53+.00012*(distance**2-97**2)+(-2.5*stride**2+(-41-i+9*stride)*(1-reach))*scale
    const shade=hands.children[i]
    shade.setAttribute('transform',at(x,y,.61))
    shade.lastElementChild!.setAttribute('opacity',String(1-ease((t-.57)/.18)))
  }
}

function frame(index:number,t:number) {
  if(index===2)return roots(t)
  if(index===3)return finale(t,t<.84)
  return motion(index,t,t,aim)
}

// Portrait crops follow the hand toward the stone. The last shot is framed
// from the bridge crest down to the reflection even on short landscape screens.
function view(index:number,t:number,aspect:number) {
  if(index===1)return listeningView(t,aspect)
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
  if(index===0)return s<2.08?mix(-approachTime,0,s/2.08):s-2.08
  if(index===3)return s<1.58?s*.5:s-.79
  return s
}
const sounds:[number,Parameters<typeof feedback>[0]][][] = [
  [[-3.23,'step'],[-2.27,'step'],[impact(aim),'stone']],
  [[tideCue,'tide']],
  [[.99,'near'],[1.36,'root']],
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
    if(!svg || !titles[index] || !svg.getBoundingClientRect().width || !window.requestAnimationFrame ||
       reduced?.matches || document.documentElement.dataset.motion==='quiet'){
      finish()
      return
    }
    skip.current?.focus({preventScroll:true})
    const lamps=index===3?'<g class="cs-joining">'+shades+'</g>':''
    svg.innerHTML = definitions+'<defs>'+halves+'</defs><image width="1672" height="941" preserveAspectRatio="none"/><g/>'+lamps
    const lake = svg.querySelector('image')!
    lake.setAttribute('href',sceneArt('lake'))
    const layer = lake.nextElementSibling!
    const hands = layer.nextElementSibling
    let aspect = 1, token = 0, last = -1, previous = -Infinity
    const start = window.performance.now()
    const duration = durations[index]
    const resize = ()=>{
      const {width,height}=svg.getBoundingClientRect()
      if(width && height)aspect=width/height
    }
    const tick = (now:number)=>{
      if(finished.current===index)return
      const s = max(0,(now-start)/1000)
      if(s>=duration||document.hidden||reduced?.matches){finish();return}
      token = window.requestAnimationFrame(tick)
      if(s-last<(index===3?.028:.014))return
      const t = sceneTime(index,s)
      svg.setAttribute('viewBox',view(index,t,aspect))
      layer.innerHTML = frame(index,t)
      if(hands?.parentNode){
        if(t<.84)carrying(hands,t)
        else hands.remove()
      }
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
      hands?.remove()
      layer.replaceChildren()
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
