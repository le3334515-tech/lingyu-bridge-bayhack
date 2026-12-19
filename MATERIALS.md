# 灵语桥 · 材料清单与修改说明

对应 [package.json](./package.json) 中的 1.5.15 版。项目自行开发且有权授权的代码采用 [MIT License](./LICENSE)。第三方软件、字体和模型保留原许可。涉及图像、声音、商标和外部服务时，请分别核对相应来源与使用条件。

[THIRD-PARTY.txt](./THIRD-PARTY.txt) 保留前端组件的版权与许可文本，以及字体、声音和模型来源。[licenses](./licenses) 存放随项目保留的许可副本。公开源码树不包含个人账号、真实对话数据库、语音测试录音、模型权重、推理二进制包或临时隧道程序。

公网联机备用线路调用 [Piping Server 公共实例 ppng.io](https://github.com/nwtgck/piping-server#public-servers)。本次新增浏览器端 Web Crypto 和 Fetch 调用，仓库不分发 Piping Server 的服务端代码，未新增 npm 依赖。

[仓库封面](./cover.jpg)沿用[灵语桥题图](./release/灵语桥-题图.jpg)，文件内容相同。中文听写包由浏览器管理，项目不分发语言包。

## 从何处复现

- **代码**　在仓库根目录按 [README](./README.md) 构建。核对环境使用 [Node.js](https://nodejs.org/dist/v24.19.0/) 24.19.0 和 npm 11.17.0。运行 `npm ci --ignore-scripts`，接着运行 `npm run build`、`npm test`。构建已可直接读取仓内的画稿、声音与字库，无需先安装模型、生成图片或重新合成音乐。
- **版本依据**　将所用 Git 提交与 [package-lock.json](./package-lock.json) 一起保存。下表是全部直接依赖的锁定版本。包名链接到对应的 npm 版本页，锁文件按包记录下载地址与完整性校验值。间接依赖和平台二进制包以锁文件及实际安装结果为准。可用 `npm ls --depth=0` 核对直接依赖，用 `npm ls --all` 查看当前平台所装依赖树。
- **分发时的原始说明**　各包的 LICENSE、COPYING、NOTICE 等文件随 npm 包获取。项目通过包接口调用依赖。前端打包会裁掉未使用的导出，保留 React、React DOM、Scheduler 和 Lucide 的许可。离线网页由 `art/pack.mjs` 嵌入相应文本，静态站点由 `scripts/site.mjs` 生成 `credits.txt` 并复制字库许可。若另行打包第三方模块或程序，请同时保留相应发行版的原始说明。

## 直接依赖

### 运行与接口声明

| 包与来源 | 版本 | 包声明许可 | 用途 |
| --- | --- | --- | --- |
| [@types/qrcode](https://www.npmjs.com/package/@types/qrcode/v/1.5.6) | 1.5.6 | MIT | 二维码 API 类型声明 |
| [lucide-react](https://www.npmjs.com/package/lucide-react/v/0.577.0) | 0.577.0 | ISC | 线性界面图标，含 Feather 衍生部分 |
| [node-llama-cpp](https://www.npmjs.com/package/node-llama-cpp/v/3.22.4) | 3.22.4 | MIT | 主机端 GGUF 本地推理 |
| [qrcode](https://www.npmjs.com/package/qrcode/v/1.5.4) | 1.5.4 | MIT | 公网首页、双人入口与房间邀请二维码 |
| [react](https://www.npmjs.com/package/react/v/19.2.7) | 19.2.7 | MIT | 组件、状态与事件处理 |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.2.7) | 19.2.7 | MIT | 网页组件挂载和更新 |
| [sherpa-onnx-node](https://www.npmjs.com/package/sherpa-onnx-node/v/2.0.4) | 2.0.4 | Apache-2.0 | 主机语音转写接口 |
| [zod](https://www.npmjs.com/package/zod/v/4.3.6) | 4.3.6 | MIT | 服务端请求与数据结构验证 |

### 开发、制图和测试

| 包与来源 | 版本 | 包声明许可 | 用途 |
| --- | --- | --- | --- |
| [@fontsource/ma-shan-zheng](https://www.npmjs.com/package/@fontsource/ma-shan-zheng/v/5.3.2) | 5.3.2 | OFL-1.1 | 字体开发依赖，实际随应用发出的子集见下文 |
| [@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas/v/1.2.1) | 1.2.1 | MIT | 画笺测试与影片绘制 |
| [@resvg/resvg-js](https://www.npmjs.com/package/@resvg/resvg-js/v/2.6.2) | 2.6.2 | MPL-2.0 | SVG 图标与影片画面栅格化 |
| [@testing-library/dom](https://www.npmjs.com/package/@testing-library/dom/v/10.4.1) | 10.4.1 | MIT | 表单及页面交互事件测试 |
| [@types/node](https://www.npmjs.com/package/@types/node/v/24.19.2) | 24.19.2 | MIT | Node.js 类型声明 |
| [@types/react](https://www.npmjs.com/package/@types/react/v/19.2.14) | 19.2.14 | MIT | React 组件类型声明 |
| [@types/react-dom](https://www.npmjs.com/package/@types/react-dom/v/19.2.3) | 19.2.3 | MIT | DOM 渲染类型声明 |
| [axe-core](https://www.npmjs.com/package/axe-core/v/4.14.1) | 4.14.1 | MPL-2.0 | 自动化无障碍检查 |
| [css-mediaquery](https://www.npmjs.com/package/css-mediaquery/v/0.1.2) | 0.1.2 | BSD | 模拟屏幕条件与断点 |
| [esbuild](https://www.npmjs.com/package/esbuild/v/0.27.7) | 0.27.7 | MIT | 打包公网共读和游园的 Worker |
| [jsdom](https://www.npmjs.com/package/jsdom/v/26.1.0) | 26.1.0 | MIT | 在 Node.js 中执行界面与离线页测试 |
| [jsqr](https://www.npmjs.com/package/jsqr/v/1.4.0) | 1.4.0 | Apache-2.0 | 读回二维码，验证生成结果 |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.35) | 8.5.35 | MIT | 解析样式表与排版复核 |
| [sharp](https://www.npmjs.com/package/sharp/v/0.34.5) | 0.34.5 | Apache-2.0 | 画稿缩放、图像处理与导出核验 |
| [typescript](https://www.npmjs.com/package/typescript/v/5.9.3) | 5.9.3 | Apache-2.0 | 类型检查 |
| [vite](https://www.npmjs.com/package/vite/v/7.3.2) | 7.3.2 | MIT | 开发服务与前端打包 |

Lucide 的图标库含源自 Feather 的部分，保留 ISC 及相应 MIT 声明。css-mediaquery 的锁文件简写为 BSD，所装包的 LICENSE 列有三项条件。类型声明仅参与开发或类型检查。

## 字体与字形处理

| 上游及来源 | 版本及作者 | 使用范围与许可 |
| --- | --- | --- |
| [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) | 2.003，The MaShanZheng Project Authors | 标题、题签及补充字形。见 [SIL OFL 1.1](./public/art/font-OFL.txt) |
| [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) | 2.003-H1，字库标识 Adobe，随附许可标注 Google | 正文与补充字形。见 [SIL OFL 1.1](./licenses/NotoSerifSC-OFL.txt) |

版本来自 `art/fonts` 内 TTF 的名称表。保留原有字形轮廓，按固定文案和常用汉字分组。宋体取可变字体的 560 字重。生成 `art/fonts/brush.ttf`、`art/fonts/song.ttf` 供画笺和演示排版，并在 `public/art` 保存 brush、ink、song、body 的 WOFF2 子集。首页另取 home-brush 与 home-song 子集。应用优先读取这些文件，再回退到设备字体。

v1.5.4 使用相同来源和字重重建正文与首页字库，覆盖「掷骰」及头像菜单。设备没有相应中文字形时，昵称还可回退到随项目提供的宋体常用字库。

v1.4.0 的[首页字库脚本](./art/home-fonts.py)分别合并同一字体的 `brush` 与 `ink`、`song` 与 `body`，补入「单」「双」「猜」等字形，再按首页文案裁出 `home-brush.woff2` 和 `home-song.woff2`。两个子集沿用各自上游的 SIL OFL 1.1。仅重做首页子集时，可用仓内已有的四个 WOFF2 文件运行 `python art/home-fonts.py`。

需要重做字库时，从上游取得相应版本的原始字体，在工作副本的 `.engine` 内按下表命名，先运行 `python art/fonts.py`，再运行 `python art/home-fonts.py`。上游主分支可能更新，下面的 SHA-256 来自制作时的原始文件，和子集文件的校验值不同。

| 原始字体 | SHA-256 |
| --- | --- |
| MaShanZheng-Regular.ttf | `6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb` |
| NotoSerifSC-VF.ttf | `050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9` |

## 画稿、动画、声音与示例

| 材料 | 来源与改动 | 复现方式 |
| --- | --- | --- |
| 园景、横卷、四牌与物件静帧 | 团队按古风人物、桥景和交互分镜，用图像生成工具制作。参考画用于风格与构图研究。生成工具的具体模型版本和随机种子未记录 | 以本版本 `public/art` 下已导出的 WebP 为准。参考画和早期生成原稿不作为运行输入。生成内容按来源工具及相关素材适用条件使用，未另作第三方许可承诺 |
| 移动端画稿与图标 | 画稿经 WebP 编码、裁切、合图和缩放。图标由本项目的 `public/mark.svg` 导出 | 运行 `node art/home-sizes.mjs`、`node art/scene-sizes.mjs`、`node art/icons.mjs` 可从仓内母图生成对应衍生图。可在副本中复现，命令会写回目标文件 |
| 动画与交互代码 | 项目实现两人步态、拾石、抛物线落点、纸灯摆动、水面倒影和四牌展开。1.1.1 调整两岸人物、灯罩桃枝、流苏、碎光、手机素材选择和一键听写 | 见 `src/figures.ts`、`src/scene.ts`、`src/lantern.ts`、`src/LeafPainting.tsx`、`src/Voice.tsx`，源代码适用项目 MIT 许可 |
| 公网共读 | [公网共读页](./src/PublicDuo.tsx)通过[房间客户端](./src/publicRoom.ts)调用 [Cloudflare Worker](./cloud/worker.mjs)，[建表脚本](./cloud/drizzle/0000_rooms.sql)定义 D1 房间记录。 | Cloudflare Workers 和 D1 为外部服务。运行 `npm run build:worker` 生成 `dist-worker/index.js`。 |
| 浏览器直连 | [设备连接](./src/peerLink.ts)使用 PeerJS 1.5.5。直连使用 WebRTC，由 PeerJS 协商连接。通过邀请方联机时，已提交的内容会经过对方设备。独立直连房间存在发起人的页面内存中，刷新或关闭会结束该房间。双方仍需联网，浏览器需要支持 WebRTC。 | [许可与依赖](./licenses/PeerJS-LICENSES.txt) · [PeerJS 文档](https://peerjs.com/client/faq) |
| 自卷 AI 深读 | [分析接口](./cloud/portrait.mjs)使用阿里云百炼托管的 [DeepSeek V4.1 Flash](https://help.aliyun.com/zh/model-studio/deepseek-v4-1-flash)。 | 仅在逐次确认后传送所选原话与视角。外部服务按供应商条款使用，仓库不含模型权重或密钥。 |
| 公网游园 | [游园逻辑](./cloud/garden.mjs)复用 [room.mjs](./api/room.mjs)，通过[同步模块](./src/connected.ts)在共读房间内继续游园。 | D1 存储已提交的文字、活动记录及拾景压缩图。草稿、观心与自卷不进共读房间。自卷 AI 深读需单独确认选文。房间连续 30 分钟无活动后不可再读取，后续访问时分批清理。 |
| 自建账号共读 | 使用手输同行码与独立房间进度 | 见 [Duo.tsx](./src/Duo.tsx)、[duo.mjs](./api/duo.mjs) 和 [Visits.tsx](./src/Visits.tsx) |
| 《桥上听雨》《花径初晴》《一灯两影》、石子入水及操作声 | 两首新增乐曲由 `src/score.ts` 用 Web Audio 在本地按需合成。项目脚本用程序生成拨弦、水声和提示音。声轨合成脚本不读取第三方歌曲或演奏采样 | 成品见 `public/sound/river.mp3` 和 `stone.wav`。先运行 `python art/music.py` 与 `python art/stone.py`，得到 `.engine/river.wav` 与落水声。可用 FFmpeg 将前者编码为 MP3。运行时的合成与播放见 `src/sound.ts` |
| 演示画面、案例与数据 | 小满、云舟和改约示例供演示和测试。界面截图由应用生成。运行中产生的真实用户内容不作示例数据 | 使用新手练习重走流程。重制完整剪辑另需自备操作录屏，`art/film.mjs` 和 `art/film_score.py` 用于演示剪辑与配乐 |

## 可选模型及本地推理

[模型获取脚本](./scripts/models.mjs) 列出来源、文件大小与 SHA-256，下载至本机 `.engine`，校验通过后启用。可按需安装单个模型，或使用 `npm run setup:models` 下载两者。安装后重启主机。使用 `node scripts/models.mjs --verify` 离线校验两者，单项校验可追加 `--voice` 或 `--guide`。

| 外部材料 | 来源、版本及许可 | 用途和取得方式 |
| --- | --- | --- |
| Qwen3-4B-GGUF | Qwen Team 的 [Q4_K_M 量化文件](https://huggingface.co/Qwen/Qwen3-4B-GGUF)，另有 [ModelScope 来源](https://modelscope.cn/models/Qwen/Qwen3-4B-GGUF)。[Apache-2.0](./licenses/Qwen3-LICENSE.txt) | 本机生成候选读法、润色和观察。执行 `node scripts/models.mjs --guide` |
| SenseVoiceSmall | [FunAudioLLM / Alibaba Group](https://huggingface.co/FunAudioLLM/SenseVoiceSmall) 的模型，采用 [csukuangfj 转换的 2024-07-17 版](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)。见 [FunASR 模型许可 1.1](./licenses/FunASR-Model-LICENSE.txt) 及下载的 `asr/LICENSE` | 执行 `node scripts/models.mjs --voice` 下载 int8 ONNX 权重、词表和许可说明，供主机转写。原始模型署名与许可见 [FunASR](https://github.com/modelscope/FunASR) |
| 原生推理组件 | [llama.cpp](https://github.com/ggml-org/llama.cpp) 和 [ggml](https://github.com/ggml-org/ggml) 采用 MIT，[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 采用 Apache-2.0，[ONNX Runtime](https://github.com/microsoft/onnxruntime) 采用 MIT。原文见 [licenses](./licenses) | 由下层平台包提供。Windows x64 对应 @node-llama-cpp/win-x64 或 win-x64-vulkan 3.22.4 及 sherpa-onnx-win-x64 2.0.4。组件内部版本随发行包，未单独指定 |
| 浏览器听写 | 使用设备的 SpeechRecognition 接口或系统键盘听写，版本及条款取决于浏览器和设备提供方 | 支持时可语音输入。浏览器服务可能联网，设备语言包由浏览器或系统管理。源码仓不分发该服务或语言包 |

两个模型均使用上游已经转换或量化的文件。项目通过 `api/inference.mjs` 与 `api/speech.mjs` 调用，未在仓库发布重新训练的权重。模型缺失时仍可手写、使用示例并完成共读流程。

## 可选制作、测试与连接工具

| 工具及获取 | 核对版本 | 用途及上游许可 |
| --- | --- | --- |
| [Python](https://www.python.org/downloads/) | 3.14.6 | 素材与打包脚本，PSF 许可 |
| [NumPy](https://pypi.org/project/numpy/2.5.5/) 和 [SciPy](https://pypi.org/project/scipy/1.18.1/) | 2.5.5、1.18.1 | 合成与滤波，BSD-3-Clause。各发行包内的附属库保留原说明 |
| [fontTools](https://pypi.org/project/fonttools/4.69.1/) 和 [Brotli](https://pypi.org/project/Brotli/1.2.1/) | 4.69.1、1.2.1 | 字体子集和 WOFF2 编码，MIT |
| [Playwright](https://www.npmjs.com/package/playwright/v/1.55.0) | 1.55.0 | 独立云端浏览器的布局与性能复测，Apache-2.0。按测试脚本准备浏览器，浏览器程序各有许可。普通 `npm test` 无需此项 |
| [FFmpeg](https://ffmpeg.org/download.html) | 工具版本未锁定 | 可选音频编码和路演剪辑，许可随构建选项及所用编解码器变化。项目不随源码提供该程序 |
| [curl](https://curl.se/download.html) | 使用系统版本 | 模型下载，curl 许可。脚本按所选模型校验结果文件 |
| [cloudflared](https://github.com/cloudflare/cloudflared/releases) | 本机核对为 2026.12.0 | 仅在手动运行 `npm run share` 后用于临时外网入口。程序见 [Apache-2.0](./licenses/cloudflared-LICENSE.txt)，网络转发服务另受提供方条款约束 |

Node.js 的内置 SQLite 用于主机数据存储。Node.js 及随其发行的组件说明见 [Node-LICENSE.txt](./licenses/Node-LICENSE.txt)。上述独立工具的版本用于复核制作环境，生成好的界面素材已在源码树中，普通应用构建不要求安装全部制作工具。
