import {useLayoutEffect,useRef,useState} from 'react'
import {BookOpenText,PenLine,ChevronRight,X,ArrowLeftRight} from 'lucide-react'
import {names,type Props,type Go} from './shared'
import {publicVisit,renameSelf,useLive} from './connected'
import {feedback} from './sound'
import {media} from './media'
import './garden-map.css'

export function ProfileMenu({role,go,switchRole,close,peerName}:Pick<Props,'role'|'go'|'switchRole'>&{close:()=>void;peerName?:string}){
 const {member,garden}=useLive()
 const account=member&&!garden
 const [editing,edit]=useState(false)
 const [value,change]=useState(names[role])
 const [issue,error]=useState('')
 const [busy,lock]=useState(false)
 const box=useRef<HTMLDialogElement>(null)
 const limit=account?10:8
 useLayoutEffect(()=>{
  const el=box.current!
  if(el.showModal)el.showModal();else el.setAttribute('open','')
  return()=>el.close?.()
 },[])
 useLayoutEffect(()=>{if(editing)box.current?.querySelector('input')?.select()},[editing])
 async function save(){
  const name=value.trim()
  if(busy)return
  if(!/^[\p{L}\p{N}·_-]+$/u.test(name)||name.length>limit){error('请用 1 至 '+limit+' 个字，不含空格。');return}
  lock(true)
  try{await renameSelf(name);feedback('paper');close()}
  catch(e){error((e as Error).message);lock(false)}
 }
 return <dialog className="profile-menu" ref={box} aria-labelledby="profile-title"
  onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(!busy&&e.target===box.current)close()}}>
  <div>
   <button className="profile-close" aria-label="关闭" disabled={busy} onClick={close}><X size={18}/></button>
   <div className="profile-user">
    <img alt="" src={media('./art/'+role+'.webp')} width="44" height="44"/>
    <div><h2 id="profile-title">{names[role]}</h2>
     {peerName&&<small>同行人 · {peerName}</small>}</div>
   </div>
   {editing?<form onSubmit={e=>{e.preventDefault();void save()}}>
    <label>我的昵称<input className="field" aria-label="我的昵称" autoComplete="nickname" maxLength={limit}
     value={value} disabled={busy} onChange={e=>{change(e.target.value);error('')}}/></label>
    <p role="status">{issue||(publicVisit||account?'联机时，对方会看到这个昵称。':'昵称保存在本机。')}</p>
    <div className="actions">
     <button type="button" className="btn small" disabled={busy} onClick={close}>取消</button>
     <button type="submit" className="btn small primary" disabled={busy||!value.trim()}>{busy?'保存中…':'保存'}</button>
    </div>
   </form>:<>
    <button className="profile-action" onClick={()=>edit(true)}><PenLine size={16}/>修改昵称<ChevronRight size={15}/></button>
    <button className="profile-action" onClick={()=>{close();if(member)go(garden?'duo':'connect');else switchRole()}}>
     <ArrowLeftRight size={16}/>{member?garden?'返回双人灵语':'管理账号':'切换角色'}<ChevronRight size={15}/>
    </button>
   </>}
  </div>
 </dialog>
}

export function GardenMap({go,duoHint}:{go:Go;duoHint:string}){
 const lanes=[
  {title:'单人灵语',pic:'solo',target:'single',hint:'用「观心」记事，在「自卷」回看。'},
  {title:'双人灵语',pic:'together',target:'duo',hint:duoHint}
 ] as const
 return <>
  <section className="orchard-map" aria-label="选择灵语">
   <div className="orchard-forks">{lanes.map(({title,pic,target,hint})=><section key={target}>
    <img src={media('./art/guide-'+pic+'.webp')} loading="lazy" alt=""/>
    <h3><button type="button" onClick={()=>{feedback('paper');go(target)}}>{title}<ChevronRight size={17}/></button></h3>
    <p>{hint}</p>
   </section>)}</div>
  </section>
  <h3 className="orchard-origin"><BookOpenText size={18}/>桃花共读</h3>
 </>
}
