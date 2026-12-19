# 灵语桥 · 从四张牌到两人共创

想核对开发过程，可以跟着一个问题读下去。周五的晚饭改到了周日，两个人怎样各自说完，读到对方愿意公开的话，再在桥上留一盏灯？

这份导览在游园版发布后按原提交整理。下列时间取自 2026 年 12 月 19 日的 Git 记录，均为北京时间。各节标题链接指向提交详情，正文链接指向当时的源码和测试。点开同一处交互的两个版本，就能看到具体改了哪些步骤。

## 原型留存 · 0.5.0

最早留存的[双人共读](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/evidence/v0.5.0/Pair.tsx#L259-L268)调用 `Scroll`。点牌时 [turn()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/evidence/v0.5.0/Scroll.tsx#L17-L27) 切换当前牌，[样式](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/evidence/v0.5.0/scroll.css#L10)让它在原地旋转 180 度。换人时，[switchRole()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/evidence/v0.5.0/main.tsx#L123-L129) 直接切换本机角色。

这批 [16 个源文件](./evidence/v0.5.0)从早期交付包提取，随 [57b70d0](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/57b70d0a070e195a727be333b0f4e2467f57cc01) 归档。[清单](./evidence/archive.json)可核对文件内容，压缩包时间无法独立证明创作时间。

## 更早的网页发布记录

网页发布库在 [15:49 发布免登录体验版](https://github.com/le3334515-tech/lingyu-bridge/commit/d323c54bd30bd3f6fe9cd6f66e6b3b376c981621)，[16:06 加入新手指南和五步练习](https://github.com/le3334515-tech/lingyu-bridge/commit/573c26da046ee633c2316e6a29260c62a598a0d3)。两次提交均早于源码库的首条提交。这里能查到当时的页面、资源和打包结果。

## 一　16:08 · 同机交接与双机共读 · [d4b6531](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/d4b65310bff388e9e0ae665afa313980135464f6)

首条源码提交已经包含前后端。共读入口改用 [Board](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/src/Pair.tsx#L294-L298)，[transform()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/src/Journey.tsx#L200-L217) 量出原牌与面板的位置，让牌沿原路展开、收回。同机换人先显示[交接页](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/src/main.tsx#L256)。双机由服务端 [project()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/api/room.mjs#L151-L166) 过滤内容，揭晓后只传递对方勾选的原话。[五幕测试](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/tests/product.test.mjs#L57-L86)检查交接时上一人的文字是否消失。

## 二　16:44 · 手机上读指南 · [6118bce](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/6118bce55bd04279a05b6893117d446aaf1cadae)

窄屏上，返回键、目录和标题容易挤到一起。[指南样式](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/6118bce55bd04279a05b6893117d446aaf1cadae/src/handbook.css#L13-L18)给两侧按钮留出宽度，允许标题换行。[布局测试](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/6118bce55bd04279a05b6893117d446aaf1cadae/tests/layout-check.mjs#L51-L105)逐一比较控件和文字的位置，还检查底栏是否遮住正文。

## 三　17:15 · 测加载速度和操作反馈 · [aba9c66](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86)

这一阶段的[测速脚本](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86/tests/phone-perf.mjs#L110-L124)比较三次冷启动和一次复访，汇总首屏绘制、按钮可用时间和下载量。本次提交新增[六种屏幕检查](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86/tests/layout-check.mjs#L236-L256)，确认结灯有水面倒影、按钮中心可点。另用[模拟语音](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86/tests/layout-check.mjs#L15-L30)验证[校对和取消](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/aba9c66c15a2660f8d889fc5736dd3ba0cd8bb86/tests/layout-check.mjs#L291-L313)不会覆盖原稿。

## 四　17:36 · 一键听写与桥灯倒影 · [9806287](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/9806287eb763f7647b0228a9205035f23dd3ba6d)

早先点语音会先进入[选择面板](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/src/Voice.tsx#L173-L178)。现在 [begin()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/9806287eb763f7647b0228a9205035f23dd3ba6d/src/Voice.tsx#L255-L269) 根据设备能力直接录音、听写或引导键盘输入，[测试](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/9806287eb763f7647b0228a9205035f23dd3ba6d/tests/voice.test.mjs#L32-L56)要求校对后才追加文字。桥下的[32 道黄线](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/d4b65310bff388e9e0ae665afa313980135464f6/src/scene.ts#L173-L188)也改为[随水面摇动的七色碎光](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/9806287eb763f7647b0228a9205035f23dd3ba6d/src/lantern.ts#L62-L96)。

## 五　18:07 · 游园与灯下共创 · [225b3a3](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/225b3a3f593b20cfb90411ff370308060e474c56)

[57b70d0](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/57b70d0a070e195a727be333b0f4e2467f57cc01) 加入游园交互，随后补齐交付材料。[选牌](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/src/ChoiceDeck.tsx#L27-L52)可以先看再选，最后由[确认按钮](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/src/Pair.tsx#L163-L183)提交。结灯时 [meeting()](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/src/scene.ts#L125-L154) 让两人走近桥心、伸手挂灯。重访时，[灯下小桌](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/src/tableScene.ts#L75-L86)允许先放灯或先添茶。[场景测试](https://github.com/le3334515-tech/lingyu-bridge-bayhack/blob/225b3a3f593b20cfb90411ff370308060e474c56/tests/scene.test.mjs#L25-L78)核对两种顺序的最终画面。

## 怎样复核

按顺序检出下列回顾标签，就能在本地查看每个阶段的真实文件。标签创建于整理之日，原始提交号和提交时间保留不变。

| 一 · 共读 | 二 · 指南 | 三 · 验收 | 四 · 桥灯 | 五 · 游园 |
| --- | --- | --- | --- | --- |
| `stage-01-core` | `stage-02-guide` | `stage-03-checks` | `stage-04-lantern` | `stage-05-garden` |

```sh
git log --graph --oneline --decorate --all
git diff stage-01-core stage-02-guide -- src/handbook.css
git diff stage-03-checks stage-04-lantern -- src/Voice.tsx
git diff stage-04-lantern stage-05-garden -- src/scene.ts
```

在完整克隆中运行 `node scripts/verify-history.mjs`，再按[开发记录](./HISTORY.md)比较版本。团队使用生成式 AI 辅助编程、排错、测试、插画与文档整理，详见[材料清单](./MATERIALS.md)。首条提交之前缺少连续的编写记录，以上材料只能说明可查版本间的变化，无法单独判定全部创作过程。

## 续篇 · 两个人各选一句，一起翻开

游园版之后，团队把「同一件事可能有两种理解」做成一张可以分开的牌。以下两次提交可以分别检查数据和画面。

1. [逐张确认与撤回](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/3fae7f0bc24bba613c175933d47d5272238dfff2)加入每道题的两个回答位置。查看 `api/duets.ts` 的 `visibleDuet` 和 `tests/duets.test.mjs`，可核对第二个人交牌前收到哪些字段，以及只选一句后完整原稿留在哪里。
2. [翻牌入口与四幕共读](https://github.com/le3334515-tech/lingyu-bridge-bayhack/commit/fd6f4d2bcc465918823e3a48b1038e8173d6679c)把首页收为一张牌。打开 `src/TurnCards.tsx` 查看两张人物牌共用的动画，打开 `tests/flip-round.test.mjs` 查看三种选法、四次双人揭晓和撤回后的结果。

试读[周五改约](https://le3334515-tech.github.io/lingyu-bridge/#flip/friday)时，先开「听潮」，再点「寻根」。上一张已经揭晓，这张仍要单独决定要不要分享。真实双账号测试使用临时数据库，示例里的云舟只用预设回答。
