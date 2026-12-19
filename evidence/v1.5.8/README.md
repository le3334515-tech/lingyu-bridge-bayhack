# 手机与电脑双向联机验证

2026 年 12 月 20 日，GitHub Pages 版本 [7bf8a91](https://github.com/le3334515-tech/lingyu-bridge/commit/7bf8a91d932b680cc1df075e93cb846eb605f76f)。使用 Chrome 和 WebKit 引擎，分别以 390×844 的手机环境和 1366×768 的桌面环境访问正式页面。每次使用全新的浏览器上下文，发起端生成真实同行码，加入端逐字输入，双方进入落子、分别提交不同测试内容，在听潮打开对方卡牌并核对正文。

| 共读接口可达情况 | 手机邀请电脑 | 电脑邀请手机 |
| --- | --- | --- |
| 两端正常 | 通过 | 通过 |
| 仅加入端无法访问 | 通过 | 通过 |
| 仅发起端无法访问 | 通过 | 通过 |
| 两端均无法访问 | 通过 | 通过 |

模拟阻断仅针对共读接口，设备仍可访问网页、PeerJS 信令和 WebRTC。验证没有使用真实用户数据，未在微信真机或不同运营商网络上实测。结果按测试任务记录，普通联机在三个任务里都会执行。下方 offline 指模拟某一端访问不到共读接口。

本地安装依赖并执行 `npm run build` 后，可运行 `node --test tests/duo-routes.test.mjs tests/room-recovery.test.mjs tests/peer-room.test.mjs` 检查重试和直连房间规则。

```text
chrome | mobile to desktop | PASS public invitation and both reached event
chrome | mobile to desktop | PASS both submitted different cards and opened the other card in tide
chrome | desktop to mobile | PASS public invitation and both reached event
chrome | desktop to mobile | PASS both submitted different cards and opened the other card in tide
chrome | mobile to desktop guest offline | PASS public invitation and both reached event
chrome | mobile to desktop guest offline | PASS both submitted different cards and opened the other card in tide
chrome | desktop to mobile guest offline | PASS public invitation and both reached event
chrome | desktop to mobile guest offline | PASS both submitted different cards and opened the other card in tide
webkit | mobile to desktop | PASS public invitation and both reached event
webkit | mobile to desktop | PASS both submitted different cards and opened the other card in tide
webkit | desktop to mobile | PASS public invitation and both reached event
webkit | desktop to mobile | PASS both submitted different cards and opened the other card in tide
webkit | mobile to desktop host offline | PASS public invitation and both reached event
webkit | mobile to desktop host offline | PASS both submitted different cards and opened the other card in tide
webkit | desktop to mobile host offline | PASS public invitation and both reached event
webkit | desktop to mobile host offline | PASS both submitted different cards and opened the other card in tide
webkit | mobile to desktop | PASS public invitation and both reached event
webkit | mobile to desktop | PASS both submitted different cards and opened the other card in tide
webkit | desktop to mobile | PASS public invitation and both reached event
webkit | desktop to mobile | PASS both submitted different cards and opened the other card in tide
webkit | mobile to desktop both offline | PASS public invitation and both reached event
webkit | mobile to desktop both offline | PASS both submitted different cards and opened the other card in tide
webkit | desktop to mobile both offline | PASS public invitation and both reached event
webkit | desktop to mobile both offline | PASS both submitted different cards and opened the other card in tide
```
