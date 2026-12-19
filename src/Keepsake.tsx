import {useEffect,useRef,useState} from 'react'
import {Check,Download,Image as Picture,Maximize2,X,Plus} from 'lucide-react'
import {media} from './media'
import {definitions,finale} from './scene'
import {feedback} from './sound'
import './keepsake.css'

type Table={lantern:boolean;cup:boolean;promise?:string;time:number;put?:()=>void;mine:string}

function PictureWindow({lantern,cup}:{lantern:boolean;cup:boolean}){
 const state=(cup?2:0)+(lantern?1:0)
 return <div className={'night-window phase-'+state} role="img" aria-label={['桃花窗外，月映小桥','窗边放下一盏朱红灯','窗边放下一只青瓷盏','灯芯亮起，青瓷盏里浮起热气'][state]}>
  {[0,1,2,3].map(i=><i key={i} className={'lattice view-'+i+(i===state?' seen':'')}/>)}
  {state===3&&<>
   <i className="night-flame"/>
   <svg viewBox="0 0 836 470" className="night-heat" aria-hidden="true">
    <g stroke="#fff1cb" strokeWidth="4" fill="none" strokeLinecap="round">
     <path d="M526 331c-22-25 38-40 2-64s-8-36 10-57"/>
     <path d="M548 332c40-43-33-33-6-76s-9-33 4-64"/>
    </g>
   </svg>
  </>}
 </div>
}
const quoteFont='500 42px LingSong,LingBody,"Songti SC","SimSun",serif'
function lineWrap(context:CanvasRenderingContext2D,text:string,width:number){
 const list:string[]=[]
 let run=''
 for(const c of text){
  const breakAt=c==='\n'||(context.measureText(run+c).width>width&&!/[。，？！、：；」』】”）]/.test(c))
  if(run&&breakAt){list.push(run);run=''}
  if(c!=='\n')run+=c
 }
 if(run)list.push(run)
 return list
}
const litBridge=()=>definitions+finale(3.3)
async function page(day:string,inscription:string,bridge:boolean,title:string){
 const img=new Image()
 img.src=media(bridge?'./art/lake.webp':'./art/table.webp')
 const water=bridge?new Image():null
 if(water)water.src='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941" viewBox="0 0 1672 941">'+litBridge()+'</svg>')
 await Promise.all([img.decode(),water?.decode(),document.fonts?.load(quoteFont,inscription),document.fonts?.load('66px LingBrush',title),document.fonts?.ready])
 const frame=document.createElement('canvas')
 const c=frame.getContext('2d')
 if(!c)throw Error()
 c.font=quoteFont
 const quote=lineWrap(c,inscription,1010)
 frame.width=1280;frame.height=978+Math.max(1,quote.length)*72
 const wash=c.createLinearGradient(0,716,0,frame.height)
 wash.addColorStop(0,'#f2dab8');wash.addColorStop(.7,'#fff2d8');wash.addColorStop(1,'#f5e0bd')
 c.fillStyle=wash;c.fillRect(0,0,1280,frame.height)
 if(water){
  c.drawImage(img,0,0,1280,720)
  c.drawImage(water,0,0,1280,720)
 }else c.drawImage(img,837,471,834,469,0,0,1280,720)
 c.strokeStyle='#c28a52';c.lineWidth=1.4;c.strokeRect(24,24,1232,frame.height-48)
 c.fillStyle='#892a21';c.font='66px LingBrush,"Kaiti SC","KaiTi",serif';c.textAlign='center'
 c.fillText(title,640,814)
 c.font=quoteFont;c.fillStyle='#452b20'
 quote.forEach((s,i)=>c.fillText(s,640,895+72*i))
 c.fillStyle='#805436';c.font='28px LingSong,serif'
 c.fillText('灵语桥   ·   '+day,640,frame.height-64)
 return frame.toDataURL('image/png')
}
export function Print({promise,time,bridge=false}:{promise?:string;time:number;bridge?:boolean}){
 const title=bridge?'桃花共读':'灯下小桌'
 const dialog=useRef<HTMLDialogElement>(null)
 const [included,include]=useState(false)
 const [picture,setPicture]=useState('')
 const [busy,lock]=useState(false)
 const [error,warn]=useState(false)
 const day=new Date(time).toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'})
 const signed=!!(included&&promise)
 const line=signed?promise!:bridge?'一盏灯，记得这次相遇。':'一灯，一盏，恰好两个人。'
 const epoch=useRef(0)
 function clear(){epoch.current++;include(false);setPicture('');warn(false);lock(false)}
 useEffect(()=>{clear()},[promise,time])
 function look(){
  if(dialog.current?.showModal)dialog.current.showModal()
  else dialog.current?.setAttribute('open','')
  feedback('paper')
 }
 function close(){
  if(dialog.current?.close)dialog.current.close()
  else dialog.current?.removeAttribute('open')
  clear()
 }
 async function draw(){
  const version=++epoch.current
  lock(true);warn(false)
  try{
   const data=await page(day,line,bridge,title)
   if(version===epoch.current){setPicture(data);feedback('touch')}
  }catch{if(version===epoch.current)warn(true)}
  finally{if(version===epoch.current)lock(false)}
 }
 return <>
  <button className={bridge?'btn bridge-print':'look-closer'} onClick={look}>{bridge?<Picture size={17}/>:<Maximize2 size={15}/>}留张画笺</button>
  <dialog className="evening" ref={dialog} aria-label={title+'画笺'} onCancel={clear} onClose={clear} onClick={e=>{if(e.target===dialog.current)close()}}>
   <div className="evening-content">
    <button className="window-close" onClick={close} aria-label="收起画笺"><X size={21}/></button>
    {picture?<img className="print-photo" alt={title+'画笺预览'} src={picture}/>:<>
     {bridge?<svg viewBox="0 0 1672 941" className="night-bridge" role="img" aria-label="月下亮起的桥灯" dangerouslySetInnerHTML={{__html:litBridge()}}/>:<PictureWindow lantern cup/>}
     <div className="evening-words"><h2>{title}</h2><p>{line}</p><small>灵语桥 · {day}</small></div>
    </>}
    <div className="evening-opts">
     {picture?<><a className="btn primary" href={picture} download={'灵语桥-'+title+'-'+day+'.png'}><Download size={17}/>保存图片</a>
      <button className="btn ghost" onClick={()=>setPicture('')}>返回修改</button>
      <small>也可以长按图片保存</small></>:<>
     {promise&&<button role="checkbox" aria-checked={signed} disabled={busy} className="take-words" onClick={()=>include(!included)}><i>{signed&&<Check size={15}/>}</i>附上共同约定</button>}
     <button className="btn primary" disabled={busy} onClick={draw}><Picture size={17}/>{busy?'正在落笔':'生成画笺'}</button>
     <small>{error?'图片暂时生成失败，可以直接截图。':'在这台设备上生成。画笺不含姓名或其他原话。'}</small></>}
    </div>
   </div>
  </dialog>
 </>
}

export default function Keepsake({lantern,cup,promise,time,put,mine}:Table){
 const done=lantern&&cup
 return <div className="little-scene">
   <PictureWindow lantern={lantern} cup={cup}/>
   {put&&<button className={'set-down '+(mine==='桥灯'?'set-lamp':'set-tea')} aria-label={'在桌上放好'+mine} onClick={put}><Plus size={19}/></button>}
   {done&&<Print time={time} promise={promise}/>}
 </div>
}
