# PR #8 B 增量变更清单

本轮基于 PR #8 Head `ff7cfe4`，仅调整 B Runtime、市场/客户 API 与页面、共享 Prisma 的新增 MarketRun 字段、配置和交接文档。保留 A/C/D/E 既有代码；C 客户详情询盘链接未被覆盖。PR Head 的最终 SHA 与推送状态以交付消息为准。

## 代码

- `lib/market-runtime.mjs`、`lib/market-customer.mjs`、`lib/market-repository.mjs`：三模式运行、正式授权闸门、Preview-only Mock 双重开关、搜索与历史解耦、市场智能结果保存、客户权限复核及域名去重。
- `app/api/market-runs/`、`app/api/customers/`、`app/market/`：报告 PATCH、版本冲突、保存状态、历史与证据展示。
- `packages/search-intelligence/src/index.ts`：复用 Core 域名规范化与真实 Adapter 的公共导出。
- `prisma/schema.prisma` 与新增 `prisma/migrations/202612030001_market_report_save/migration.sql`：只为 MarketRun 新字段增量迁移；旧迁移 SQL 不改。
- `prisma.config.ts`、`package.json`、`package-lock.json`：进程环境优先、可选本地 `.env`、Node 24.x 与 Demo 种子可选 env 文件。
- `test/market-customer.test.mjs`：Runtime、权限、Preview Mock、历史、报告与域名回归。

## 本地验证与边界

Node 24 干净安装、Prisma Validate/Generate、Typecheck、Next Build；Core 92、B 20、C 32，合计 **144/144 PASS**。三个隔离 PostgreSQL 迁移路径与 Schema diff、生产构建 HTTP Mock/Disabled、C 平台询盘脚本均通过。真实搜索/官网/LLM 请求 0，共享数据库写入 0。E Windows/WebView2 与依赖未实现报价页面的 Playwright 全流程 NOT RUN。Preview 数据库隔离和线上业务由 A 后续验收。
