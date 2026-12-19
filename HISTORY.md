# 灵语桥的开发记录

评审可以从早期的同机 HTML、带独立账号的服务端、手机性能优化，一路比较到本次游园版。下面按证据来源分别列出。仓库的公开提交保留真实时间，后续整理出的旧文件不会回填成早期 Git 提交。

## 早期原型

本机留存的 0.5.0 比赛交付包有 74 个条目。此次从中原样提取了 [16 个界面源文件](./evidence/v0.5.0)，包括 [早期双人共读](./evidence/v0.5.0/Pair.tsx)、[手记](./evidence/v0.5.0/Self.tsx)、[四幕长卷](./evidence/v0.5.0/Scroll.tsx) 和 [声音](./evidence/v0.5.0/sound.ts)。当时的项目还没有现在的完整服务端。旧文件只用于比较，不参加当前构建。

- [归档清单](./evidence/archive.json)记录原压缩包和每个文件的 SHA-256。原包为 18,869,682 字节。可以用原包和下方脚本做交叉检查。
- ZIP 中的时间取自本机元数据，无法独立认证创作时间。摘要在本次归档时计算，用于核对内容。
- 早期的 `Scroll.tsx` 与首批 Git 源码和公开 v1.1.1 同名文件逐字节一致。比较 `Pair.tsx` 则能看见纸牌和共读流程的变化。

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

用完整 Git 克隆运行，不能用浅克隆或仅下载的 ZIP 替代提交历史。

```sh
git log --graph --date=iso-strict --pretty=format:"%h %aI %s" --all
node scripts/verify-history.mjs
git diff v1.1.1 v1.2.0 -- src api tests
npm ci --ignore-scripts
npm run build
npm test
```

持有早期完整压缩包时，可以再将文件路径作为参数传给 `node scripts/verify-history.mjs`。脚本在本地读取文件，不上传原包。

## 开发工具与材料说明

项目开发使用了生成式 AI 辅助编程、排错、测试、插画和文档整理。应用使用 React、Vite 和其他开源组件。角色动作、纸牌交互、分时共读、语音接入、服务器、数据库与测试代码均在仓内，可直接检查。第三方组件、字体、模型、工具和素材边界详见[材料清单](./MATERIALS.md)。

这些记录可供核验代码演变、内容一致性和构建结果。缺失的历史不能从最终文件反推，是否满足赛事要求由赛事方依据赛制及相关证据判定。
