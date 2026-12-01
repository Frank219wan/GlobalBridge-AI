# B 模块本地数据库与端到端验收

日期：2026-12-01。分支：`feature/market-customer-integration`；起始提交：`a10734902c18bf7b6cef52157d71b2ce4f84be61`。本报告仅涵盖本地隔离 PostgreSQL、真实 Next.js HTTP 和浏览器流程；所有搜索与 LLM 数据均为 Mock。

## 环境与边界

- Docker 29.7.2 daemon 可用。官方 `postgres:16-alpine` 镜像经官方 registry 拉取并导入；Docker daemon 原有代理不可用，未修改代理配置。
- 一次性 PostgreSQL 容器 `gb-b-e2e-20261201`，数据库 `gb_b_e2e_20261201`，仅映射 `127.0.0.1:55439`，数据目录使用 tmpfs。测试凭证仅存于权限为 0600 的 `/tmp` 文件；实际连接已核验为该本机数据库。
- 未连接 Neon、共享或生产数据库；未发出搜索、官网、付费内容提取或真实 LLM 请求；未推送、合并或部署。
- Next.js 在 `127.0.0.1:3135` 本地运行。测试账户和企业均为合成数据，页面显示 `MOCK` 与 `NOT_RUN`。
- 验收后已停止并移除容器和 tmpfs 数据库，删除临时测试凭证与脚本；本地服务已停止。

## Migration 与数据合同

`prisma migrate deploy` 成功应用 `0_baseline`、`202611260001_platform_catalog` 和 `202612010001_market_customer_integration`。Prisma Client 生成成功；`prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` 报告无差异；`prisma migrate status` 报告 3 个迁移均已应用。两个独立 Workspace 使用 A 的 `scripts/seed-demo.mjs` 初始化。

增量模型 `MarketRun`、`CustomerCandidate`、`SourceEvidence`、`Customer` 的关系和复合工作区外键由真实数据库接受。HTTP 验证跨工作区产品运行、报告详情、客户详情和保存均不可访问。`Customer` 的 `(workspaceId, canonicalKey)` 唯一约束阻止相同法人重复行。隔离数据库中的合成约束测试确认：相同域名、不同法人名称可分别存储；相同 canonical key 被拒绝。后一测试仅验证数据库约束，没有把手工合成的第二法人当作已通过业务核验的客户。

本地迁移成功不表示 A 已批准共享 Schema；未执行远程迁移。

## 真实 HTTP 与浏览器结果

使用真实 Session Cookie、Next.js Route Handler、Prisma 和 PostgreSQL 完成：两账户登录、企业及 Product 创建、`POST /api/market-runs`、报告及来源读取、合格 Mock 候选保存、客户详情和列表、市场历史。一次正常运行保存 7 个候选和 10 条市场来源；客户详情提供稳定的 `customerId`、`productId` 和 `workspaceId`，供 C 模块在自身工作区校验后回查。应用进程重启后，原 MarketRun、Customer、Product ID 和历史仍可通过 HTTP 读取。

浏览器手动走通登录 → 企业资料 → 产品 → 德国市场分析 → 候选和来源证据展开 → 保存推荐客户 → 客户详情 → 页面刷新 → 客户列表 → 市场历史 → 报告详情。页面明确标记 Mock 来源，未将其呈现为真实发现。登录、目标国家、加载后的报告、候选等级、来源链接和持久化刷新均有实际页面观察。

## 异常及安全检查

| 场景 | 结果 |
| --- | --- |
| 未登录访问市场 API | HTTP 401 |
| 跨 Workspace 读取报告/客户、运行其他工作区 Product、保存其候选 | HTTP 404；历史列表无其他工作区记录 |
| 不存在或已归档 Product | HTTP 404 |
| NEEDS_REVIEW 候选保存 | HTTP 422 |
| 撤销一条存储证据的持久化权限后保存 | HTTP 403 `EVIDENCE_NOT_PERSISTABLE`；恢复测试数据后结束 |
| 顺序重复保存 | HTTP 201，返回同一个 Customer ID 和 `alreadySaved=true` |
| 同一新候选并发保存 | 修复后两个 HTTP 201，返回同一个 Customer ID |
| 单 Provider 失败 | HTTP 201，搜索状态 `partial`，另一 Provider 的 7 个候选和 10 条来源保留 |
| 全部 Provider 失败 | HTTP 503 `SEARCH_UNAVAILABLE` |
| 全部 Provider 超时 | HTTP 504 `SEARCH_TIMEOUT` |
| `SourceEvidence` 写入故障 | HTTP 500；MarketRun 行数前后相同，事务回滚；临时测试触发器已删除 |
| 同域不同法人 | 数据库约束通过；第二法人未经过服务端核验保存路径，HTTP 端到端仍待专门合法样本 |

Provider 错误/超时仅通过本地 Mock 行为触发。测试不涉及网络供应商。

## 测试发现与修复

1. **并发保存竞争。** `lib/market-repository.mjs` 原先先查再建，并发请求会在唯一约束处让一个请求返回 HTTP 500。现对 `P2002` 回查同工作区 canonical key 并返回已有客户；真实 PostgreSQL 并发 HTTP 复测为两个 201、同一 ID。
2. **本机 Host 与 Next Request URL 不一致。** `lib/api.ts` 原先只拿 `new URL(r.url).origin` 与浏览器 Origin 比较；通过 `127.0.0.1` 打开的本地页面登录被误拒 403，而 `localhost` 可登录。现用实际 Host 构造请求来源比较，仍拒绝外部 Origin。真实 HTTP 复测：同源请求进入请求校验并返回 422（空 JSON），外部 Origin 返回 403。该改动涉及 A 的共享 API 工具，提交 Draft PR 时需要 A 审核。
3. **故障场景可运行性。** `lib/market-runtime.mjs` 增加仅在现有非生产 Mock 模式可用的 `error`/`timeout` 环境行为选择，以便实际 Next.js HTTP 检验部分失败、全部失败与超时。生产环境继续拒绝 Mock 搜索。

## 回归与当前状态

- `npm run typecheck`：通过。
- `npm test -w @globalbridge/search-intelligence`：92/92 通过。
- `npm run test:integration`：7/7 通过。合计原有 99 项，0 失败。
- `npm run build`：通过，Next.js API 和页面路由正常构建。
- 本地 HTTP 主流程、浏览器流程、跨工作区、权限撤销、并发保存、Provider 故障、超时和事务回滚：通过，范围如上。

当前为 **本地 Mock 数据库业务集成通过**。真实搜索、真实官网、真实 LLM、共享数据库迁移、生产授权、C 模块实际联调与部署均为 **NOT RUN**。独立搜索模块的严格真实客户发现仍为 **PARTIAL**。可准备 Draft PR 供 A/C 审核，但不得描述为生产业务验收通过；共享 Schema 和 A 的 `lib/api.ts` 改动需 A 确认。

## 2026-12-01 交付前远程分支复核

上述本地数据库和 HTTP 验收针对 B 分支所基于的 A 提交 `46a9c3f`。交付前 fetch 发现 A 分支已前进至 `8cfa8a4`，新增 `202612010001_inquiry_references` 迁移和 C 询盘合同。该迁移创建最小 `customers` 表；B 的 `202612010001_market_customer_integration` 也创建 `customers`，且 B 的 Prisma `Customer` 字段及关系更完整。**两项迁移尚不能依次在同一数据库上运行**，本报告的本地迁移通过结果不能外推到最新 A 基线。B 分支未合入或覆盖 A/C 新代码，需 A/C 确定共享 Customer 模型及迁移顺序后再做合并前重测。

最新 A 的 C 询盘接口分别验证 customerId 与 productId 属于同一工作区，尚未验证客户与产品之间的关联关系；B 的客户记录含 productId。C 需确认是否要校验该配对。此项属于交接合同待审，不计入本地 B Mock 闭环通过范围。

## 2026-12-02 B/C 联合分支复测

基线为 A 的 8cfa8a4、B 的 60ba1a7 和 C 的 d8fb2cb。保留 A 原有 customers 表和 C 的确认询盘，新增 202612020001_market_customer_extension。已存在的旧客户可继续使用原 ID，不需要补造来源证据。B 保存已核验候选时继续要求产品、证据和身份字段。来源产品用于预选，询盘用户可以选择同一工作区的另一款有效产品。

在已有 C 记录的独立 PostgreSQL 库上应用迁移后，Prisma 比对无差异，旧客户、旧询盘及版本可回查。Edge 实测登录、运行德国市场 Mock 搜索并保存推荐客户、从客户详情进入已预选两项资料的询盘、手工核实、保存刷新、英德模板和报价读取。双工作区 HTTP 验证包含旧客户空证据、幂等与并发版本和报价单位检查。生产构建、类型检查以及 B 的 92 项核心与 7 项业务测试通过。

复现联合回归时启动本地开发服务，设置 SEARCH_INTELLIGENCE_MODE=mock 与 INQUIRY_QA_MARKET_MOCK=1，按 DEVELOPMENT.md 运行平台检查脚本。测试使用合成资料，真实搜索与百炼、共享库迁移和正式桌面端验收仍待团队执行。
