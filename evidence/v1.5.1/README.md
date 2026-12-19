# 灵语桥 v1.5.1 验证记录

2026 年 12 月 19 日，公开网页对应 [Pages 提交 610e4ad](https://github.com/le3334515-tech/lingyu-bridge/commit/610e4ad0196b143834f3c7fbf8b0739e9beb395f)。

## 两人怎样看牌

落子时，每个人的左牌都朝上，右牌都朝下。点开左牌即可打字或语音输入。收起只保留当前页面的草稿，不会交牌。右牌显示同伴的书写状态。双方交牌进入听潮后，右牌翻开，两张都可展开阅读全文。

| 窗口 | 落子 | 展开 | 听潮 |
| --- | --- | --- | --- |
| 手机 | [一正一背](./phone-event.png) | [写下经过](./phone-expanded.png) | [互读](./phone-tide.png) |
| 桌面 | [一正一背](./desktop-event.png) | [写下经过](./desktop-expanded.png) | [互读](./desktop-tide.png) |

截图来自隔离的云端 Chrome 静态预览，使用虚构文字。Chrome、WebKit 分别检查 320×568、390×844、667×375、844×390 和 1440×900 下的卡牌排列、印章位置、提交按钮边界、收起和展开。在 Chrome 手机与桌面尺寸另测翻牌动效，其余尺寸检查减少动态设置。

## 公网与代码

[公网验证记录](./live.txt)来自两个隔离的 Chrome 移动浏览器环境。第二端打开从第一端屏幕二维码解出的链接。两人进入同一房间后，检查展开、收起、再写、提交、到听潮互读，随后走完寻根、结灯与游园。没有使用实体手机摄像头或微信内置浏览器。

- [双端页面测试](../../tests/public-duo.test.mjs)覆盖右牌状态、草稿隔离、长文展开和双向阅读。
- [公网服务测试](../../tests/cloud-garden.test.mjs)与[自建服务测试](../../tests/duo-server.test.mjs)覆盖书写状态、掉线、换轮次和提交后的牌面可见性。
- 在 Node.js 24.19.0、npm 11.17.0 下，开发环境通过全部 132 项。新目录执行 `npm ci --ignore-scripts`、`npm run build:worker`、`npm run build` 与 `npm test`，131 项通过、0 项失败。可选的真实语音模型测试跳过 1 项。两次生成的脚本、样式和 Worker 均通过 SHA-256 比对。
