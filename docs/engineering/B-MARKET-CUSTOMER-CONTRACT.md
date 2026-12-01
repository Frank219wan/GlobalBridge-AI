# B 市场与客户接口交接草案 — 2026-12-01

本地集成分支基于 A 的 `feat/platform-catalog-prisma@46a9c3fe3c7d64a69b3f362bfe1fb08847d9f6f9`，无冲突合入 B 的 `feature/search-intelligence@991ab6b86bfd2ffa8db4eca0fde2fdee31046bec`。没有修改 A、B、C 远程分支。Schema 和 Migration 仅为本地评审稿，需 A 确认后才可合入共享数据库合同；从未连接或迁移生产数据库。

## API 及鉴权

所有路由使用 A 的 `workspace()`、`body()`、`field()`、`Failure` 和 `handle()`。未登录返回 401；跨工作区或未知产品、运行、候选、客户返回 404；输入错误 422。列表按工作区分页，详情再次按工作区查找。

| 路由 | 当前实现 |
| --- | --- |
| `POST /api/market-runs` | 读取当前工作区真实 Product，映射为 ProductContext，调用 B Core，先完成外部运算再用事务保存获准的运行、来源与候选；返回 runId、分源/权限/业务状态及证据。当前本地开发只启用 Mock；正式模式在策略批准前返回 503。 |
| `GET /api/market-runs`、`GET /api/market-runs/{id}` | 工作区历史与候选/来源详情；历史时间与 Mock provenance 明示。 |
| `POST /api/customers` | 只接受 runId、candidateId；服务端重读同工作区 Product、Candidate、证据，核对字段值、权限和严格规则核验；规范化官网主机+法人名称去重，重复保存返回既有 customerId。 |
| `GET /api/customers`、`GET /api/customers/{id}` | 工作区客户列表与已保存事实/证据。 |

接口错误沿用 A 的 `{code,message,requestId,fieldErrors?}`。搜索技术成功、业务无推荐、权限阻断、部分成功和超时分别保留；完整失败映射 503，整体超时且无结果映射 504。Mock 的 `provenance=MOCK` 明示于 API/UI，生产运行时禁止 Mock 客户转换。

## 数据及 C 模块交接

增量表 `market_runs`、`market_candidates`、`source_evidence`、`customers` 含 `workspace_id`，Product/Run/Candidate 采用组合外键维护同工作区关联。保存来源只保留获准元数据、独立事实和 URL，不保存完整网页或供应商原始响应。`Customer` 提供稳定 UUID `id`，以及 `productId`、`workspaceId`；C 必须使用 A 的会话工作区重新查 `Customer` 和 `Product`，不信任请求自带 workspaceId。客户详情返回核验状态、官方事实和获准来源链接。B 不改 C 内部实现。

C 的 `part-C@f41c605536d70a0ed105911c8c94f71408cdeb10` 仍是独立询盘模块。其未来平台入口需要 `customerId`、`productId` 和工作区校验；与 A 当前 `POST /api/inquiry-analyses` 的 `text`、6000 字符合同存在输入字段、数量和付款字段差异。A/C 需冻结统一合同后再联调，B 不为 C 选择字段形状。

## 模型配置

A 的试用代码使用 `DASHSCOPE_API_KEY`、`DASHSCOPE_WORKSPACE_ID`、`DASHSCOPE_MODEL`（默认 `qwen-flash`）及北京地域 OpenAI 兼容接口；B 的 `configuredTeamModel()` 与此对齐，但需要额外 `MARKET_LLM_ENABLED=true` 且当前 API 不调用它。C 的独立模块建议 `INQUIRY_MODEL_ID`、`INQUIRY_MODEL_BASE_URL`，与 A 尚未统一。模型 ID、地域、计费和处理权限需团队确认；真实 LLM 为 NOT RUN。

## 待 A 确认的 Schema 冲突

1. `Product` 增加 `(id, workspaceId)` 唯一约束，供 B 组合外键引用；请 A 审核现有迁移历史及命名。
2. 团队设计文档写“客户按官网域唯一”，但 B Core 明确防止同域不同法人误合并。本稿按 `workspaceId + 规范化主机 + 法人名称` 去重；请 A/B 确认同域多法人处理和 PSL 规范化方案。
3. 共享的 MarketRun 保存、版本/收藏状态与来源留存期限尚未冻结；本稿先实现创建、列表和详情，未实现文档中的 PATCH 收藏接口。
4. 本地仅 Mock 持久化。真实 Provider 的账户级处理、展示、LLM 和持久化策略仍须逐项确认；不能直接把本地验收策略移入生产。
