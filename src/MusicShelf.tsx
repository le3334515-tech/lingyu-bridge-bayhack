import {useState,useEffect,useRef} from 'react'
import {Music2,Pause,Play,Plus,SkipBack,SkipForward} from 'lucide-react'
import {songs,soundtrack,chooseScore,pauseScore,addMusic,forgetMusic} from './sound'
import './shelf.css'
export function MusicShelf(){
 const [track,listen]=useState(soundtrack)
 const [tip,say]=useState('')
 const picker=useRef<HTMLInputElement>(null)
 useEffect(()=>{
  const sync=()=>listen(soundtrack())
  const issue=()=>say('暂时无法播放这一首，试试 MP3 或 WAV。')
  window.addEventListener('lingyu:music',sync);window.addEventListener('lingyu:audio-issue',issue)
  return()=>{window.removeEventListener('lingyu:music',sync);window.removeEventListener('lingyu:audio-issue',issue)}
 },[])
 const playing=track.on&&!track.paused
 function choose(i:number,preview=false){
  try{say('');chooseScore((i+songs.length)%songs.length,preview)}catch{say('当前设备无法播放声音。')}
 }
 return <section className="music-shelf" aria-label="手动选曲">
  <div className="score-current">
   <div><small><Music2 size={14}/> {playing?track.previewing?'试听 12 秒':'正在播放':'已暂停'}</small><h2>{songs[track.choice].name}</h2></div>
   <div className="score-buttons"><button aria-label="上一首" onClick={()=>choose(track.choice-1)}><SkipBack size={18}/></button>
    <button aria-label={playing?'暂停配乐':'播放配乐'} onClick={()=>playing?pauseScore():choose(track.choice)}>{playing?<Pause/>:<Play/>}</button>
    <button aria-label="下一首" onClick={()=>choose(track.choice+1)}><SkipForward size={18}/></button></div>
  </div>
  <div className="score-list">{songs.map((s,i)=><div key={i}>
   <button aria-pressed={i===track.choice} onClick={()=>choose(i)}><small>{s.for}</small><span>{s.name}</span></button>
   <button aria-label={'试听'+s.name} onClick={()=>choose(i,true)}>试听</button></div>)}</div>
  <input ref={picker} hidden type="file" multiple accept="audio/*,.m4a,.mp3,.flac,.wav" aria-label="导入本机歌曲" onChange={e=>{
   const n=addMusic(Array.from(e.currentTarget.files||[]));e.currentTarget.value=''
   say(n?'已加入 '+n+' 首，点曲名开始播放。':'未添加新曲目。请选不同的音频，单首最多 65 MB，最多 12 首。')
  }}/>
  <div className="score-manage"><button className="btn small" onClick={()=>picker.current?.click()}><Plus size={17}/>导入歌曲</button>
  {songs.length>3&&<button className="btn ghost small" onClick={()=>{forgetMusic();say('本机曲目已移除。')}}>清除导入</button>}</div>
  <small role="status">{tip||'本机歌曲保持原速，不上传。刷新或交接后清除。'}</small>
 </section>
}
