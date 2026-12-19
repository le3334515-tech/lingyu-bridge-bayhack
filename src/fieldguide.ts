import type {Page} from './shared'

export type Chapter={
 key:string; title:string; art:string; headline:string; summary:string
 steps:[string,string][]; aside:string; faq:[string,string][]; tags?:string
 action:[string,Page,string?]
}
type Environment={publicVisit:boolean;online:boolean;member:boolean;paired:boolean;voice:boolean;model:boolean;external:boolean}

const duoSteps:Chapter['steps']=[
 ['落子','点开左牌，写下发生的事。右牌显示对方进度。'],
 ['听潮','右牌翻开后互读。两人都点「下一步」。'],
 ['寻根','各自写下当时为什么会这样做。'],
 ['结灯','读完彼此的原因，给对方留一句话或约定。']
]
const reward='双方提交后，互看留言，点「去游园」领取奖励。'

export function chapters({publicVisit,online,member,paired,voice,model,external}:Environment):Chapter[]{
 const needPair=member&&!paired
 const selfHosted=online&&!publicVisit
 const offlineStart='联网后，在「双人灵语」点「打开公网共读」。'
 const webJoin='另一人扫描邀请二维码，或在「双人灵语」输入对方的同行码，点「加入」。'
 const selfJoin='一人生成同行码，另一人手动输入，核对昵称后点「确认结伴」。'
 const autoStart='两人同时在线，桃花共读自动开始。'
 const localStart=paired?'两人都点「双人灵语」，到齐后自动开始。':'首次手动输入同行码结伴，两人到齐后自动开始。'
 const start=selfHosted?localStart:publicVisit?'扫码或输入同行码，两人到齐后自动开始。':offlineStart
 const joinHelp=selfHosted?(paired?start:'分别登录自建账号。'+selfJoin):'公网免登录。一人打开「双人灵语」，'+webJoin
 const otherMode:Chapter['faq'][number]=selfHosted
  ?['想跨网免登录共读？','打开公网版「双人灵语」。'+webJoin]
  :['能用电脑自建账号吗？','可以。两人打开同一台电脑提供的地址，分别登录。'+selfJoin]
 const practice='点「同机练习」，轮流扮演小满和云舟。练习结束后清空内容。'
 return [
  {key:'start',title:'初次入园',art:'garden',headline:'第一次用灵语桥',
   summary:start,
   steps:duoSteps,aside:reward+' 想留底，点「存入我的自卷」。',
   faq:[
    ['两台手机怎么开始？',joinHelp],
    ['怎么改昵称？','点右上角头像，选「修改昵称」，保存自己的名字。'+(publicVisit||member?'同伴的名字会自动同步。':'')],
    ['只有一部手机怎么办？',practice]
   ],action:['同机练习','practice'],tags:'开始 入门 教程 demo 体验 单人灵语 双人灵语 观心 自卷'},
  {key:'solo',title:'观心',art:'study',headline:'先写给自己',
   summary:'打开「单人灵语」，选「观心」。',
   steps:[
    ['记一件事','写下事情的经过，也可以补充感受。'],
    ['整理想说的话','点「整理开场白」，或选「再想一想」梳理原因。'],
    ['留作手记','改好文字，点「保存给自己」。']
   ],
   aside:model?'模型写出的开场白可以修改。保存后在「自卷」里回看。':'保存后在「自卷」里回看。',
   faq:[['草稿在哪里？','打开「观心」里的「手记」。'],['想把手记分享给对方？',needPair?'先点「先保存，去结伴」。结伴后从手记发出邀请。':'点「邀请一起聊」，选好片段，预览后再发送。']],
   action:['去观心','solo'],tags:'单人灵语 一个人 私藏 日记 写作 AI 草稿 开始'},
  {key:'cards',title:'桃花共读',art:'lake',headline:'两个人一起读',
   summary:start,
   steps:duoSteps,aside:reward,
   faq:[['为什么还在等待？','两人都要留在共读页。两边完成当前步骤，才会进入下一幕。'],['对方能看到什么？','两人都提交后，听潮显示经过，结灯显示原因，最后显示双方留言。']],
   action:['进入双人灵语','duo'],tags:'双人灵语 联机 四张卡 画牌 投石 动画 涟漪 等待 水纹 两人 约定'},
  {key:'together',title:'两人同游',art:'together',headline:'两台手机怎么连接',
   summary:selfHosted?'当前使用电脑自建版。已结伴可直接进入双人灵语。':'公网免登录，两部手机可以使用不同网络。',
   steps:selfHosted?[
    ['登录',external?'打开同一个外网地址。邀请人先登录，对方用同行码注册。':'打开同一台电脑提供的地址，各自登录。'],
    ['首次结伴',selfJoin],
    ['进入双人灵语',autoStart]
   ]:[
    ['发起邀请',(publicVisit?'点「双人灵语」，':offlineStart+'网页')+'自动生成 10 位同行码和邀请二维码。'],
    ['加入共读',webJoin],
    ['保持页面打开',autoStart]
   ],
   aside:'结灯后互看留言，点「去游园」。',
   faq:[otherMode,['只有一台设备？',practice]],
   action:['进入双人灵语','duo'],tags:'双人 双机 配对 手机 扫码 二维码 同行码 账号 注册 登录 邀请 wifi 网络 联机 同步 交接 公网 跨网'},
  {key:'sharing',title:'分享与撤回',art:'study',headline:'哪些话会给对方看',
   summary:'联机共读时，提交的经过、原因和留言都会向对方展示。',
   steps:[
    ['单人手记','点「保存给自己」。想分享时，选取片段再预览邀请。'],
    ['同机练习','点「选择分享片段」，勾选句子，核对预览后确认交接。'],
    ['撤回已分享的片段','在手记发起的共读中，点自己片段旁的「撤回」。']
   ],
   aside:'联机四幕没有选句步骤，提交前请核对全文。',
   faq:[['文字存在哪里？','练习退出即清空。演示手记存在当前浏览器，账号手记保存在主机上。'],['信件也能撤回吗？','对方拆信前，可以从已寄出的信中撤回。']],
   action:['练习选择分享片段','practice','cards'],tags:'隐私 只给自己看 原话 可见 草稿 私密 删除 记录 保密 选句 自己改写'},
  {key:'voice',title:'语音与声音',art:'lake',headline:'用语音写一句',
   summary:voice?'园子主机会把录音转成文字。':'设备不支持听写时，可用输入法上的麦克风。',
   steps:[
    ['开始听写','点「观心」输入框里的「语音」，允许使用麦克风。'],
    ['校对文字','说完点「说好了」，核对后点「放入输入框」或「追加到末尾」。'],
    ['调整音乐和动效','点首页喇叭开关乐声。点设置切歌、调音量或减少动态效果。']
   ],aside:voice?(external?'录音经临时隧道传到主机，主机不保存原音。':'主机不保存原音，手机录音机可能保留原文件。'):publicVisit?'浏览器听写可能联网。':'键盘听写由手机或输入法处理。',
   faq:[['听写没反应？',voice?'检查麦克风权限，也可以点「选取录音」。':'检查麦克风权限，或用键盘听写。'],['没看到动画？','检查系统和「声音与动效」里的减少动态设置。']],
   action:['去观心试一句','solo'],tags:'一键语音 听写 声音 转写 录音 语音识别 麦克风 权限 打字 音效 音乐 静音 动画 暂停'},
  {key:'daily',title:'桥边抽题',art:'visits',headline:'一起答一道题',
   summary:needPair?'先在「两人同游」结伴。':'在「游园」点「桥边抽题」。',
   steps:[
    ['选题作答','选好答案，确认后邀请对方。'],
    ['等对方作答',publicVisit?'两人都在游园时，另一边自动打开同一道题。':member?'对方从「桥边抽题」或「收件箱」进入。':'按提示切换角色，让对方作答。'],
    ['看答案','两人都确认后，点「翻开两岸的牌」。']
   ],aside:'答题前看不到对方的选择。',
   faq:[['怎么接着上次的题？','从「桥边抽题」的题目列表里打开。']],
   action:needPair?['去结伴','connect']:['去抽一道题','daily'],tags:'翻牌 玩法 选项 同题 原因 好奇'},
  {key:'lights',title:'桥灯与画笺',art:'table',headline:'留下一盏桥灯',
   summary:'在「游园」点「回望桥灯」，查看共同收藏。',
   steps:[
    ['收藏','在已揭晓的同题或手记邀请里，两人都点「同意收藏为桥灯」。'],
    ['布置小桌','打开一盏桥灯，一人放桥灯，另一人添茶盏。'],
    ['保存画笺','点「留张画笺」，预览后保存图片。']
   ],aside:'一方撤回收藏同意，桥灯就会收起。',
   faq:[['联机结灯后去哪里？','互看留言后点「去游园」。联机结灯不会自动加入桥灯收藏。'],['手机上怎么存图？','若不能直接下载，可长按预览图保存。']],
   action:['去看桥灯','lights'],tags:'图片 纪念 下载 点灯 结灯 小桌 照片 导出 分享 回看 保存'},
  {key:'profile',title:'自卷与手记',art:'study',headline:'回看自己的表达',
   summary:'打开「单人灵语」，选「自卷」。',
   steps:[
    ['留记录','私存观心手记，或在结灯后点「存入我的自卷」。'],
    ['选范围','选全部、单人灵语或双人灵语。'],
    ['看原话','切换四个视角，点开线索核对依据。']
   ],aside:'只分析本人记录。新存的双人记录只留在这台设备。',
   faq:[['能关闭历史引用吗？','在自卷关闭「观心可引用历史」。'],['可以删除吗？','打开手记点「删除这页」，或在「管理双人记录」移除共读。']],
   action:['查看自卷','profile'],tags:'单人灵语 双人灵语 画像 观察 历史 记录 反例 私藏 手记 日记 删除 心理学 社会学 MBTI 荣格八维'},
  {key:'memory',title:'传笺与拾景',art:'table',headline:'写信或留照片',
   summary:'在「游园」选「西窗传笺」或「同游拾景」。',
   steps:[
    ['写信','点「写信笺」，预览后点「确认寄出」。'],
    ['读信','打开来信，点「拆开信笺」，读完可回信。'],
    ['添照片','点「新添一页」，填好日期、标题和内容，预览后放入相册。']
   ],aside:'对方也可以在同一页「添一笔」。',
   faq:[['信件能撤回吗？','对方拆开前，可从已寄出的信中撤回。']],
   action:['去传笺','letters'],tags:'相册 照片 留言 回信 来信 传信 收件 邮件 发信 撤回'},
  {key:'visits',title:'游园与回音',art:'visits',headline:'共读后的游园奖励',
   summary:'结灯后看对方的去向，两人都点「去游园」。',
   steps:[
    ['等掷骰','两人到齐自动掷一次，点数决定谁来选。'],
    ['选去处','轮到的人点一幅画，两人一起进入。'],
    ['换一处','两人都回到游园，重新掷骰。']
   ],aside:'想再共读，两人都在结灯页点「另开共读」。',
   faq:[['能玩什么？','抽题、围炉、归舟、赠玉、重逢，或传笺、拾景、回望桥灯。'],['同伴还没来？','点铃铛看邀请和回应。未联机时可自由选去处。']],
   action:['去游园','visits'],tags:'奖励 小游戏 掷骰 另开共读 选择 待办 通知 铃铛 归舟 赠玉 围炉 重逢 提醒'}
 ]
}

export function matches(c:Chapter,query:string){
 const clean=(value:string)=>value.toLowerCase().replace(/[\s，。！？、「」·（）?！!“”.-]/g,'')
 const body=clean([c.title,c.headline,c.summary,...c.steps.flat(),c.aside,...c.faq.flat(),c.tags].join(' '))
 return query.trim().split(/\s+/).every(word=>body.includes(clean(word)))
}

