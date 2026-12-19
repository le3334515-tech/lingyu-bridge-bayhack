import type {Page} from './shared'

export type Chapter={
 key:string; title:string; art:string; headline:string; summary:string
 steps:[string,string,string?][]; aside:string; duoHint?:string; faq:[string,string][]; tags?:string
 action:[string,Page,string?]
}
type Environment={publicVisit:boolean;online:boolean;member:boolean;paired:boolean;voice:boolean;model:boolean;external:boolean}

const overview:Chapter['steps']=[
 ['落子','点左牌，写下事情经过。'],
 ['听潮','右牌翻开后，读对方的经历。'],
 ['寻根','写下当时在意的事。'],
 ['结灯','读懂缘由，留一句话。']
]
const reward='互看留言后，一起点「去游园」或「另开共读」。'

export function chapters({publicVisit,online,member,paired,voice,model,external}:Environment):Chapter[]{
 const selfHosted=online&&!publicVisit
 const needPair=selfHosted&&member&&!paired
 const offlineStart='联网后，点「双人灵语」里的「打开公网共读」。'
 const start=selfHosted?(paired?'两人都点「双人灵语」，到齐后自动开始。':'首次用同行码结伴，两人到齐后自动开始。'):
  publicVisit?'对方扫码或输入同行码，双方在线就自动开始。':offlineStart
 const practice='点「同机练习」轮流扮演两人。退出后清空练习内容。'
 const partner:Chapter['action']=['去结伴','connect']
 return [
  {key:'start',title:'初次入园',art:'garden',headline:'一句「都行」，两种心情',
   summary:'我说「都行」，其实很想今天见你。先各自写，再交换着读，彼此就不用猜。',
   duoHint:start,steps:overview,aside:reward,
   faq:[
    ['怎么改名？','点右上角头像，选「修改昵称」，填好自己的名字，再点「保存」。'+(publicVisit||member?'联机时会显示对方的昵称。':'')],
    member?['怎么管理账号？',publicVisit?'点头像，选「返回双人灵语」。':'点右上角头像，选「管理账号」。']:['怎么切换角色？','点头像，选「切换角色」，再点另一个头像。标有「使用中」的是当前角色。'],
    ['只有一部手机？',practice]
   ],action:['同机练习','practice'],tags:'入门 新手 教程 体验 头像 用户名 昵称'},
  {key:'solo',title:'观心',art:'study',headline:'先写给自己',
   summary:'点「单人灵语」里的「观心」。',
   steps:[
    ['写经过','先写一件事。比如「晚饭改到周日了。」'],
    ['说感受','点「整理开场白」，改成你想说的话。'],
    ['存手记','点「保存给自己」，到「自卷」回看。']
   ],aside:'只想记事？写完经过就能私存。',
   faq:[['不知道怎么写？','点「试试改约示例」，或写一句经过，再点「再想一想」。'+(model?'生成的建议可以改。':'')],
    ['怎么邀请对方？',needPair?'点「先保存，去结伴」。结伴后打开手记，点「邀请一起聊」。':selfHosted&&paired?'点「邀请一起聊」，选好片段，预览后再发。':'想让另一台手机加入，用「双人灵语」。本机手记不会随扫码发给对方。']],
   action:['去观心','solo'],tags:'单人灵语 日记 开场白 草稿 保存 手记 一个人'},
  {key:'together',title:'两人同游',art:'together',headline:'两台手机怎么连',
   summary:selfHosted?'自建版请打开同一个园子地址。':'公网免登录，两部手机可以用不同网络。',
   steps:selfHosted?(paired?[
    ['你先进入','点「双人灵语」，留在共读页。'],
    ['对方进入','请对方也点「双人灵语」。两人到齐自动开始。']
   ]:[
    ['登录',external?'邀请人先登录，对方凭同行码注册。':'两人各自登录一个账号，点「双人灵语」。'],
    ['结伴','一人点「生成我的同行码」。另一人手动输入，点「核对昵称」再点「确认结伴」。'],
    ['开始','两人都留在「双人灵语」，共读自动开始。']
   ]):[
    ['你发起',(publicVisit?'点「双人灵语」。':offlineStart)+'页面自动生成 10 位同行码和邀请二维码。'],
    ['对方加入','对方扫码，或在「双人灵语」输入你的同行码，点「加入」。'],
    ['开始共读','两人都留在页面上，到齐自动开始。']
   ],
   aside:selfHosted?'结伴一次就够了。下次各自点「双人灵语」。':'手机、电脑都能发码，不用同一 Wi-Fi。也可点「复制链接」。',
   faq:[selfHosted?['想用公网版？','点「打开公网共读」，让对方扫码加入。']:['扫码进不去？','码在 10 分钟内有效。过期点「更换邀请」。两人保持页面打开，无需同一 Wi-Fi。仍连不上时，一方点「备用邀请」，另一方输新码。'],
    ['只有一部手机？',practice]],
   action:['进入双人灵语','duo'],tags:'扫码 二维码 加入 邀请码 配对 注册 登录 网络 同行码 联机 公网 进不去'},
  {key:'cards',title:'桃花共读',art:'lake',headline:'那顿改期的晚饭',
   summary:start,
   steps:[
    ['落子','点左牌写经过，点「写好了」。','晚饭改到周日，我回了句「都行」。'],
    ['听潮','读右牌。两人都点「下一步」。','对方写道「我以为你周五想早点休息。」'],
    ['寻根','写下自己的原因，点「写好了」。','我怕你为难，没说自己有点失落。'],
    ['结灯','读彼此的原因，留言后点「点亮桥灯」。','下次改时间，先问问我好吗？']
   ],aside:reward,
   faq:[['对方能看到草稿吗？','只能看到书写进度。两人都提交后，才会看到彼此写的内容。'],
    ['怎么保存？','结灯后点「存入我的自卷」，只在本机保存自己写的三段话。']],
   action:['进入双人灵语','duo'],tags:'双人灵语 四步 卡牌 同行码 等待 互看'},
  {key:'visits',title:'游园',art:'visits',headline:'一起选个去处',
   summary:'结灯后，两人都点「去游园」。',
   steps:[
    ['等同伴','留言页能看对方去向。到齐后自动掷骰。'],
    ['选去处','奇数发起人选，偶数加入者选。点一幅画，一起进入。'],
    ['换个玩法','两人都回到游园，再掷一次。']
   ],aside:'想再聊一轮？两人都点「另开共读」。',
   faq:[['第一次选什么？','想轻松聊聊，选「桥边抽题」。想分享今天的心情，选「围炉」。'],
    ['进去了怎么还在等？','归舟、赠玉、重逢由选画的人先发邀请，另一人收到后再回应。']],
   action:['去游园','visits'],tags:'奖励 小游戏 掷骰 骰子 另开共读 归舟 赠玉 围炉 重逢 传笺 拾景 桥灯'},
  {key:'daily',title:'桥边抽题',art:'visits',headline:'一起答一道题',
   summary:needPair?'先在「两人同游」结伴。':'游园时，轮到你选就点「桥边抽题」。',
   steps:[
    ['先选一张','点喜欢的牌，再点「选这张」。'],
    ['各自确认',publicVisit?'一人确认并邀请，另一人选好后点「确认我的选择」。':member?'对方从「桥边抽题」或「收件箱」进入，选好后确认。':'按提示交接设备，让对方独立作答。'],
    ['看答案','两人都确认后，点「翻开两岸的牌」。']
   ],aside:'答案不同也没关系，问一句「你为什么选这张？」',
   faq:[['上次的邀请在哪？','点右上角铃铛，从「收件箱」打开。']],
   action:needPair?partner:['去桥边抽题','daily'],tags:'翻牌 玩法 同题 选项 原因'},
  {key:'memory',title:'传笺与拾景',art:'table',headline:'给对方留点什么',
   summary:'游园时，选「西窗传笺」写信，选「同游拾景」留照片。',
   steps:[
    ['写信','点「写封信」，写完点「预览信笺」，再点「确认寄出」。'],
    ['读信','从「收到的」打开来信，点「现在拆」。读完可以回信。'],
    ['添照片','点「新添一页」，选照片或写几句。预览后点「放入相册」。']
   ],aside:'同一页里，对方也可以「添一笔」。',
   faq:[['信寄错了？','从「寄出的」打开信，点「撤回信笺」并确认。']],
   action:needPair?partner:['去传笺','letters'],tags:'相册 信笺 图片 邮件 发信 回信 撤回'},
  {key:'lights',title:'桥灯与画笺',art:'table',headline:'留一盏共同的灯',
   summary:'在「桥边抽题」翻牌后，可以一起收藏这次对话。',
   steps:[
    ['一起收藏','两人都点「同意收藏为桥灯」。'],
    ['布置小桌','打开「回望桥灯」里的灯。分别点「放上桥灯」和「放上茶盏」。'],
    ['存图','点「留张画笺」，再点「生成画笺」和「保存图片」。']
   ],aside:'桃花共读的「结灯」只交换留言，不会自动收藏。',
   faq:[['不想继续收藏？','一方撤回收藏同意，桥灯就会收起。']],
   action:needPair?partner:['去看桥灯','lights'],tags:'照片 纪念 下载 小桌 分享 点灯 保存'},
  {key:'profile',title:'自卷与手记',art:'study',headline:'回看自己的表达',
   summary:'从「单人灵语」打开「自卷」。',
   steps:[
    ['留一条记录','在观心点「保存给自己」，或在结灯后点「存入我的自卷」。'],
    ['选范围','选「全部」「单人灵语」或「双人灵语」。'],
    ['换个角度','心理学看感受，社会学看互动。选 MBTI 或荣格八维，点开一项选「这次像我」，看一句表达示例。'],
    ...(publicVisit?[['AI 深读','选视角，勾选自己的记录，核对原话后确认，点「开始分析」。'] as [string,string]]:[])
   ],aside:publicVisit?'默认在本机分析。AI 深读仅将本次勾选的原话和视角发给阿里云百炼 DeepSeek。':'只分析自己的记录。新存的双人记录只留在这台设备。',
   faq:[['想移除记录？','手记里点「删除这页」。共读副本在「管理双人记录」里点「移除」并确认。'],
    ['不想引用过去的记录？','在自卷关闭「观心可引用历史」。']],
   action:['查看自卷','profile'],tags:'单人灵语 画像 分析 历史 AI 深读 DeepSeek 心理学 社会学 MBTI 荣格八维 删除'},
  {key:'echoes',title:'收件箱',art:'lake',headline:'看看谁在等你',
   summary:'点右上角铃铛，查看来信、邀请和回应。',
   steps:[['找消息','点「未读」，先看新消息。'],['接着聊','点消息回到对应页面。收到信后，点「现在拆」读正文。']],
   aside:'「全部标为已读」只清除提醒，不会拆信或接受邀请。',
   faq:[['怎么找看过的消息？','切回「全部」，找到那条消息再点开。']],
   action:['打开收件箱','echoes'],tags:'通知 铃铛 红点 提醒 消息 回音'},
  {key:'sharing',title:'分享与撤回',art:'study',headline:'哪些话会给对方看',
   summary:'联机共读时，提交的经过、原因和留言都会给对方看。',
   steps:[
    ['单人手记','点「保存给自己」，内容留给自己。'],
    ['同机练习','点「选择分享片段」，勾选并预览，再确认交接。'],
    ['联机共读','提交前核对全文。两人都提交后，彼此可见。']
   ],aside:'手记邀请里的内容，要到原共读页撤回。删掉手记不会一起撤回。',
   faq:[['想撤回一封信？','在「寄出的」打开信，点「撤回信笺」，再点「确认撤回」。'],
    ['手记存在哪？',selfHosted&&member?'账号手记保存在主机。':'本机手记保存在当前浏览器。']],
   action:['练习选择分享片段','practice','cards'],tags:'隐私 只给自己看 原话 可见 草稿 私密 删除 记录 选句'},
  {key:'voice',title:'语音与声音',art:'lake',headline:'用语音写一句',
   summary:'打开「观心」。也可以点手机输入法的麦克风。',
   steps:[
    ['开始听写','点输入框旁的「语音」，允许使用麦克风。'],
    ['检查文字','说完点「说好了」。核对后点「放入输入框」或「追加到末尾」。'],
    ['调整音乐和动效','点右上角喇叭开关音乐。点旁边的设置键，换曲或调音量。']
   ],aside:voice?(external?'录音会传到主机转写，主机不保存原音。':'主机不保存原音，手机可能保留原文件。'):publicVisit?'浏览器听写可能联网。':'键盘听写由手机或输入法处理。',
   faq:[['听写中断了？',voice?'检查麦克风权限，或点「选取录音」。':'点「键盘听写」。已有文字就点「继续听写」，再点键盘上的麦克风。'],
    ...(!voice?[['想在本机听写？','有「下载中文听写包」时，下载后点「用本机听写」。'] as [string,string]]:[]),
    ['没看到动画？','检查系统和「声音与动效」里的减少动态设置。']],
   action:['去观心试一句','solo'],tags:'听写 中断 网络 断线 键盘 录音 麦克风 权限 打字 音效 音乐 静音 歌曲 动画'}
 ]
}

export function matches(c:Chapter,query:string){
 const clean=(value:string)=>value.toLowerCase().replace(/[\s，。！？、「」·（）?！!“”.-]/g,'')
 const body=clean([c.title,c.headline,c.summary,c.duoHint,...c.steps.flat(),c.aside,...c.faq.flat(),c.tags].join(' '))
 return query.trim().split(/\s+/).every(word=>body.includes(clean(word)))
}
