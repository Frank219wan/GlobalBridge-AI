# B 市场与客户接口交接 — 2026-12-02

当前本地修复分支基于 `integration/all-branches@0f43a7d55fb73eec1b685516dcc540f25b30f82b`。A 已确认保留原 `customers` 表及 ID、采用单产品关联，并允许修改公共 Origin 检查。新增迁移 `202612020001_b_customer_extension` 在 A 的 `202612010001_inquiry_references` 之后执行；仅在一次性本地 PostgreSQL 验证，未连接共享或生产数据库。详情见根目录 `B_INTEGRATION_RECOVERY_REPORT.md`。

## API 及鉴权

所有路由使用 A 的 `workspace()`、`body()`、`field()`、`Failure` 和 `handle()`。未登录返回 401；跨工作区或未知产品、运行、候选、客户返回 404；输入错误 422。列表按工作区分页，详情再次按工作区查找。

| 路由 | 当前实现 |
| --- | --- |
| `POST /api/market-runs` | 读取当前工作区真实 Product，映射为 ProductContext，调用 B Core，先完成外部运算再用事务保存获准的运行、来源与候选；返回 runId、分源/权限/业务状态及证据。当前本地开发只启用 Mock；正式模式在策略批准前返回 503。 |
| `GET /api/market-runs`、`GET /api/market-runs/{id}` | 工作区历史与候选/来源详情；历史时间与 Mock provenance 明示。 |
| `POST /api/customers` | 只接受 runId、candidateId；服务端重读同工作区 Product、Candidate、证据，核对字段值、权限和严格规则核验；规范化官网主机+法人名称去重。同一客户和产品幂等返回既有 ID；同一客户、不同产品返回 409 `CUSTOMER_PRODUCT_CONFLICT`，并发冲突回查采用相同检查。 |
| `GET /api/customers`、`GET /api/customers/{id}` | 工作区客户列表与已保存事实/证据；旧客户可无 Product、Candidate 和证据，返回 `customerOrigin=LEGACY_UNKNOWN`、`verificationStatus=UNVERIFIED`。新演示客户标记 `DEMO`，本地模拟搜索客户标记 `MOCK`。 |

接口错误沿用 A 的 `{code,message,requestId,fieldErrors?}`。搜索技术成功、业务无推荐、权限阻断、部分成功和超时分别保留；完整失败映射 503，整体超时且无结果映射 504。Mock 的 `provenance=MOCK` 明示于 API/UI，生产运行时禁止 Mock 客户转换。

## 数据及 C 模块交接

增量迁移只扩展 A 已有 `customers` 表，并创建 `market_runs`、`market_candidates`、`source_evidence`；A 的 `inquiry_quotas` 保留。Product/Run/Candidate/Customer 采用组合外键维护同工作区关联。旧客户新增 B 字段可空且默认 `LEGACY_UNKNOWN`、`UNVERIFIED`，不伪造事实。新搜索客户必须经过严格推荐和证据持久化检查；Mock 客户仅用于本地联调。保存来源只保留获准元数据、独立事实和 URL。`Customer` 提供稳定 UUID `id`、可空 `productId` 和 `workspaceId`；C 必须使用会话工作区重新查两者，客户产品配对及旧演示客户规则仍由 A/C 确定。B 不改 C 内部业务规则。

C 的 `part-C@f41c605536d70a0ed105911c8c94f71408cdeb10` 仍有独立演示记录服务。当前平台 `POST /api/inquiry-analyses` 已恢复 A 的 `customerId`、`productId`、`inquiryText` 引用检查和 InquiryQuota；确认版本、英德回复及历史记录仍需 C/A 正式接入。C 的 `hasReferences` 当前只查两个 ID 分别属于工作区，未强制验证 B 的单产品关联；由 A/C 决定最终语义。

## 模型配置

A 的试用代码使用 `DASHSCOPE_API_KEY`、`DASHSCOPE_WORKSPACE_ID`、`DASHSCOPE_MODEL`（默认 `qwen-flash`）及北京地域 OpenAI 兼容接口；B 的 `configuredTeamModel()` 与此对齐，但需要额外 `MARKET_LLM_ENABLED=true` 且当前 API 不调用它。C 的独立模块建议 `INQUIRY_MODEL_ID`、`INQUIRY_MODEL_BASE_URL`，与 A 尚未统一。模型 ID、地域、计费和处理权限需团队确认；真实 LLM 为 NOT RUN。

## 仍需团队确认与验收

1. 同域不同法人当前按官网主机+法人名称区分，已用合成数据完成 HTTP 保存；多域同法人及 PSL 归并规则仍需 A/B 明确。
2. 部署时如有 HTTPS 反向代理，应配置 `APP_PUBLIC_ORIGIN` 为公开 HTTPS Origin，并用真实代理链验证 Host/Origin；不配置时只允许请求 URL 同源或本机回环变体。不能把本机/单元测试当作生产代理验收。
3. MarketRun 版本/收藏状态与来源留存期限、C 的客户产品配对和演示客户兼容规则、D 报价交接仍待团队确认。
4. 真实 Provider 的账户级处理、展示、LLM 和持久化授权仍需逐项确认；本地 Mock 和赛事授权不自动提升为生产授权。真实搜索/LLM/官网均未在本轮调用。
