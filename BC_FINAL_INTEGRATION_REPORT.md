# B/C 最终集成记录（2026-12-04）

## 范围与结论

本候选基于 PR #8 `integrate/bc-shared-customer@ff7cfe4f4362c16a97ceca14398a7cc924139296`，Base 为 `integration/all-branches@0f43a7d55fb73eec1b685516dcc540f25b30f82b`。PR #8 在本轮核对时为 OPEN、MERGEABLE。最终推送 SHA 以 PR #8 Head 与交付消息为准；仓库内不可把提交自身 SHA 固定写入同一次提交。

B 运行时、市场报告、市场智能结果与域名规范化增量已合入。A 的 Workspace、账号、企业、产品、Customer 与 InquiryQuota；C 的 Inquiry、客户详情询盘入口、确认版本、英德回复和报价预填；D/E 原有文件均保留。未修改旧迁移 SQL，新增 `202612030001_market_report_save`。Customer 仍只有一个模型和一张表。

## 本轮验证

Node 24：`npm ci`、Core Build、Prisma Validate/Generate、Typecheck、Next.js Production Build 均通过。自动化：Core 92、B 业务和 Origin 20、C 32，合计 **144 PASS、0 FAIL、0 SKIP**。E 的 Windows/WebView2 自检不适用于当前 macOS；Playwright 双端用例依赖尚未实现的报价页面及 HTTPS 部署，本轮 NOT RUN，不能算通过。

一次性 PostgreSQL 16：空库执行六项迁移；A 三项历史迁移预置旧客户与配额后升级；PR #8 五项迁移预置旧客户、配额、询盘和 MarketRun 后仅执行新增迁移。三条路径均通过，`migrate status` 显示最新，Prisma Schema diff 为零，合成 UUID 和记录保留。测试库已隔离于 Neon。

真实本机 Next.js HTTP、Mock 外部服务：登录、公司、产品、市场运行、报告 PATCH、重复保存、旧版本 409、客户保存和回查通过；C 平台脚本验证跨工作区隔离、询盘并发幂等、修订版本、英德模板回复及报价预填。生产构建在显式 Preview Mock 条件下只输出 `MOCK`；重启为 `DISABLED` 后历史报告与客户 GET 为 200，新搜索 503、Mock 再保存 403。真实搜索、官网及 LLM 调用均为 **0**。

## 未完成

共享 Preview/Production 数据库实际隔离、真实迁移 checksum、Demo 账号及线上 HTTP 尚待 A 执行和验收。C 对 Customer.productId 与 Inquiry.productId 的跨产品配对规则仍需 A/C 冻结；本轮保留 PR #8 规则。真实 Provider 授权、真实 LLM 与严格三家自动客户发现仍未通过；严格发现状态为 **PARTIAL（0/3）**。本次本地 PASS 不代表正式业务或生产部署 PASS。

操作细节见 [Preview 数据库交接](PREVIEW_DATABASE_HANDOFF_FOR_A.md)、[Vercel 环境合同](VERCEL_ENVIRONMENT_CONTRACT.md) 和 [变更清单](BC_FINAL_CHANGESET.md)。
