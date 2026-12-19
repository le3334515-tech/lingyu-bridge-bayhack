import {RotateCcw} from 'lucide-react'
import {useId} from 'react'
import {sceneArt} from './media'

const motifs={
 落子:{column:0,effect:'stone'},
 听潮:{column:1,effect:'tide'},
 寻根:{column:2,effect:'root'},
 结灯:{column:3,effect:'lantern'}
}
type Chapter=keyof typeof motifs
type Light='waiting'|'kindle'|'lit'

// Both sizes of the painting share these coordinates. Keeping the light in
// the same SVG also registers the silk and reflection when the crop changes.
function LanternLight({light}:{light:Light}){
 const id=useId()
 return <g data-lantern={light}>
  <defs>
   <radialGradient id={id+'-silk'} cx=".5" cy=".63" r=".65">
    <stop stopColor="#571811" stopOpacity=".82"/>
    <stop offset=".68" stopColor="#5b1816" stopOpacity=".63"/>
    <stop offset="1" stopColor="#491e19" stopOpacity=".36"/>
   </radialGradient>
   <radialGradient id={id+'-dusk'}>
    <stop stopColor="#82563c" stopOpacity=".68"/>
    <stop offset="1" stopColor="#9f7152" stopOpacity="0"/>
   </radialGradient>
   <radialGradient id={id+'-fire'}>
    <stop stopColor="#fffbe1"/>
    <stop offset=".23" stopColor="#ffed9f" stopOpacity=".86"/>
    <stop offset=".62" stopColor="#ffc959" stopOpacity=".46"/>
    <stop offset="1" stopColor="#ff822e" stopOpacity="0"/>
   </radialGradient>
  </defs>
  <path className="lamp-silk" fill={'url(#'+id+'-silk)'}
   d="M195 190Q228 181 260 190C301 201 328 231 328 269C328 310 301 339 260 351Q228 343 195 351C154 341 128 310 128 270C128 232 154 202 195 190Z"/>
  <ellipse className="lamp-dusk" cx="228" cy="587" rx="135" ry="115" fill={'url(#'+id+'-dusk)'}/>
  <g fill={'url(#'+id+'-fire)'} style={{mixBlendMode:'screen'}}>
   <ellipse className="lamp-halo" cx="228" cy="277" rx="179" ry="153"/>
   <ellipse className="lamp-wick" cx="228" cy="287" rx="78" ry="65"/>
   <g className="lamp-river">
    <ellipse cx="228" cy="573" rx="77" ry="86"/>
    <path fill="#fff8c6" d="M207 533l46 -1 -24 3zm-20 20 64 -3 -22 3zm23 11 72 -2 -44 4zm-36 13 64 -1 -23 3zm31 8 54 -2 -34 4zm8 17 48 -1 -36 3z"/>
   </g>
  </g>
 </g>
}

export function LeafPainting({name,preview=false,onReplay,light}:{name:Chapter;preview?:boolean;onReplay?:()=>void;light?:Light}){
 const {column,effect}=motifs[name]
 return <>
  <svg className="leaf-plate" data-motif={effect} viewBox={preview?'0 0 418 941':'0 0 418 782'}
    preserveAspectRatio={preview?'none':'xMidYMid slice'} aria-hidden="true" focusable="false">
    <image href={sceneArt('emblems')} x={-418*column} width="1672" height="941"/>
    {name==='结灯'&&light&&!preview&&<LanternLight light={light}/>}
  </svg>
  {onReplay&&<button type="button" className="leaf-replay" aria-label={'重播'+name+'动画'} title={'重播'+name+'动画'} onClick={onReplay}><RotateCcw size={17}/></button>}
 </>
}
