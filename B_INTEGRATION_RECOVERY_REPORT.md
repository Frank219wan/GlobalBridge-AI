# B 模块正式集成恢复：本地工程验收报告

日期：2026-12-02。仓库：`https://github.com/Frank219wan/GlobalBridge-AI`。独立工作目录：`/Users/wansiyu/Desktop/知乎黑客松/integration-market-customer-recovery`，分支 `fix/integration-market-customer`。重新 fetch 后的开发基线为 `integration/all-branches@0f43a7d55fb73eec1b685516dcc540f25b30f82b`（在旧审计提交 `39010c9` 之后新增 E 桌面打包提交）。B 参照分支 `feature/market-customer-integration@60ba1a76ee398f96e022e111fd0838b7d8e321b1`；A 参照 `feat/platform-catalog-prisma@8cfa8a4c7bd7bf16faedd7a2466f05d5e69cffa7`。本报告记录本地工程验收，提交和 PR 状态以 GitHub 记录为准；未合并或部署。

## 恢复内容及源码边界

从 B 分支恢复 `app/api/market-runs/{route.ts,[id]/route.ts}`、`app/api/customers/{route.ts,[id]/route.ts}`、`app/market/**`、`app/customers/**`、`lib/market-{api,customer,model-config,repository,runtime}.*`、7 项业务测试、B 接口合同及 Core 必需公共导出。根包恢复 B workspace、Typecheck/业务测试/构建脚本，并重新生成锁文件；保留根项目依赖及 E 的最新提交。目录页添加市场和客户入口，样式只追加 B 所需规则。

从 A 最新分支恢复 **原样** `202612010001_inquiry_references` 历史迁移，以及询盘引用检查路由、页面和演示 seed 行为；保留 `InquiryQuota`。根依赖加入 A 使用的 `ajv`。C 独立 `modules/inquiry`、D 当前分支内容、E 桌面壳与测试未改。旧 `lib/inquiry-analysis.ts` 保留在树中，但当前平台询盘路由使用 A/C 新引用合同。没有修改 C 内部分析或报价逻辑。

新代码只涉及共享 `lib/api.ts` 的 Origin 调用和纯函数 `lib/origin.mjs`、B Repository/Business/Runtime、统一 Schema/新迁移、客户页面对旧记录的显示，以及必要回归测试。真实 B Core Provider、权限与安全获取器未重写。

## Customer Schema 和迁移

`prisma/schema.prisma` 现在只有**一个** `Customer` 模型并映射 A 已有 `customers` 表。保留 A 的 `id`、`workspace_id`、`name`、Workspace 关系和 `InquiryQuota`；B 字段对旧行可空。新增 `customerOrigin` 默认 `LEGACY_UNKNOWN`、`verificationStatus` 默认 `UNVERIFIED`。新建演示客户明确标 `DEMO`，本地 Mock 搜索客户标 `MOCK`，将来获准的真实搜索客户才可标 `SEARCH`。旧行不按名称或 ID 猜测为演示客户或已核验客户。客户详情在没有候选/证据时返回空证据，不解引用空 Candidate；页面分别标识旧、演示、Mock 和真实搜索核验来源。

新迁移 `prisma/migrations/202612020001_b_customer_extension/migration.sql` 在 A 历史迁移后 `ALTER TABLE customers`，**没有第二个 `CREATE TABLE customers`**；创建 `market_runs`、`market_candidates`、`source_evidence`，加工作区组合外键、唯一索引和单产品可空外键。SQL 约束拒绝缺少 Product、Candidate、法人、官网或国家的 `SEARCH/VERIFIED` 行。B 保存时仍服务端重读候选、严格推荐、证据字段与持久化权限，数据库约束只是最后一层防护。未重写任何已应用迁移。

一次性 `postgres:16-alpine` 仅监听本机 `127.0.0.1:55441`，tmpfs 数据，合成凭证：

| 路径 | 实测结果 |
|---|---|
| 空库 `gb_recovery_empty` | 四迁移依序通过：基线、A 平台、A 询盘、B 扩展；`prisma migrate diff --from-config-datasource --to-schema` 无差异。 |
| A 历史库 `gb_recovery_upgrade` | 先用 A 原始三迁移，插入合成 Customer 与 InquiryQuota，再运行 B 扩展；仅应用新增 B 迁移，Schema diff 无差异。 |
| 旧数据 | Customer ID `aaaaaaaa-…`、名称、workspace 均保留；`customerOrigin=LEGACY_UNKNOWN`、`verificationStatus=UNVERIFIED`，Product/Candidate 为 NULL；Quota 的 `calls=3` 保留。B Repository 读该行得到空证据。 |
| 关系与真实性 | 五张业务表存在；跨工作区 MarketRun→Product 插入被组合外键拒绝（Prisma `P2003`）；缺事实的 `SEARCH/VERIFIED` 客户行被 SQL CHECK 拒绝。 |

**迁移边界**：本地通过不等于任何共享/Neon 环境已批准执行。A 需先核查目标环境的 `_prisma_migrations` 和是否曾单独执行旧 B 迁移；如果曾执行，需单独制定修复路径，不能直接覆盖迁移历史。

## 单产品关联与并发

去重键仍为 `(workspaceId, 规范化官网主机 + 法人名称)`。Repository 的正常查询、`P2002` 并发回查和一次有界的 `P2034` 重试，都调用同一个产品关联检查：同企业同产品返回原 Customer ID、`alreadySaved=true`；同企业不同产品返回 HTTP `409 CUSTOMER_PRODUCT_CONFLICT`，不覆盖旧 Product。现阶段不引入 CustomerProduct。

真实 Next.js + Session + 本地 PostgreSQL HTTP 验证：顺序重复保存返回 201、同一 ID；两个不同产品同时保存同一合成法人时分别为 **201/409**，最终只有一条 Customer，原 Product 关联不变。两个工作区可分别有同一企业。通过仅在非生产 Mock 模式启用的 `SAME_DOMAIN_LEGAL_ENTITIES` 合成夹具，两个同域、不同法人都经过市场运行及客户保存，得到两个不同 ID。不能由仅同域推断同一法人；真实企业识别未因此通过。C 的 `hasReferences` 是否强制客户产品配对仍待 A/C 决定，本轮不改 C 规则。

## API、HTTP、浏览器与安全验收

`next build` 已列出 `/api/market-runs`、`/api/market-runs/[id]`、`/api/customers`、`/api/customers/[id]` 及 `/market`、`/market/[id]`、`/customers`、`/customers/[id]`。这些路径不再是 404。两合成工作区、真实登录 Cookie、Next Route Handler、Prisma 和 PostgreSQL 下已验：企业资料、两个 Product、Mock 市场分析、来源和候选、客户保存/详情、历史列表/详情、浏览器刷新，以及**应用进程重启后的 HTTP 回查**。headless Chrome 走通登录→市场运行→证据→保存客户→详情→历史；页面显示“模拟数据”、`MOCK` 与 `NOT_RUN`。

| 异常场景 | 实测 |
|---|---|
| 未登录市场 API | 401 |
| 跨 Workspace 的 Product 运行、MarketRun/Customer 读取与保存 | 404；另一工作区列表不含该记录 |
| 旧演示 Customer 读取 | 200，`DEMO`/`UNVERIFIED`、无搜索证据；A/C 平台引用门接受同工作区演示客户与产品，模型未配置返回 `503 MODEL_NOT_CONFIGURED`，无模型调用 |
| 不可保存证据 | 修改本地测试行的权限后保存返回 403 `EVIDENCE_NOT_PERSISTABLE`；已恢复测试行 |
| SourceEvidence 写入故障 | 一次性触发器令运行返回 500，MarketRun 行数不变；触发器已移除 |
| Zhihu Mock 故障、海外 Mock 有效 | 201、`partial`，保留 7 个合成候选 |
| 两个 Mock Provider 全失败 | 503 `SEARCH_UNAVAILABLE` |
| 两个 Mock Provider 超时 | 504 `SEARCH_TIMEOUT` |
| 外部 Origin | 实际 HTTP 403；合法本机 Origin 为 200 |

共享 Origin 逻辑在 `lib/origin.mjs` 中进行纯函数回归：`localhost`、`127.0.0.1`、端口匹配、外部 Origin、恶意/非法 Host、跨站 Fetch Metadata、配置的 HTTPS 公开 Origin 与反向代理 Host。生产若经反向代理部署，需配置 `APP_PUBLIC_ORIGIN` 并让 A 在真实代理拓扑测试；缺少可信代理配置时拒绝非本机的 Host/Request URL 分歧。**Node fetch 伪造 Host 的本地 HTTP 测试由 Next 开发服务器规范化后到达应用，返回 200，不能据此宣称已验证恶意 Host 在生产代理上的拒绝；纯函数测试为 3/3 PASS，生产代理验收仍 NOT RUN。** 未撤销同源检查。

## 回归命令与准确状态

使用 Node `v24.23.0`：根 `npm ci`，E 测试目录 `npm ci`，C 目录 `npm ci`；`prisma validate`、`prisma generate`、`npm run typecheck`、`npm run build` 均 **PASS**。B Core `npm test` **92/92 PASS**；B 业务原有 7 项保留，新增旧客户/生产 Mock 2 项及 Origin 3 项，`npm run test:integration` **12/12 PASS**；C 独立 `npm test` **32/32 PASS**。自动化单测总计 **136/136 PASS**，不含浏览器和手工 HTTP 场景。`git diff --check` PASS。A 无单独根测试脚本；E Windows/WebView2 不适用于本机，D 平台报价链路不在本轮范围，分别 **NOT RUN**。没有把 B/C 独立测试称为全团队 E2E。

本轮真实搜索、企业官网、付费内容提取和 LLM 调用均为 **0**；全部市场候选为合成 Mock。`market-runtime.mjs` 在 production 即使设置 `SEARCH_INTELLIGENCE_MODE=mock` 也返回 503，单测已验证；本地授权不会自动提升为生产授权。真实搜索客户发现仍 **PARTIAL (0/3)**，真实 LLM **NOT RUN**。

## 对 A/C/D/E 的影响、遗留与 PR 准备

- **A（需审查）**：单一 Customer 模型和新增迁移、旧数据默认状态、`scripts/seed-demo.mjs`、根锁文件与 workspace、共享 `sameOrigin`。需确认部署公开 Origin 与代理链；本次本机 HTTP 不能代替生产代理安全验收。A 历史迁移保持原样。
- **C（需确认）**：现平台恢复客户与产品各自工作区校验和 InquiryQuota；C 尚未决定两者必须有 B 单产品有效关联的规则，也未把独立 SQLite 的确认版本/英德回复持久化接入平台。演示客户当前能进入引用检查，但无 LLM 配置会返回 503；该路径在模型失败前已预留额度，是否退还由 A/C 处理。B 不擅改 C 业务判断。
- **D**：当前报价平台功能仍缺失，B 只提供稳定 `customerId`、可空 `productId`、工作区与获准来源供后续对接。
- **E**：保留最新桌面打包提交及测试代码；本轮验证 B 浏览器流程，不宣称 Windows WebView2 验收。
- **B（后续）**：与 A 审核新迁移及数据留存期限；补正式 Provider/权限配置方案后另行申请有限真实验收；不把 `MOCK` Customer 作为真实客户输出。单产品冲突 UI 目前显示 API 返回的明确错误，长期多产品需求另行设计。

**具备创建面向 `integration/all-branches` 的 Draft PR 供 A/C 审查的本地工程条件；尚不具备合并、部署或比赛完整 MVP 宣称条件。** 合并前应由 A 审核统一 Schema/迁移和公共 Origin，由 C 确认客户产品配对与演示客户语义；真实生产数据授权、真实搜索与 LLM、C/D 平台端到端和 Windows E 验收仍是独立门槛。
