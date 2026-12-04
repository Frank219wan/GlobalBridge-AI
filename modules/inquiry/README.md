# C 模块 · 询盘核实与商务沟通

使用 Node.js 24.2+，在本目录运行 `node demo/rehearse.mjs`，或在 Windows 双击 `start-demo.cmd`。入口会创建独立 SQLite 排练库，生成版本 2、1,250 Stück 的参考询盘。询盘抽取与双语回复在排练模式中使用固定样例和模板。

| 交付 | 入口 |
| --- | --- |
| 排练步骤、独立场次与重开 | [D12 演示指南](D12-演示指南.md) |
| 字段、分析响应和三类标准询盘 | [D2 合同与样例](../../docs/engineering/inquiry/README.md) |
| 报价方读取确认版本与数量 | [D7 报价联调](D7-报价联调.md) |
| WebView2 异常恢复与剪贴板 | [D10 双端回归](qa/D10-双端回归.md) |
| 三类询盘的保存、报价预填及英德回复 | [D11 回归记录](qa/D11-询盘回归.md) |

## 平台集成进度（2026-12-01）

C 已接入 A 的 `feat/platform-catalog-prisma@8cfa8a4`。在平台登录后打开 `/inquiries` 查看本工作区的询盘，或打开 `/inquiries/new?customerId=…&productId=…` 从已有资料开始录入。客户和产品必须属于同一工作区。

| 环节 | 平台行为 |
| --- | --- |
| 分析 | `POST /api/inquiry-analyses` 接收 customerId、productId 和最多 12,000 字的 inquiryText，返回 D2 六项字段、证据、风险、缺项和追问。分析失败可在当前页面继续手工核实。 |
| 确认 | `POST /api/inquiries` 使用 Idempotency-Key 防止重复创建。`PATCH /api/inquiries/{id}` 携带当前 version，旧版本返回 409。只保存核实结果，原文与原文证据不入库。 |
| 回复 | `POST /api/inquiries/{id}/reply` 从指定确认版本生成英语或德语草稿，可在页面编辑和复制。未配置模型时可使用模板。 |
| 报价 | D 可读取 `GET /api/inquiries/{id}/quote-defaults`，获得当前确认版本、数量和关联资料。计价单位匹配时返回目录单价与币种，单位不一致时留空，由报价方核实。 |

平台安装和迁移见 [开发说明](../../DEVELOPMENT.md)。B 的客户详情已接入新建询盘；D 的报价页面、E 的桌面壳可按上述路径接入。团队共享环境中的百炼调用和桌面端验收仍待执行。

## 询盘分析与模型接入

平台分析路由通过 `createAnalysisPost` 复用会话、关联校验与工作区额度。`analysis.mjs` 校验模型响应与 [D2 Schema](../../docs/engineering/inquiry/analysis.schema.json)。

## 本地验证

在本目录执行 `npm ci` 和 `npm test`。离线测试将合成响应送入相同的模型适配器和 POST 处理函数，不需要账号。D2 原有样例通过仓库根目录的 `pwsh -File docs/engineering/inquiry/verify.ps1` 重跑。

## 真实模型试调

在服务端设置以下环境变量，变量值由拟部署环境的百炼账号负责人提供。

| 变量 | 内容 |
| --- | --- |
| DASHSCOPE_API_KEY | 对应地域的服务端凭证 |
| INQUIRY_MODEL_ID | 账号实际开通且支持非思考 JSON 输出的候选模型 ID |
| INQUIRY_MODEL_BASE_URL | 该地域 OpenAI 兼容 Base URL，路径止于 /compatible-mode/v1 |

运行 `npm run probe`，脚本按顺序使用 D2 的三份合成询盘，每份最多调用一次，逐条报告用时、返回的 token 用量和预期字段差异。配置缺失时以 MODEL_NOT_CONFIGURED 退出。需要人工核对样例时，运行 `npm run probe -- --show-synthetic`。每次执行都会重新请求模型。脚本仅处理仓库内固定样例。

人工核对产品、规格、目的地、日期与付款含义、冲突证据及英德追问质量。将实测时间、模型 ID、地域、endpoint、三条结果和实际账单/额度记入团队验证记录后，再决定是否锁定候选模型。token 用量不能直接推断账户余额。[百炼兼容接口](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope) · [百炼结构化输出](https://help.aliyun.com/zh/model-studio/qwen-structured-output)

## 接入平台

| 依赖 | 契约 |
| --- | --- |
| getWorkspace(request) | 通过 A 的服务端会话返回 workspaceId，未登录时返回 null。 |
| hasReferences({ workspaceId, customerId, productId }) | 使用当前工作区同时查询客户与产品，两者均可用时返回 true。 |
| reserveCall(workspaceId) | 按团队限额原子预占一次调用额度，拒绝时返回 false。 |
| analyze(inquiryText) | 默认使用本模块的真实模型适配器。只把正文传给模型；原文和凭证不写入日志或数据库。 |

服务端先核实工作区、关联和额度，再请求模型。成功响应只含六项字段、风险、缺失项和追问。校验每项证据是否逐字来自原文，拒绝结构错误、缺项列表不一致或截断的输出。模型给出的业务含义仍由用户确认。未登录、无权访问关联、正文错误、工作区限额、模型失败与超时分别按 401、404、422、429、503、504 返回；错误体含 requestId。

平台鉴权、跨工作区隔离、幂等保存、版本冲突、报价单位和双语模板已在独立 PostgreSQL 上通过接口回归。另在 Edge 使用真实登录验证了客户和产品预选、分析失败后的手工录入、刷新回查、英德回复及报价预填。浏览器本地测试使用 `http://localhost:端口`，与平台的同源校验保持一致。真实模型质量与共享部署可达性需在团队环境验收。

2026-11-28 验证记录：20 项 Node 离线测试与 10 项 D2 合同检查全部通过。运行实测脚本时返回 MODEL_NOT_CONFIGURED，本轮真实模型请求数为 0。

## D4–D5 离线演示

在本目录运行 `npm run demo`，直接用 Edge 打开生成的 `dist/inquiry-demo.html`。单个 HTML 内嵌合成样例与全部页面资源，可离线演示；刷新清空页面内的修订。演示 ID 与版本仅供预览。平台版可从客户详情或 /inquiries/new 进入，登录后可保存、刷新和回查询盘。跨设备验收需使用团队共享部署。

| 演示 | 操作和核对点 |
| --- | --- |
| 完整德文 | 分析默认样例，将 1,000 改为 1,250 并确认，展开交接字段核对数量与单位。再修改一次，确认 ID 不变、版本递增。 |
| 英文缺项 | 检查缺失的数量和付款条件。数量留空时交接值为 null；填写数量时须补单位。模糊交期可明确核实或留待追问。 |
| 数量冲突 | 对照 800 和 1,200 的两处证据。未经修订时交接数量与单位均为 null。补充已核实数量后再确认。 |
| 自定义正文 | 粘贴自定义文本，分析提示未匹配且保留原文，点击“手动核实”可继续。 |

本机 Edge 已执行上述流程，并验证非法数量、字符上限、放弃重置、窄屏无横向溢出以及页面不发起外部网络请求。20 项 D3 测试及 10 项 D2 检查也已重新通过。

## D6 本地持久化联调

使用含 node:sqlite 的 Node.js 24+，在本目录执行 `npm run records`，打开 http://127.0.0.1:4376/inquiries 。从「新建询盘」进入核实页，保存后浏览器地址变为详情；刷新或重启服务后可按同一 ID 回查。列表每页 20 条。两个标签页编辑同一旧版本时，后保存的一方收到 409 并保留输入。

本机固定演示工作区与 D2 合成客户、产品关联。服务仅监听回环地址。SQLite 文件位于模块的 `.demo-data/inquiries.sqlite`，已忽略提交。记录仅接收确认字段、风险与追问；原文和证据片段不写入。平台版复用 A 的会话和工作区关联校验，通过 Prisma 将确认记录保存到 PostgreSQL。

## D8 商务回复

打开已保存询盘，选择 English 或 Deutsch，生成草稿后可编辑、复制。POST /api/inquiries/{id}/reply 接收 language、version，返回 subject、body、followUpItems、version、language、mode。回复草稿只保留在页面内。确认值保留采购术语的原文，未核实的条件转为追问。

未设置模型配置时使用本地双语模板。配置百炼后，模型选择开场白与字段顺序，服务端校验并填入已确认值。生成前后均检查版本；版本变化返回 409，模型失败返回 503 或 504。独立 WebView2 回归已通过；真实模型和 E 的正式壳待联调。

## B 客户交接（2026-12-02）

B/C 共用同一张客户表。已执行 A/C 迁移的环境按顺序追加 `202612020001_market_customer_extension`，保留现有客户 ID 和询盘。曾单独运行 B 草案迁移的实验库沿用原分支，使用全新实验库验证此集成版。B 保存的客户携带来源产品，在客户详情点击「新建询盘」预选客户和产品。客户可采购工作区内其他有效产品，询盘页允许更换，原发现记录仍保留其来源产品。旧演示客户仍可手选产品。
