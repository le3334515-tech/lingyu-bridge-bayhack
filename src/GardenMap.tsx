import {useLayoutEffect,useRef,useState} from 'react'
import {PenLine,ChevronLeft,ChevronRight,Check,X,ArrowLeftRight} from 'lucide-react'
import {names,type Props,type Go,type Role} from './shared'
import {publicVisit,renameSelf,useLive} from './connected'
import {feedback} from './sound'
import {media} from './media'
import './garden-map.css'

export function ProfileMenu({role,go,selectRole,close,peerName}:Pick<Props,'role'|'go'>&{selectRole:(next:Role)=>void;close:()=>void;peerName?:string}){
 const {member,garden}=useLive()
 const account=member&&!garden
 const [view,show]=useState<'menu'|'edit'|'roles'>('menu')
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
 useLayoutEffect(()=>{
  const el=box.current!
  if(view==='edit')el.querySelector('input')?.select()
  else el.querySelector<HTMLButtonElement>(view==='roles'?'.profile-role:enabled':'.profile-action')?.focus({preventScroll:true})
 },[view])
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
   {view==='roles'&&!member?<section className="profile-switcher">
    <button className="profile-back" aria-label="返回个人菜单" onClick={()=>show('menu')}><ChevronLeft size={20}/></button>
    <h2 id="profile-title">切换本机角色</h2>
    {(['a','b'] as const).map(id=>{
     const active=id===role
     return <button className="profile-role" key={id} aria-current={active} disabled={active}
      onClick={()=>{close();selectRole(id)}}>
      <img alt="" src={media('./art/'+id+'.webp')} width="44" height="44"/>
      <strong>{names[id]}</strong>
      <span>{active?<><Check size={16}/>使用中</>:<>切换<ChevronRight size={16}/></>}</span>
     </button>
    })}
   </section>:<>
   <div className="profile-user">
    <img alt="" src={media('./art/'+role+'.webp')} width="44" height="44"/>
    <div><h2 id="profile-title">{names[role]}</h2>
     {peerName&&<small>同行人 · {peerName}</small>}</div>
   </div>
   {view==='edit'?<form onSubmit={e=>{e.preventDefault();void save()}}>
    <label>我的昵称<input className="field" aria-label="我的昵称" autoComplete="nickname" maxLength={limit}
     value={value} disabled={busy} onChange={e=>{change(e.target.value);error('')}}/></label>
    <p role="status">{issue||(publicVisit||account?'联机时，对方会看到这个昵称。':'昵称保存在本机。')}</p>
    <div className="actions">
     <button type="button" className="btn small" disabled={busy} onClick={close}>取消</button>
     <button type="submit" className="btn small primary" disabled={busy||!value.trim()}>{busy?'保存中…':'保存'}</button>
    </div>
   </form>:<>
    <button className="profile-action" onClick={()=>show('edit')}><PenLine size={16}/>修改昵称<ChevronRight size={15}/></button>
    <button className="profile-action" onClick={()=>{if(member){close();go(garden?'duo':'connect')}else show('roles')}}>
     <ArrowLeftRight size={16}/>{member?garden?'返回双人灵语':'管理账号':'切换角色'}<ChevronRight size={15}/>
    </button>
   </>}
   </>}
  </div>
 </dialog>
}

export function GardenMap({go,duoHint}:{go:Go;duoHint:string}){
 const lanes=[
  {title:'单人灵语',pic:'solo',target:'single',hint:'在「观心」写下感受，到「自卷」回看。'},
  {title:'双人灵语',pic:'together',target:'duo',hint:duoHint}
 ] as const
 return <section className="orchard-map" aria-label="选择灵语">
   <div className="orchard-forks">{lanes.map(({title,pic,target,hint})=><section key={target}>
    <img src={media('./art/guide-'+pic+'.webp')} loading="lazy" alt=""/>
    <h3><button type="button" onClick={()=>{feedback('paper');go(target)}}>{title}<ChevronRight size={17}/></button></h3>
    <p>{hint}</p>
   </section>)}</div>
 </section>
}
