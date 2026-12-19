# 从画面到共读记录

## 进入园子

[入口](./src/main.tsx) 按 hash 选择页面。构建产生的两个离线 HTML 由 [pack.mjs](./art/pack.mjs) 内嵌脚本、字形、音频和画稿。首次打开网页不加载语音模型，主画与缩略图按屏幕尺寸选择。服务启动入口为 [serve.mjs](./serve.mjs)。

[翻牌入口](./src/FlipGarden.tsx)按身份和未读状态决定点首页牌后的去处。未读回应优先，已结伴时可以发起同题，新访客可以先看示例。`#flip/menu` 打开「园」菜单，`#flip/rounds` 查看牌局，`#flip/treasures` 回看共同收藏。旧园子从 `#classic` 进入。

## 示例和牌局如何分开

| 模式 | 数据位置 | 另一人的回答 |
| --- | --- | --- |
| `#flip/try` 与 `#flip/friday` | 当前浏览器的 `lingyu.sample.daily.v1`、`lingyu.sample.friday.v1` | 由示例提供预设内容。示例不创建共读邀请，也不写入共同收藏。 |
| 未登录的同机牌局 | 当前浏览器的 `lingyu.duets.v1` | 两个角色轮流确认。角色交接会遮挡画面，使用同一浏览器的人仍能切回角色。 |
| 已结伴的独立账号 | 主机 SQLite 中对应房间的 `duets` 字段 | 服务根据当前会话确定是哪一侧，按题返回允许查看的内容。 |

[双人状态入口](./src/duets.ts)使用现有登录状态选择对应的数据源。新牌局与原有的共读列表分别存储。打开旧记录仍走原来的入口，旧房间缺少 `duets` 时按空列表处理。

## 画中人和纸牌

[TurnCards.tsx](./src/TurnCards.tsx) 负责选择牌预览、收回与双牌揭晓。[ChapterSpread.tsx](./src/ChapterSpread.tsx) 绘制四题牌组和分镜。[FlipRound.tsx](./src/FlipRound.tsx) 处理选句、私藏、确认与桌上共创。[ThinkingCard.tsx](./src/ThinkingCard.tsx) 允许先整理事实、感受与愿望，采用的文字回到本人草稿，仍须本人判断是否分享。

旧版的 [scene.ts](./src/scene.ts) 计算人物、石子和水面在当前时刻的位置。[Journey.tsx](./src/Journey.tsx) 组织取景、动作和牌组，按原牌位置放大或收回。[LeafPainting.tsx](./src/LeafPainting.tsx) 为大牌和小牌复用图案和动效。[sound.ts](./src/sound.ts) 播放配乐和动作声，录音时降低音量。

## 两人何时能看见对方的文字

[逐牌规则](./api/duets.ts)由同机模式和房间服务共用。桥边抽题只有一题，桃花共读有四题。共同题目先可见，某题只要有一方没有分享，另一方的答案就不会出现在这道题的返回内容里。两方确认后，`peer` 只包含 `text`、可选的 `label` 和 `shared`。寻根可以私藏。只选一句分享时，原稿保留在本人的 `mine.original`，撤回后恢复。草稿、私藏和已读状态只更新本人的轮询版本。

结灯的两句话都揭晓后，一人提议，另一人确认同一句话才形成共同收藏。摆放桥灯和茶盏与同意收藏分别处理。撤回结灯答案时，提议、共同收藏和桌上物件随之清除。普通撤回仅收起对应题，若约定中引用了撤回的原话也会收起约定。见 [duets.test.mjs](./tests/duets.test.mjs)。

旧版同机体验的 [Experience.tsx](./src/Experience.tsx) 负责临时草稿、选句及交接遮挡。换人前只保留确认分享的片段。同机切换是演示，不能隔离同一设备上的本地数据。

独立账号通过 [connected.ts](./src/connected.ts) 与 [server.mjs](./api/server.mjs) 通信。服务端根据登录身份、房间成员和操作状态，在 [room.mjs](./api/room.mjs) 处理确认、揭晓、撤回、收藏和共创。测试见 [server.test.mjs](./tests/server.test.mjs) 和 [paired-ui.test.mjs](./tests/paired-ui.test.mjs)。自建服务的数据目录为 `.private/`，请勿随源码发布或将它作为公共静态站点根目录。

## 模型边界

[语音入口](./src/Voice.tsx) 处理授权、听写、取消与校对。主机语音识别与文本推理分别从 [speech.mjs](./api/speech.mjs) 和 [mind.mjs](./api/mind.mjs) 进入。可选模型的获取与逐文件校验由 [models.mjs](./scripts/models.mjs) 执行。无模型可用时保留打字和示例。自卷的可选联网请求由 [perspective.mjs](./api/perspective.mjs) 执行，必须带上本次授权和当前服务域名。连接设置见 [README](./README.md)。

## 旧园子与音乐

[ChoiceDeck](./src/ChoiceDeck.tsx) 将阅读、选中和业务确认分开。小游戏使用 [GardenGame](./src/GardenGame.tsx) 和 [visits.ts](./src/visits.ts) 保存两侧进度。灯下小桌按已有物件驱动 [tableScene.ts](./src/tableScene.ts) 的人物与器物层。导入歌曲仅驻留内存，换人时清空。内置选曲通过 [score.ts](./src/score.ts) 与原有配乐播放。
