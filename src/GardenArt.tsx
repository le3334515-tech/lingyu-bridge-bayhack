import {useId} from 'react'
import {media} from './media'
import './garden-art.css'

// Each painting is a sheet of four. Use the same coordinate space for the
// underlying sheet and for the points where light, steam and ripples begin.
const sheets={daily:4,hearth:0,boat:1,jade:2,meet:3,letters:5,album:6,lights:7}
type Kind=keyof typeof sheets

function Petals({x}:{x:number}){
 return <g transform={`translate(${x} 24)`}>
  {[-16,30,80].map((dx,i)=><g key={dx} transform={`translate(${dx} 0)`}>
   <path className="ga-petal" style={{animationDelay:-i*2.2+'s'}} fill={i===1?'#fff1cf':'#ec8976'}
    stroke="#bf533d" strokeWidth=".45" d="M-6 3Q-4-5 5-4Q5-1 7-1Q3 5-6 3"/>
  </g>)}
 </g>
}

function Water({x,y}:{x:number;y:number}){
 return <g transform={`translate(${x} ${y})`} fill="none" stroke="#ffe9ae" strokeLinecap="round">
  <path className="ga-water" d="M-11 0H9m5 3h6m-24 2H8m-24 2H2m23 2h5m-36 2H16m-56 3h16m11 1h21m-12 3h31m-39 3H2m-29 2h8m28 2h25m-40 2H7"/>
  <ellipse className="ga-ring" rx="32" ry="4" cy="13"/>
 </g>
}

function Lots({ink}:{ink:string}){
 return <g transform="translate(73 115) scale(.91) rotate(-6)">
  <defs>
   <linearGradient id={ink}>
    {['#591f10','#9e3924','#dd6841','#a12c16','#681b10'].map((tone,i)=>
     <stop key={tone} offset={i/4} stopColor={tone}/>)}
   </linearGradient>
  </defs>
  <ellipse cy="72" rx="54" ry="8" fill="#683718" opacity=".28"/>
  <ellipse rx="38" ry="11" fill="#562b17" stroke="#ebae6a" strokeWidth="4"/>
  {[-31,-25,-13,3,16,27,-19,-6,9].map((angle,i)=>
   <g key={angle} transform={`rotate(${angle} 0 28) translate(0 ${-62+(i*17)%32})`}>
    <g className={i===0||i===8?'ga-lot':undefined}>
     <rect x="-5" width="10" height="86" rx="3" fill={i%2?'#ebc077':'#ffdfa2'} stroke="#956031"/>
     <path d="M-4 3Q0 0 4 3V16H-4" fill="#b33721"/>
     <circle cy="8" r="2" fill="#ffe2a4"/>
     <path d="M0 21v7m0 3v4" stroke="#854223" strokeWidth="2"/>
    </g>
   </g>)}
  <path d="M-38 0C-32 14 32 14 38 0L32 68Q0 86-32 68Z" fill={`url(#${ink})`} stroke="#73341b"/>
  <path fill="none" stroke="#edbd74" strokeWidth="2" d="M-38 1Q0 23 38 1M-37 8Q0 29 37 8M-33 60Q0 78 33 60M-32 66Q0 84 32 66"/>
  <g transform="translate(0 42)" fill="#ffdb8e">
   <circle r="18" fill="none" stroke="#e3a961" strokeWidth="1.5"/>
   {[0,72,144,216,288].map(a=><ellipse key={a} cy="-8" rx="4.5" ry="5.5" transform={`rotate(${a})`}/>)}
  </g>
 </g>
}

function Meeting(){
 return <g strokeLinejoin="round" transform="translate(37 31) scale(.82)">
  <ellipse cx="204" cy="179" rx="65" ry="4" fill="#672919" opacity=".23"/>
  <path fill="#4b2b22" d="M175 109Q160 104 171 98Q170 91 177 94Q184 95 180 101Q192 103 190 112L175 142Q145 143 129 130Q154 136 175 109"/>
  <path fill="#f8dfbd" d="M180 109L189 108L191 117L186 118V124L178 121Z"/>
  <path fill="#b33721" d="M176 120L190 123Q185 147 202 176Q170 184 130 175Q158 170 176 120"/>
  <path fill="#f4c7a2" stroke="#ab5740" d="M181 119Q166 118 159 151Q176 144 181 128Q189 166 207 147L202 132L194 131Z"/>
  <path fill="#ee8354" d="M181 136Q176 161 156 176L174 175Q183 155 181 136"/>
  <path d="M178 126Q168 168 143 174M182 144Q187 169 197 176" fill="none" stroke="#f4bb74" strokeWidth="2"/>
  <path fill="#aa3020" d="M177 101C151 104 156 135 134 123Q147 138 158 119Q167 104 177 104"/>
  <path fill="#442d24" d="M218 103Q219 93 227 92Q224 84 233 86Q237 87 234 93Q244 98 239 114L249 148L221 122Z"/>
  <path fill="#fce1b9" d="M220 100L218 111L223 113L223 119L231 116L228 104Z"/>
  <path fill="#f9edce" stroke="#936e51" d="M232 112Q221 115 217 127L204 132L201 146Q216 152 221 137Q220 163 211 176Q229 182 269 174Q253 170 239 126Z"/>
  <path fill="#bbaa87" d="M231 115Q222 136 222 160L227 131Q234 162 254 175Q240 162 239 147L249 154Z"/>
  <path fill="#493124" d="M232 105Q228 132 268 139Q243 126 239 105ZM235 109Q240 143 258 148Q242 133 243 115Z"/>
  <path fill="none" stroke="#c99c6c" d="M230 131Q229 149 236 175M239 140Q245 157 263 172M230 115Q215 144 203 141"/>
  <path fill="none" stroke="#b18d47" strokeWidth="2.4" d="M219 133L233 131M225 93H238M168 105L182 100"/>
  <path d="M198 133Q201 129 208 132" stroke="#ffdaac" strokeWidth="4"/>
 </g>
}

function Swallows(){
 return <g className="ga-swifts" fill="#48362a">
  {[0,1].map(i=><path key={i} transform={i?'translate(242 103) scale(.55)':'translate(209 89) rotate(-12) scale(.82)'}
   d="M-6 0Q-18-12-27-6Q-17-7-9 3L-17 11L-4 5L-6 13L1 3L8 2L3 0Q11-10 21-11Q8-13-2-3Z"/>)}
 </g>
}

export function GardenArt({kind}:{kind:Kind}){
 const sheet=sheets[kind],id=useId()
 const glow=(x:number,y:number,r:number)=><circle className="ga-ember" cx={x} cy={y} r={r} fill={`url(#${id})`}/>
 return <span className={'garden-art garden-art-'+kind} aria-hidden="true">
  <svg className="ga-layer" viewBox="3 3 412 229" preserveAspectRatio="xMidYMid slice" focusable="false">
   <defs>
    <radialGradient id={id}>
     <stop stopColor="#fff5a4"/>
     <stop offset=".48" stopColor="#ffae44" stopOpacity=".56"/>
     <stop offset="1" stopColor="#ff9133" stopOpacity="0"/>
    </radialGradient>
   </defs>
   <image href={media(sheet<4?'./art/visits.webp':'./art/study.webp')} width="836" height="470.5"
    x={sheet%2?-418:0} y={sheet&2?-235.25:0}/>
   {kind==='daily'&&<><Lots ink={id+'b'}/><Petals x={316}/></>}
   {kind==='hearth'&&<>
    {glow(265,171,54)}
    {[150,183].map(x=><path key={x} className="ga-steam" d={`M${x} 166c19-24-19-21 7-53q-17 20-6 32t-1 21`} fill="#fff8e0"/>)}
   </>}
   {kind==='boat'&&<>{glow(225,112,31)}<Water x={225} y={166}/></>}
   {kind==='jade'&&<><Petals x={77}/>{glow(182,116,22)}
    <path className="ga-flash" fill="#fffde7" d="M186 76l4 18 15 4-15 3-4 20-3-20-17-3 17-4Z"/>
   </>}
   {kind==='meet'&&<><Meeting/><Petals x={179}/></>}
   {kind==='letters'&&<>{glow(53,29,75)}<Water x={350} y={65}/><Petals x={249}/></>}
   {kind==='album'&&<><Swallows/><Petals x={319}/></>}
   {kind==='lights'&&<>
    {glow(288,89,94)}<Water x={182} y={160}/>
    {[90,165].map(x=><g key={x} className="ga-wish">
     <path d={`M${x-6} 114q6-6 12 0l-2 13h-8Z`} fill="#ffb657" stroke="#d76532"/>
     {glow(x,124,20)}
    </g>)}
   </>}
  </svg>
 </span>
}
