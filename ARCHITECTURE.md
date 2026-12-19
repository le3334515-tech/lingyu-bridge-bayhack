# 从画面到共读记录

### 进入园子

[入口](./src/main.tsx)按 hash 选择页面。「单人灵语」打开 `#single`，可进入观心或自卷。「双人灵语」打开 `#duo`。公网网页免登录，自建服务由 [Connect](./src/Connect.tsx) 处理账号与手输同行码。离线 HTML 提供「打开公网共读」链接。

首页和普通子页共用 `Header`。左侧是桥标和名称，右侧是乐声、收件箱、设置和头像。普通子页的指南放在正文末尾，移除中间导航和手机底栏。全屏共读、动画与浮层保持原布局。

运行 `node scripts/visitor.mjs` 生成首页码 `release/灵语桥-公网入口.png` 和双人入口码 `release/公网共读入口.png`。入口码供大家打开页面，加入同一房间请扫对方页面上的邀请二维码。

### 头像与昵称

从右上角的[头像菜单](./src/GardenMap.tsx)只可编辑本人昵称。旧版保存在本机的两人称呼不会自动上传。[房间客户端](./src/publicRoom.ts)区分本机角色和房间席位。本人在公网网页重新保存后，客户端才会在当前和后续公网共读时带上该角色的昵称。

[公网服务](./cloud/worker.mjs)依据房间凭证确定席位。`sync` 只补充尚未设置的昵称，`rename` 只改请求者的昵称。双方各自收到房间中的名字。登录自建服务后，原有的 [`/api/rename`](./api/server.mjs) 按[当前账号](./api/database.mjs)更新，昵称保存在自建主机。

### 画中人和纸牌

[scene.ts](./src/scene.ts) 计算人物、石子和水面在当前时刻的位置。[Journey.tsx](./src/Journey.tsx) 组织取景、动作和牌组，单卡动作结束后弹出正文，连看保留字幕和选幕按钮。[LeafPainting.tsx](./src/LeafPainting.tsx) 为大牌和小牌复用图案和动效。[sound.ts](./src/sound.ts) 播放配乐和动作声，录音时降低音量。

### 公网共读与游园

[公网共读页](./src/PublicDuo.tsx)通过[房间客户端](./src/publicRoom.ts)调用 [Cloudflare Worker](./cloud/worker.mjs)。邀请二维码与 10 位同行码对应同一邀请，10 分钟内可用一次。双方点「去游园」后沿用同一个房间和各自的身份。

结灯页显示同伴的去向。公网与自建服务共用[大厅规则](./api/outing.mjs)。[游园大厅](./src/GardenGate.tsx)通过[客户端](./src/outing.ts)发送 `gate` 报告到场。两个席位都在大厅时，服务端自动掷骰。奇数由发起人选，偶数由加入者选。两端通过 `depart` 确认收到选择，各自打开同一活动。两人都确认后才会清除本次结果，等下次到齐再掷骰。

[connected.ts](./src/connected.ts) 用 `garden` 读取进度，用 `play` 提交操作。[garden.mjs](./cloud/garden.mjs) 单独记录游园在线状态，按请求编号识别重复提交，并复用 [room.mjs](./api/room.mjs) 的操作和可见性规则。八个入口中，桥边抽题和围炉由双方确认后揭晓，归舟、赠玉和重逢由选择者先发出邀请，西窗传笺、同游拾景和回望桥灯打开相应页面。旧的 `#visits/game` 链接仍可进入[猜牌对局](./src/GardenGame.tsx)。

[D1 房间表](./cloud/drizzle/0000_rooms.sql)保存房间昵称、已提交的共读文字、游园进度、信笺、拾景压缩图和双方同意收藏的桥灯。草稿、观心与自卷不进共读房间。自卷 AI 深读需单独确认选文。原标签页可以恢复房间。连续 30 分钟无活动后房间不可再读取，后续访问时分批清理。

运行 `npm run build:worker` 生成 `dist-worker/index.js`。可对照[大厅规则测试](./tests/outing.test.mjs)、[两端游园测试](./tests/public-garden.test.mjs)和[服务端测试](./tests/cloud-garden.test.mjs)核对同步与揭晓规则。

### 自建账号共读

[Duo.tsx](./src/Duo.tsx) 在共读页调用 `POST /api/duo`。[服务入口](./api/server.mjs)通过 [duoSeat](./api/database.mjs) 识别已登录的房间成员，[duo.mjs](./api/duo.mjs) 按房间维护轮次，分别返回自己的内容和已经可以互看的内容。

| 操作 | 服务端行为 |
| --- | --- |
| `sync` | 页面在前台时，约每 1.5 秒同步一次。两个不同角色都在线时从等待进入落子。同一人开多个标签仍算一人。 |
| `submit` | 核对轮次、阶段和双方在线状态。落子、寻根、结灯各接收最多 500 字，听潮只确认读完。两人均提交才进入下一步。 |
| `leave` | 页面退出或转入后台时撤销该页的在线状态。超过 10 秒没有心跳的页面也会失效。 |
| `again` | 结灯后可先选「另开共读」。两人都确认后在原房间开始新一轮。进入游园会取消本人尚在等待的选择。 |

联机顺序为 `waiting → event → tide → root → light → done`。听潮才互看经过，结灯才互看原因，结束页才互看留言。四幕复用 [Stage](./src/Journey.tsx)，结束后「去游园」打开 [Visits](./src/Visits.tsx) 的 `#visits/reward`。

自建服务在进程内存中维护四幕记录，开启新轮次、解除结伴或重启服务会清空。用户主动保存到自卷的副本独立存放在个人浏览器中。测试见[服务端规则](./tests/duo-server.test.mjs)、[两个客户端](./tests/duo-ui.test.mjs)和[动画时序](./tests/duo-animation.test.mjs)。

### 同机交接与手记邀请

同机体验的 [Experience.tsx](./src/Experience.tsx) 负责临时草稿、选句及交接遮挡。换人前只保留确认分享的片段。同机切换是演示，不能隔离同一设备上的本地数据。

手记邀请、桥边抽题和收藏走独立的记录流程。[connected.ts](./src/connected.ts) 同步账号数据，[room.mjs](./api/room.mjs) 根据登录身份、房间成员和操作状态处理确认、揭晓、撤回、收藏和共创。测试见 [server.test.mjs](./tests/server.test.mjs) 和 [paired-ui.test.mjs](./tests/paired-ui.test.mjs)。自建服务的持久数据目录为 `.private/`，请勿随源码发布或将它作为公共静态站点根目录。

### 自卷画像与本机共读记录

[自卷](./src/Self.tsx)按当前身份整理来源。「单人灵语」取已保存的[观心手记](./src/self-book.ts)，排除草稿和演示样例。「双人灵语」取本人主动保存的联机共读记录，以及双方已确认的共读和同题旧页中本人未撤回的文字。「全部」合看两类来源。

[portrait.ts](./src/portrait.ts) 的 `historyItems` 先筛选可用字段。例如，同题旧页仅取本人写的原因，跳过预设选项。随后 `portrait` 按心理学、社会学、MBTI 或荣格八维的词句规则匹配线索。同一条记录中的同一类线索只计一次。用户可展开依据，核对来自哪一条记录、哪一段原话。

联机结灯完成后，用户点「存入我的自卷」，[共读页面](./src/Duo.tsx)从本轮的 `mine` 取出 `event`、`root` 和 `light`。[本机存储](./src/duoHistory.ts)只写入这三段文字、轮次编号和保存时间。同一轮保存一次。公网版按本机角色区分，自建登录版按账号区分，每轮各用一条浏览器 `localStorage` 记录。

移除本机记录只删除对应副本，房间中的原始提交和对方的副本不受影响。清除网站数据也会清除本机副本。浏览器按当前来源和本地规则生成画像，无需调用模型。结果只供回顾，不提供人格测评或心理诊断。

### 自卷 AI 深读

默认在本机整理。只有本次选中的原话和视角会在确认后发往阿里云百炼 DeepSeek V4.1 Flash。请先去掉私人信息。应用不选取对方的卡牌、示例或草稿。结果包含一段引文、一种可能的理解和一个问题，不自动保存。

[单次授权](./src/PortraitAI.tsx)在更改选择、视角或身份时失效。切换页面或取消会停止等待，已发出的内容无法收回。每条最多 1200 字。页面只向 [Worker](./cloud/portrait.mjs) 的 /api/portrait 提交授权标记、视角与所选原话，不传递房间凭据。该接口不读写 D1，也不把结果写回自卷。

同一次操作向同一模型并行发送两次，先返回通过校验的结果，并取消剩余请求。服务未设置每日次数上限。网络状况和模型服务会影响响应时间及可用性。逐字核对引文只能确认原句出处，理解仍可能有偏差。

独立部署时在 Worker 密钥配置中设置 LINGYU_LLM_URL 和 LINGYU_LLM_KEY，前者使用百炼北京工作空间的 HTTPS 兼容接口，路径为 /compatible-mode/v1/chat/completions。部署新站要同步修改 [页面请求地址](./src/portraitRequest.ts) 和 Worker 允许的页面来源。来源检查仅限制浏览器跨域读取，公开接口无需用户登录，调用产生的费用由服务部署者承担。不要把密钥放进源码、网页或日志。

[公开版手记对照](./src/SelfPerspective.tsx)也使用同一服务。服务对两份候选的等待上限为 7.8 秒。页面对整个请求（含响应正文）的等待上限为 10 秒，浏览器后台休眠可能推迟计时器。原请求使用普通文本传输 JSON；用户确认重试时使用 application/json，目标地址不变。页面切换身份、选文或视角后不能重试旧选文。

### 模型边界

自卷的短语规则用于检索和回看原文，线索条数只表示该种说法出现过的记录数量。[方法与资料](./evidence/v1.5.3/README.md)列出四个视角的研究背景与局限。

[语音入口](./src/Voice.tsx) 处理授权、听写、取消与校对。浏览器在自然停顿后重启识别并保留同一次听写的上文。用户手动停止后，主机版通过[分段转写](./src/voiceAudio.ts)按顺序发送短波形，最后再一起校对。主机语音识别与文本推理分别从 [speech.mjs](./api/speech.mjs) 和 [mind.mjs](./api/mind.mjs) 进入。可选模型的获取与逐文件校验由 [models.mjs](./scripts/models.mjs) 执行。无模型可用时保留打字和示例。

原有的手记联网视角分析保留单独的授权流程。本人选择原文并逐次预览确认后，[perspective.mjs](./api/perspective.mjs) 才可执行请求。请求必须带上本次授权和当前服务域名。查看自卷画像不会触发此请求。连接设置见 [README](./README.md)。

### 新增交互

[ChoiceDeck](./src/ChoiceDeck.tsx) 将阅读、选中和业务确认分开。小游戏使用 [GardenGame](./src/GardenGame.tsx) 和 [visits.ts](./src/visits.ts) 保存两侧进度。灯下小桌按已有物件驱动 [tableScene.ts](./src/tableScene.ts) 的人物与器物层。导入歌曲仅驻留内存，换人时清空；内置选曲通过 [score.ts](./src/score.ts) 与原有配乐播放。

## 铃铛与收件箱

[消息规则](./src/inbox.ts)按收件人和事件生成通知。[页面](./src/Echoes.tsx)复用相应活动的权限和详情。已读键只包含事件类别和标识，按角色、账号或房间隔离。公网席位标记留在当前标签页，本机角色和自建账号的标记保存在当前浏览器。收件箱不另外存储正文。

已结伴用户回到首页时，通过 [Worker](./cloud/worker.mjs) 的 `inbox` 操作读取[房间摘要](./cloud/garden.mjs)。摘要可带上房间昵称，不含消息正文或相片，不更新到场状态和房间过期时间。打开收件箱后，房间提供与游园相同的收件人视图。
