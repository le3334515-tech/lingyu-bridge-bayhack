# 灵语桥 · v1.3.0 翻牌版

项目采用 [MIT License](./LICENSE)。外部材料、修改说明及获取方式见[材料清单](./MATERIALS.md)。原有记录的保存方式见[技术说明](./ARCHITECTURE.md)。[开发溯源](./HISTORY.md)列出不同阶段可复核的证据。

## 版本内容

- v1.3.0 首页改成一张可点开的画牌。三选一示例从 `#flip/try` 开始，四题示例从 `#flip/friday` 开始。真实牌局由双方逐题确认，支持寻根私藏、单句分享、撤回、分时添物与共同收藏。旧园子保留在 `#classic`，五步练习仍可用 `#practice` 打开。
- v1.2.0 游园版加入昵称、游园图、可收回的插画选择牌和双人猜牌。更新手记、回看与逐段分享，支持选择反思角度。用户可手动选曲或导入本地音频。进入共读可自动投石，灯下小桌可分时添灯和茶。
- v1.1.1 更新双人造型、桃枝纸灯与倒影，加入直接听写、手机素材分级加载和新手练习。

## 核验

在完整克隆中执行 `git rev-parse HEAD` 记录正在检查的提交。通过 `git diff v1.2.0 HEAD -- src api tests` 比较游园版和当前检出的实现。运行 `node scripts/verify-history.mjs` 可以复核游园版及更早的记录，范围见[开发记录](./HISTORY.md)。

使用 Node.js 24，先执行 `npm ci --ignore-scripts` 和 `npm run build`，再运行 `npm test`。如需单独检查本版的翻牌和角色权限，可在构建后运行下列命令。

```sh
node --test tests/duets.test.mjs tests/flip-round.test.mjs tests/handbook.test.mjs
```

公开源码不附模型、真实录音或个人数据库。缺少语音模型或样本时，本机语音识别测试会跳过。浏览器授权和联网模型的模拟用例用于检查交互与传输内容，真机录音和所选服务的效果需要在对应环境中另测。
