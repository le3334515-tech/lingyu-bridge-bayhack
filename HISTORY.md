# 灵语桥的开发记录

从早期的同机 HTML、独立账号服务、手机性能优化到双人联机共读，下面按证据来源列出。仓库的公开提交保留真实时间，后续整理出的旧文件不会回填成早期 Git 提交。

## v1.5.15 · 2026-12-20

[听写](./src/Voice.tsx)可以在断线后换用键盘继续输入。听写服务恢复后可手动重试，支持的设备可主动下载中文听写包。见[回归测试](./tests/voice.test.mjs)与[三种视口的截图](./evidence/v1.5.15/README.md)。仓库根目录补充了[项目封面](./cover.jpg)。

## v1.5.14 · 2026-12-20

[共读](./src/Duo.tsx)在双方提交留言后点亮[画页里的灯](./src/LeafPainting.tsx)。[自卷](./src/SelfPerspective.tsx)支持仅填写经过的真实手记，核对两处引文后可以暂存、修改或撤下建议。[服务端](./api/perspective.mjs)与[网页](./src/portraitRequest.ts)分别校验引文。见[验证记录](./evidence/v1.5.14/README.md)。

## v1.5.13 · 2026-12-20

从[头像菜单](./src/GardenMap.tsx)直接选择本机角色，保留[共用设备时的交接页](./src/Handoff.tsx)。[房间客户端](./src/publicRoom.ts)按本机角色恢复各自的共读席位。[自卷](./src/HistoryPortrait.tsx)移除说明区和外链，保留原话依据。见[字体与切换实测](./evidence/v1.5.13/README.md)。

## v1.5.12 · 2026-12-20

[本机回看](./src/portrait.ts)为短问句和长记录提供不同的观察和追问。[逐项对照](./src/lensPractice.ts)独立于原话证据。[模型服务](./api/perspective.mjs)对两个候选都使用所选视角并核对分析角度。见[原话对照与线上实测](./evidence/v1.5.12/README.md)。

## v1.5.11 · 2026-12-20

[房间客户端](./src/publicRoom.ts)限制建房和入房的等待时间。[访客连接](./src/peerLink.ts)支持原席位恢复，[HTTPS 中继](./src/duoRelay.mjs)支持网络切换。见[双向邀请和断网恢复记录](./evidence/v1.5.11/README.md)。

## v1.5.10 · 2026-12-20

[首页题字](./src/main.tsx)与[字形子集](./art/home-fonts.py)同步更新。[深读请求](./src/portraitRequest.ts)和[核对界面](./src/PortraitAI.tsx)处理长时间无响应、超时后重试和迟到回复。参见[实测记录](./evidence/v1.5.10/README.md)。

## v1.5.9 · 2026-12-20

[自卷](./src/PortraitAI.tsx)支持逐行核对本人记录和单次授权。[分析服务](./cloud/portrait.mjs)在服务端请求模型，验证引文并取消多余请求。查看[上线验证](./evidence/v1.5.9/README.md)。

## v1.5.8 · 2026-12-20

[客户端](./src/publicRoom.ts)增加加入回执恢复、兼容传输与[设备直连](./src/peerLink.ts)。[临时房间](./src/peerRoom.mjs)复用云端共读和游园规则。查看[双向联机结果](./evidence/v1.5.8/README.md)。

## v1.5.7 · 2026-12-20

[双人邀请](./src/PublicDuo.tsx)在后台建房期间保留正在输入的同行码，主动加入优先。[横屏适配](./src/landscape.ts)处理手机键盘同时压缩页面和可视区的情况。可复核[测试](./tests/join-code.test.mjs)与[画面和联机记录](./evidence/v1.5.7/README.md)。

## v1.5.6 · 2026-12-20

[横屏适配](./src/landscape.ts)在同一页面内切换方向，保留共读和输入状态。可复核[界面测试](./tests/landscape.test.mjs)、[资源加载检查](./tests/mobile-load.test.mjs)与[云端浏览器记录](./evidence/v1.5.6/README.md)。

## v1.5.5 · 2026-12-20

[新手指南](./src/fieldguide.ts)用一次晚饭改期串起两个人的经历、感受和下一次约定。[界面](./src/Handbook.tsx)提供同机练习、两台手机的连接方法和改约示例。可复核[指南测试](./tests/handbook.test.mjs)和[移动端、桌面端验证](./evidence/v1.5.5/README.md)。

## v1.5.4 · 2026-12-19

[结灯页](./src/Duo.tsx)显示同伴的去向。双方可在原房间另开共读，或进入[游园大厅](./src/GardenGate.tsx)。[大厅规则](./api/outing.mjs)在两人到齐时掷骰，决定谁从八张画牌中选择去处。[旧猜牌对局](./src/GardenGame.tsx)仍可由原链接进入。

[右上角头像](./src/main.tsx)只允许修改本人昵称。旧的本机称呼不会自动上传。重新保存后，[公网房间](./cloud/worker.mjs)按席位同步昵称，[自建服务](./api/database.mjs)按登录账号更新。参见[技术说明](./ARCHITECTURE.md)、[大厅规则测试](./tests/outing.test.mjs)和[两端游园测试](./tests/public-garden.test.mjs)。

## v1.5.3 · 2026-12-19

[自卷](./src/Self.tsx)可按单人、双人或全部记录回顾自己的原话。联机结灯后，双方各自决定是否把本人写的经过、原因和留言[保存在当前浏览器](./src/duoHistory.ts)。画像在本机按规则整理，原有手记联网分析仍需另行授权。参见[技术说明](./ARCHITECTURE.md)及[本版记录](./evidence/v1.5.3/README.md)。

## v1.5.2 · 2026-12-19

[收件箱](./src/Echoes.tsx)统一呈现当前用户的邀请、回应、信笺和共创进度。参见[通知测试](./tests/notifications.test.mjs)及[本版记录](./evidence/v1.5.2/README.md)。

## v1.5.1 · 2026-12-19

[落子与听潮](./src/ReadingCards.tsx)共用两张牌，展开状态由[双人共读](./src/Duo.tsx)管理。公网和自建房间在同步时传递书写标记，未提交的正文保留在本页。[本版记录](./evidence/v1.5.1/README.md)包含页面和联机验证。

## v1.5.0 · 2026-12-19

公网共读结束后，双方在原房间继续游园。[房间同步](./src/connected.ts)通过 [Worker](./cloud/worker.mjs) 调用[游园逻辑](./cloud/garden.mjs)，沿用[原有规则](./api/room.mjs)处理揭晓、回应、传笺、拾景与桥灯收藏。[普通子页](./src/main.tsx)改用首页的桥标和右侧工具，指南移到正文末。

运行 `git diff v1.4.0 v1.5.0 -- src api cloud tests scripts package.json` 查看变更，核验范围见[本版记录](./evidence/v1.5.0/README.md)。

## v1.4.0 · 2026-12-19

本版从 v1.2.3 继续开发。首页恢复圆形桥标和名称，保留右侧工具，移除中间导航。新增单人、双人入口，[新手指南](./src/fieldguide.ts)按四幕列出操作。修复音乐按钮的静音与暂停操作，音频解码失败时切换到合成曲目。

公网版新增扫码或输码加入，双方在线自动开场。[公网共读页](./src/PublicDuo.tsx)通过[房间客户端](./src/publicRoom.ts)调用 [Cloudflare Worker](./cloud/worker.mjs)，[建表脚本](./cloud/drizzle/0000_rooms.sql)定义 D1 房间记录。自建账号版使用[独立服务](./api/duo.mjs)，手输同行码结伴。

[本版验证记录](./evidence/v1.4.0/README.md)列出核验范围。可运行 `git diff v1.2.3 v1.4.0 -- src api cloud tests scripts art/home-fonts.py` 查看改动。此前的合牌版 v1.3.0 仍保留原标签，以下记录按开发顺序排列。

## 游园版后续修改

v1.3.0 的合牌界面保存在原标签。随后在 [40e5f8b](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/40e5f8b) 恢复了 v1.2.0 的源码和材料。v1.2.1 从该回退点继续，保留每张画牌打开前的动画，沿用游园版流程。可运行 `git diff v1.2.0 v1.2.1 -- src tests` 查看改动。听潮的关节动作在 [figures.ts](./src/figures.ts)，水波和镜头在 [tide.ts](./src/tide.ts)，当时的短版入场时序保存在 [v1.2.1](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/v1.2.1/src/ChapterAction.tsx)。

v1.2.2 四张牌与「连看四幕」共用同一套动画。「听潮」沿用捧信时的留白侧脸，坐姿、手势和离水距离保持原样。[测试](./tests/chapter-action.test.mjs)比对六个时刻的侧脸和发饰，保留头部转动和耳坠摆动。点牌和连续播放都由 [Journey.tsx](./src/Journey.tsx) 中的 Stage 驱动。见[关键帧和浏览器截图](./evidence/v1.2.2/README.md)。

v1.2.3 [语音输入](./src/Voice.tsx)支持手动结束，浏览器识别接续与主机分段转写分别由[听写测试](./tests/voice.test.mjs)和[录音测试](./tests/input.test.mjs)核对。点一张牌，只播放对应的桥景动画。动作结束时，牌面与正文一起出现。点击牌面左上角可重播，草稿仍在。「连看四幕」保留字幕和底部选幕按钮。[动作时序](./src/Journey.tsx)和[出牌测试](./tests/chapter-action.test.mjs)可一起核对。「落子」加快走近和蹲下的节奏，石子飞行与入水保持原速。「寻根」里，女主慢慢展开信笺。花瓣从笺边飘向水面，涟漪散开，浅水中的桃树根在波光中显现。[浮花](./src/peachDrift.ts)和[树根](./src/rootWater.ts)只在第三幕绘制。见[截图与测试记录](./evidence/v1.2.3/README.md)。

## 早期原型

[五步导览](./STEPS.md)串起两次早期网页发布、五个源码阶段和对应测试。仓库中的 `stage-01-core` 到 `stage-05-garden` 均为回顾标签。查看提交时间可用 `git log -1 --format="%h %aI %s" stage-01-core`。

本机留存的 0.5.0 比赛交付包有 74 个条目。此次从中原样提取了 [16 个界面源文件](./evidence/v0.5.0)，包括 [早期双人共读](./evidence/v0.5.0/Pair.tsx)、[手记](./evidence/v0.5.0/Self.tsx)、[四幕长卷](./evidence/v0.5.0/Scroll.tsx) 和 [声音](./evidence/v0.5.0/sound.ts)。当时的项目还没有现在的完整服务端。旧文件只用于比较，不参加当前构建。

- [归档清单](./evidence/archive.json)记录原压缩包和每个文件的 SHA-256。原包为 18,869,682 字节。可以用原包和下方脚本做交叉检查。
- ZIP 中的时间取自本机元数据，无法独立认证创作时间。摘要在本次归档时计算，用于核对内容。
- 早期的 `Scroll.tsx` 与首批 Git 源码和公开 v1.1.1 同名文件逐字节一致。比较 `Pair.tsx` 则能看见纸牌和共读流程的变化。
- [文件比对清单](./evidence/continuity.json)列出初版压缩包、首次源码提交和游园版中内容相同的 20 个文件。包括五个绘图脚本、四张牌的原始 SVG 和两份界面源文件。这两份也计入上面的 16 份，合起来有 34 个不同的文件。第三方许可与配置文件也在比对范围内，内容相同只能核对版本延续。

## 可核对的提交

| 阶段 | 可检查的内容 |
| --- | --- |
| [首个可查的公开网页版本](https://github.com/le3334515-tech/lingyu-bridge/commit/d323c54) | 网页发布仓库的前端构建物。与下方源码仓库分开记录。 |
| [首条开发库提交](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/d4b65310bff388e9e0ae665afa313980135464f6) | 此时已含前后端和测试。更早的逐次编写过程没有连续 Git 记录。 |
| [1.1.0 至 1.1.1 的差异](https://github.com/le3334515-tech/lingyu-bridge-bayhack/compare/6118bce...9806287) | 从跨屏指南验收，到一键听写、角色、灯影与手机加载优化。 |
| [公开版首个快照](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/4574ca612e77c4ef6eb2603b415665e8b0c44af9) | 公开资料另行整理，5 个核心目录的 Git 树和开发库 `9806287` 完全相同。 |
| [保留两支历史的合并](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/1711adf) | 合并两支历史，公开版保留原有 MIT 文本与文档。开发库的 12 条历史仍保有原作者、原时间及原提交哈希。 |
| [游园版改动](https://github.com/le3334515-tech/lingyu-bridge-bayhack/compare/v1.1.1..v1.2.0) | 从旧版到新版本，逐项检查小游戏、声音、昵称、手记、授权、灯下共创与测试。 |

## 复核步骤

请在完整 Git 克隆的主分支上运行。脚本会核对五个阶段的顺序和两个版本的标签。若本地克隆早于这次整理，请先更新主分支并执行 `git fetch --tags`。仅下载 ZIP 无法读取提交历史。

```sh
git log --graph --date=iso-strict --pretty=format:"%h %aI %s" --all
node scripts/verify-history.mjs
git diff v1.1.1 v1.2.0 -- src api tests
npm ci --ignore-scripts
npm run build
npm test
```

无参数运行时，脚本核对已入库的 16 份原型源码，逐一比对首条源码提交和游园版中的 20 个同路径文件，并核验它们与初版清单中的摘要一致。持有早期完整压缩包时，可以再运行 `node scripts/verify-history.mjs "原包路径.zip"`。脚本先比对整包摘要，再直接从压缩包读取上述文件逐一检查，全程在本地完成。

## 开发工具与材料说明

项目开发使用了生成式 AI 辅助编程、排错、测试、插画和文档整理。应用使用 React、Vite 和其他开源组件。角色动作、纸牌交互、分时共读、语音接入、服务器、数据库与测试代码均在仓内，可直接检查。第三方组件、字体、模型、工具和素材边界详见[材料清单](./MATERIALS.md)。

这些记录可供核验代码演变、内容一致性和构建结果。缺失的历史不能从最终文件反推，是否满足赛事要求由赛事方依据赛制及相关证据判定。
