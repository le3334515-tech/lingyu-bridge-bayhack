import {RotateCcw} from 'lucide-react'
import {sceneArt} from './media'

const motifs={
 落子:{column:0,effect:'stone'},
 听潮:{column:1,effect:'tide'},
 寻根:{column:2,effect:'root'},
 结灯:{column:3,effect:'lantern'}
}
type Chapter=keyof typeof motifs
export function LeafPainting({name,preview=false,onReplay}:{name:Chapter;preview?:boolean;onReplay?:()=>void}){
 const {column,effect}=motifs[name]
 return <>
  <svg className="leaf-plate" data-motif={effect} viewBox={preview?'0 0 418 941':'0 0 418 782'}
    preserveAspectRatio={preview?'none':'xMidYMid slice'} aria-hidden="true" focusable="false">
    <image href={sceneArt('emblems')} x={-418*column} width="1672" height="941"/>
  </svg>
  {onReplay&&<button type="button" className="leaf-replay" aria-label={'重播'+name+'动画'} title={'重播'+name+'动画'} onClick={onReplay}><RotateCcw size={17}/></button>}
 </>
}
