# 询盘分析 · D3 联调

`handler.mjs` 提供 Web 标准的 POST 处理函数，`analysis.mjs` 调用兼容百炼的聊天接口，并按 [D2 Schema](../../docs/engineering/inquiry/analysis.schema.json) 校验响应。计划中的 Next.js 路由为 `POST /api/inquiry-analyses`。团队主分支提供应用基座后，可在 App Router 的 Node.js route 中导出 `createAnalysisPost(...)` 返回的函数。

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

截至本次交付，离线验证覆盖处理函数与模型适配器。平台鉴权、实体查询、生产限额、真实模型质量及部署可达性待联调。

2026-11-28 验证记录：20 项 Node 离线测试与 10 项 D2 合同检查全部通过。运行实测脚本时返回 MODEL_NOT_CONFIGURED，本轮真实模型请求数为 0。
