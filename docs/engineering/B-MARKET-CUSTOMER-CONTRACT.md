# B 市场与客户接口交接 — 2026-12-03

> 最新本地未提交修复见根目录 `B_FINAL_CODE_REVIEW.md`、`B_RUNTIME_RECOVERY_REPORT.md` 和 `B_C_UNIFIED_SCHEMA_PROPOSAL.md`。以下历史说明以新增补充为准；共享 Schema/迁移仍待 A 确认。

## 最新增量合同

- `createMarketRuntime()` 区分 `MOCK`（仅非生产）、`LIVE`（三家真实 Adapter、凭证及逐 Provider 正式授权策略齐全）和 `DISABLED`。历史 GET 与客户保存独立于搜索 Runtime；LIVE 客户保存检查当前策略。默认正式模式禁用。
- `POST /api/market-runs` 除搜索状态、候选和证据外，返回 `marketIntelligenceStatus`、`modelExecutionStatus`、`marketIntelligence[]`、`queryPlanning`、`modelErrors[]`。这些章节仅在模型实际运行且对应证据获准持久化时保存。没有配置模型时为 NOT_RUN；真实 LLM 未验收。
- `PATCH /api/market-runs/{id}` 输入 `{version: number}`，仅标记报告已保存；首次保存增加版本，重复保存幂等，过期版本返回 409 `VERSION_CONFLICT`。`GET /api/market-runs?saved=true` 是 Dashboard 的已保存报告列表；未带参数是全部历史。
- 候选 `MarketRun` Schema 新增 `marketIntelligence`、`savedAt`、`version`、`updatedAt`。仅在一次性本机 PostgreSQL 验证了候选增量迁移，未执行共享库迁移。
- 客户详情可选展示 C 的实际 `/inquiries/new?customerId=...&productId=...` 入口；默认关闭，需 C 路由和客户产品配对规则确认后才设置 `C_INQUIRY_ENTRY_ENABLED=true`。B 不创建询盘，也不修改 C 内部规则。
- 去重使用与 Core 一致的 PSL 注册域名与 NFKC 法人名称；同域不同法人分开。多域同法人仍需独立法律主体 ID 或人工确认。

当前本地修复分支基于 `integration/all-branches@0f43a7d55fb73eec1b685516dcc540f25b30f82b`。A 已确认保留原 `customers` 表及 ID、采用单产品关联，并允许修改公共 Origin 检查。新增迁移 `202612020001_b_customer_extension` 在 A 的 `202612010001_inquiry_references` 之后执行；仅在一次性本地 PostgreSQL 验证，未连接共享或生产数据库。详情见根目录 `B_INTEGRATION_RECOVERY_REPORT.md`。

## API 及鉴权

所有路由使用 A 的 `workspace()`、`body()`、`field()`、`Failure` 和 `handle()`。未登录返回 401；跨工作区或未知产品、运行、候选、客户返回 404；输入错误 422。列表按工作区分页，详情再次按工作区查找。

| 路由 | 当前实现 |
| --- | --- |
| `POST /api/market-runs` | 读取当前工作区真实 Product，映射为 ProductContext，调用 B Core；按 Runtime 模式选择 Mock 或获准的 LIVE。先完成外部运算再用事务保存获准的运行、来源、候选和市场章节；未配置正式策略返回 503。 |
| `GET /api/market-runs`、`GET /api/market-runs/{id}` | 工作区历史与候选/来源详情；历史时间与 Mock provenance 明示。 |
| `POST /api/customers` | 只接受 runId、candidateId；服务端重读同工作区 Product、Candidate、证据，核对字段值、权限和严格规则核验；规范化官网主机+法人名称去重。同一客户和产品幂等返回既有 ID；同一客户、不同产品返回 409 `CUSTOMER_PRODUCT_CONFLICT`，并发冲突回查采用相同检查。 |
| `GET /api/customers`、`GET /api/customers/{id}` | 工作区客户列表与已保存事实/证据；旧客户可无 Product、Candidate 和证据，返回 `customerOrigin=LEGACY_UNKNOWN`、`verificationStatus=UNVERIFIED`。新演示客户标记 `DEMO`，本地模拟搜索客户标记 `MOCK`。 |

接口错误沿用 A 的 `{code,message,requestId,fieldErrors?}`。搜索技术成功、业务无推荐、权限阻断、部分成功和超时分别保留；完整失败映射 503，整体超时且无结果映射 504。Mock 的 `provenance=MOCK` 明示于 API/UI，生产运行时禁止 Mock 客户转换。

## 数据及 C 模块交接

增量迁移只扩展 A 已有 `customers` 表，并创建 `market_runs`、`market_candidates`、`source_evidence`；A 的 `inquiry_quotas` 保留。Product/Run/Candidate/Customer 采用组合外键维护同工作区关联。旧客户新增 B 字段可空且默认 `LEGACY_UNKNOWN`、`UNVERIFIED`，不伪造事实。新搜索客户必须经过严格推荐和证据持久化检查；Mock 客户仅用于本地联调。保存来源只保留获准元数据、独立事实和 URL。`Customer` 提供稳定 UUID `id`、可空 `productId` 和 `workspaceId`；C 必须使用会话工作区重新查两者，客户产品配对及旧演示客户规则仍由 A/C 确定。B 不改 C 内部业务规则。

平台询盘支持从客户详情带入客户 ID 和可选的产品 ID，旧客户仍可手动选择产品。分析和保存均按会话工作区查找引用。已确认的询盘及报价预填由 C 的平台接口提供。

## 模型配置

A 的试用代码使用 `DASHSCOPE_API_KEY`、`DASHSCOPE_WORKSPACE_ID`、`DASHSCOPE_MODEL`（默认 `qwen-flash`）及北京地域 OpenAI 兼容接口；B 的 `configuredTeamModel()` 与此对齐，需要额外 `MARKET_LLM_ENABLED=true`。当前 Runtime 已接入可替换模型；没有配置时不调用，Mock LLM 已联调，真实 LLM 为 NOT RUN。C 的模型配置差异仍需团队确认。

Vercel Preview 的 Mock 市场联调默认关闭。只有在 A 确认 Preview 数据库独立后，由 A 将 `SEARCH_INTELLIGENCE_MODE=MOCK` 与 `MARKET_PREVIEW_MOCK_ENABLED=true` **仅配置到 Preview**，且 Vercel 系统变量 `VERCEL=1`、`VERCEL_ENV=preview` 可用，生产构建才允许 Mock 运行和保存明确标记为 `MOCK` 的客户。Production 环境、缺少任一条件及默认配置均拒绝 Mock；该开关不授权真实 Provider 或 LLM。

## 仍需团队确认与验收

1. 同域不同法人当前按官网主机+法人名称区分，已用合成数据完成 HTTP 保存；多域同法人及 PSL 归并规则仍需 A/B 明确。
2. 部署时如有 HTTPS 反向代理，应配置 `APP_PUBLIC_ORIGIN` 为公开 HTTPS Origin，并用真实代理链验证 Host/Origin；不配置时只允许请求 URL 同源或本机回环变体。不能把本机/单元测试当作生产代理验收。
3. MarketRun 版本/收藏状态与来源留存期限、C 的客户产品配对和演示客户兼容规则、D 报价交接仍待团队确认。
4. 真实 Provider 的账户级处理、展示、LLM 和持久化授权仍需逐项确认；本地 Mock 和赛事授权不自动提升为生产授权。真实搜索/LLM/官网均未在本轮调用。
