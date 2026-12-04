# Vercel Preview 部署准备（2026-12-04）

PR #8 旧 Preview 构建 READY 只证明旧提交可构建。本轮代码在 Node 24、无本地 `.env`、进程环境提供 `DATABASE_URL` 时完成干净安装、Prisma Generate 与 Next Production Build。Build Command 仍为 `npm run build`，**不包含迁移或 Demo 初始化**。推送后必须核对新 Preview 的部署 SHA、构建状态和 Runtime Logs；不能沿用旧 READY 结论。

## A 执行前提

1. 确认 Preview `DATABASE_URL` 的项目、分支、库名与 Production 不同；保留 Secret 值，不在 PR、日志或命令输出中展示。已提供的 Preview 主机信息不写入公开仓库。
2. 使用只读 SQL 核对 Preview 表及 `_prisma_migrations`，按 [数据库交接](PREVIEW_DATABASE_HANDOFF_FOR_A.md) 选路径。若现有 B 扩展的 checksum 与仓库不一致，停止。
3. A 在独立 Preview 库执行迁移和 Demo 初始化。迁移不得加入 Vercel Build Command，不得连接 Production。
4. `APP_PUBLIC_ORIGIN` 应与实际 Preview HTTPS Origin 一致，并验证 Vercel 代理下 Host/Origin。不得关闭 Origin 或 Session 检查。
5. 默认 `SEARCH_INTELLIGENCE_MODE=DISABLED`、`MARKET_LLM_ENABLED=false`。仅当 Preview 数据库隔离已证实，A 才可在 Preview 环境显式启用 `SEARCH_INTELLIGENCE_MODE=MOCK` 和 `MARKET_PREVIEW_MOCK_ENABLED=true`；需确认 Vercel 系统变量可用。结果继续标记 `MOCK`，Production 不开启该开关。

## 发布后验收

核对登录与工作区、企业/产品、市场报告保存与历史、客户证据与详情、C 询盘入口/修订/英德回复/报价预填、重启后的数据回查、Runtime Logs。严格真实客户发现、真实 LLM、D 报价持久化、Windows/WebView2 和正式 Production 部署分别报告，不能由 Preview Mock 代替。
