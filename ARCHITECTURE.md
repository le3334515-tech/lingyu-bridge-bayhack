# 从画面到共读记录

### 进入园子

[入口](./src/main.tsx) 按 hash 选择页面。构建产生的两个离线 HTML 由 [pack.mjs](./art/pack.mjs) 内嵌脚本、字形、音频和画稿。首次打开网页不加载语音模型，主画与缩略图按屏幕尺寸选择。服务启动入口为 [serve.mjs](./serve.mjs)。

### 画中人和纸牌

[scene.ts](./src/scene.ts) 计算人物、石子和水面在当前时刻的位置。[Journey.tsx](./src/Journey.tsx) 组织取景、动作和牌组，单卡动作结束后弹出正文，连看保留字幕和选幕按钮。[LeafPainting.tsx](./src/LeafPainting.tsx) 为大牌和小牌复用图案和动效。[sound.ts](./src/sound.ts) 播放配乐和动作声，录音时降低音量。

### 两人何时能看见对方的文字

同机体验的 [Experience.tsx](./src/Experience.tsx) 负责临时草稿、选句及交接遮挡。换人前只保留确认分享的片段。同机切换是演示，不能隔离同一设备上的本地数据。

独立账号通过 [connected.ts](./src/connected.ts) 与 [server.mjs](./api/server.mjs) 通信。服务端根据登录身份、房间成员和操作状态，在 [room.mjs](./api/room.mjs) 处理确认、揭晓、撤回、收藏和共创。测试见 [server.test.mjs](./tests/server.test.mjs) 和 [paired-ui.test.mjs](./tests/paired-ui.test.mjs)。自建服务的数据目录为 `.private/`，请勿随源码发布或将它作为公共静态站点根目录。

### 模型边界

[语音入口](./src/Voice.tsx) 处理授权、听写、取消与校对。浏览器在自然停顿后重启识别并保留同一次听写的上文。用户手动停止后，主机版通过[分段转写](./src/voiceAudio.ts)按顺序发送短波形，最后再一起校对。主机语音识别与文本推理分别从 [speech.mjs](./api/speech.mjs) 和 [mind.mjs](./api/mind.mjs) 进入。可选模型的获取与逐文件校验由 [models.mjs](./scripts/models.mjs) 执行。无模型可用时保留打字和示例。自卷的可选联网请求由 [perspective.mjs](./api/perspective.mjs) 执行，必须带上本次授权和当前服务域名。连接设置见 [README](./README.md)。

### 新增交互

[ChoiceDeck](./src/ChoiceDeck.tsx) 将阅读、选中和业务确认分开。小游戏使用 [GardenGame](./src/GardenGame.tsx) 和 [visits.ts](./src/visits.ts) 保存两侧进度。灯下小桌按已有物件驱动 [tableScene.ts](./src/tableScene.ts) 的人物与器物层。导入歌曲仅驻留内存，换人时清空；内置选曲通过 [score.ts](./src/score.ts) 与原有配乐播放。
