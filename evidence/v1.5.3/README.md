# 灵语桥 v1.5.3 · 自卷画像

[打开自卷](https://le3334515-tech.github.io/lingyu-bridge/?v=153#profile) · [手机预览](./profile-phone.png) · [原话对照](./psychology.png) · [社会学视角](./roles.png) · [MBTI 四组偏好](./preferences.png) · [荣格八维](./processes.png)

## 哪些内容会进入画像

单人灵语以私存的观心手记为准。双人灵语在结灯后由本人点「存入我的自卷」，只在当前浏览器留下自己写的经过、原因和留言。旧版共读与同题旧页只纳入双方已确认、本人仍在分享的回应等内容。不会补录已失效的临时房间。

打开「全部」，当两种来源在当前视角都有依据时，可以各看一句原文。展开任意线索查看日期、记录类型和原话。要调整来源，可打开手记修改或删除，在「管理双人记录」移除本机副本，或回到旧页撤回对应内容。

## 方法与资料

| 回看角度 | 如何读记录 | 参考资料 |
| --- | --- | --- |
| 心理学 | 把当时发生的事、自己的理解、感受和想要的回应分开，再想一想还有哪些解释。 | [NHS 思维记录练习](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/thought-record/) |
| 社会学 | 回看工作、家庭和同伴关系中不同的责任与期待。分清一种角色里的多项要求，以及不同角色间可能的冲突。 | [OpenStax 社会学导论 4.3](https://openstax.org/books/introduction-sociology-3e/pages/4-3-social-constructions-of-reality) |
| MBTI | 对照自己如何恢复精力、关注信息、做判断和安排生活。同一个人可以在不同场合写到相反的做法。 | [Myers & Briggs 基金会的四组偏好](https://www.myersbriggs.org/my-mbti-personality-type/the-mbti-preferences/) |
| 荣格八维 | 将感觉、直觉、思维和情感分别从内倾和外倾两个方向提问。看当时注意到的细节、联想到的可能、判断标准和在意的价值。 | [Myers & Briggs 基金会的八种心理过程](https://www.myersbriggs.org/unique-features-of-myers-briggs/type-dynamics-processes/home.htm) |

[McCrae 与 Costa（1989）](https://pubmed.ncbi.nlm.nih.gov/2709300/)的研究未支持用截然分开的类型解释人格差异。[Fleeson（2001）](https://pubmed.ncbi.nlm.nih.gov/11414368/)记录到同一个人的行为也会随情境变化。因此这里保留不同场合下的原话和例外，不计算人格分数，也不推断四字母类型、主导功能或心理诊断。

[本机规则](../../src/portrait.ts)用中文短语定位线索。同一条记录中同类表达只计一次，多个线索可以同时出现。每个来源摘录其中出现记录数较多的一项，次数相同按规则顺序选择。同条出现只说明文字写在了一起，不能据此推出因果。规则可能漏掉同义表达，误解反话、否定和转述，也可能受到引导问题措辞影响。原话是判断依据，研究资料提供回看角度，未验证这些匹配规则的准确率。

## 验证

2026 年 12 月 19 日，公开网页对应 [Pages 提交 6a0f564](https://github.com/le3334515-tech/lingyu-bridge/commit/6a0f564c86ef4d6e9ed4d4ea65fa18ea770cda61)。

- [来源和匹配测试](../../tests/portrait-analysis.test.mjs)检查样例、重复、撤回、否定、转述、角色变化、不同来源的对照及原文定位。
- [自卷操作测试](../../tests/history-portrait.test.mjs)和[结灯保存测试](../../tests/duo-history.test.mjs)检查筛选、空记录、切换视角、删除重算、跨标签变化、房间座次和本机身份不一致时的保存。
- Node.js 24.19.0 和 npm 11.17.0 下开发环境 153 项通过。全新目录运行 `npm ci --ignore-scripts`、`npm run build:worker`、`npm run build` 和 `npm test`，152 项通过，缺少可选语音模型跳过 1 项。两次构建的 JS、CSS 和 Worker 的 SHA-256 一致。网页版进入观心或自卷时加载手记脚本，离线 HTML 内嵌全部页面。
- 本版手机首屏测试中，横屏 423,641 字节，竖屏 432,143 字节。计算口径见[首屏测试](../../tests/mobile-load.test.mjs)。线上两个脚本和样式的 SHA-256 均与本地一致。
- 云端 Chrome 和 WebKit 分别在 320×568、390×844、667×375、844×390、1440×900 检查四个视角、依据展开、共读管理和横向溢出。预览图片中的记录均为测试用例。
- [公网双端记录](./live.txt)使用两个独立的 Chrome 移动浏览器环境。两端通过页面实际生成的二维码进入同一个房间，完成四幕。第一端主动保存，第二端保持不保存。第一端游园后回到自卷，只看到本人的三段测试文字。未用实体手机或微信内置浏览器。
