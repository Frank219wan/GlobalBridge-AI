# B 模块业务集成开发报告 — 2026-12-01

## 基础与范围

- 本地分支：`feature/market-customer-integration`，基础 A 提交 `46a9c3fe3c7d64a69b3f362bfe1fb08847d9f6f9`；B 提交 `991ab6b86bfd2ffa8db4eca0fde2fdee31046bec` 已本地无冲突合入。
- C 只读核查：`part-C@f41c605536d70a0ed105911c8c94f71408cdeb10`。未修改 C、A 或 main 远程分支，未推送、部署、连接生产数据库或执行生产迁移。
- 复用 A 的 Next.js App Router、Prisma、Workspace/Product、登录 Session、`workspace()`、`handle()`、`Failure` 和页面样式。未新建认证、账号或另一个数据库。

## 已实现

- `prisma/schema.prisma` 增量加入 MarketRun、CustomerCandidate、SourceEvidence、Customer；`prisma/migrations/202612010001_market_customer_integration/migration.sql` 由 A 原 Schema 到本稿 Schema 离线生成，未执行。组合外键在数据库层约束工作区；`SourceEvidence` 只保存有持久化权限的 URL、标题/事实、时间、获取方式和使用策略，不保存原始响应或全文。
- `lib/market-customer.mjs` 将同工作区 Product 映射到 Core，区分来源权限、技术状态、业务状态和推荐等级。客户保存时重新读取候选和每项证据，复核证据值、许可及严格核验，重复法人+主机返回原客户。
- `lib/market-repository.mjs` 实现工作区隔离查询及事务写入；`lib/market-runtime.mjs` 仅在非生产环境启用明确标记的 Mock，正式数据策略未批准时 fail closed。
- 新增五个指定 API 路由，并补充 `GET /api/customers` 供列表页使用。新增 `/market`、`/market/[id]`、`/customers`、`/customers/[id]`，复用 A 布局，展示产品选择、国家、运行进度/错误、市场来源、候选等级、证据、保存和历史回查。真实市场叙事分析未运行，页面明确显示 `NOT_RUN`。
- `configuredTeamModel()` 对齐 A 的 DashScope 试用环境变量，但默认禁用，API 没有真实模型调用。C 的模型变量提案与 A 不同，待团队统一。

## 验证与边界

- 本地锁文件工作区依赖已更新。干净重装执行 `npm ci --offline --cache /tmp/globalbridge-integration-npm-cache`，随后执行 `npm run typecheck`、`npm run test:integration`、`npm test -w @globalbridge/search-intelligence`、`npm run build`、`prisma validate` 和离线 `prisma migrate diff`。Prisma 生成器写入其本机缓存时受沙箱限制，构建经本机权限放行后通过。构建与 Schema 校验用占位 `DATABASE_URL`，没有数据库连接。
- B Core **92/92** 测试通过；新业务 Mock **7/7** 测试通过；Next.js 构建通过并识别新增动态路由。覆盖模拟产品到客户详情、同工作区保存、跨工作区拒绝、重复保存、待核实/权限阻断、部分故障/超时、证据篡改及模型默认禁用。
- 本轮真实搜索、内容提取、LLM、企业官网请求均为 **0**。临时本机 Next.js 服务验证：未登录的 `GET /api/market-runs` 与 `GET /api/customers` 均返回 401，`GET /market` 返回 307 指向 `/login`，随后已停止服务。本机 Docker 客户端可用但 daemon 未运行，且无其他隔离 PostgreSQL，因此带登录的 Prisma 事务、页面点击到 API 的完整 HTTP 端到端验收 **NOT RUN**；Mock 服务层闭环是 **MOCK PASS**，不能替代部署验证。
- 本机 Node 为 22.23.2，A 合同要求 Node 24+；构建虽通过，Node 24 正式环境回归仍待执行。首次联网依赖安装曾报告 3 项高危依赖告警；离线重装不构成实时安全复核，本轮未擅自升级 A 的依赖。

## 团队确认与后续真实验收

请 A 审核共享 Schema/增量 Migration、同域不同法人去重键、来源留存期限、同步运行与保存事务边界；请 A/C 冻结询盘分析的客户/产品引用及字段合同；请模型负责人确认 DashScope 模型/地域/计费和授权。之后先在隔离测试数据库应用迁移，以两个工作区执行登录到页面/HTTP 回查，复测跨工作区和重复保存；再单独批准有限的三路真实搜索、官网与模型预算。严格自动客户发现仍 **PARTIAL (0/3)**，生产授权、真实 LLM、团队数据库集成和部署仍未验收。
