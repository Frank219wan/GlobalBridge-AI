# B Preview 验收缺陷修复报告

日期：2026-12-05。依据完整线上报告 `preview-live-audit-20261205/B_PREVIEW_LIVE_ACCEPTANCE_REPORT.md`。已从 GitHub fetch 最新 `origin/integration/all-branches`，确认 HEAD 为 `a0607fa25b0dad6b7ee90f3f26f93edba2a02899`；在独立检出中创建 `fix/b-preview-acceptance`。未修改 PR #8 Head、Production 数据、数据库迁移或 Vercel 变量。

## 缺陷与修复

1. **产品名称变体误判**：完整名称相等改为有限、可解释的类别关系；单纯 V2/验收后缀不造成冲突。Core 验证和排序统一；官网类别只能来自官网文字。缺证据仍为 MISSING/NEEDS_REVIEW，明确异类仍为 CONFLICT/LOW_RELEVANCE。官方主体、国家、角色、同主机证据和来源权利门槛未放宽。
2. **Dashboard 误导提示**：保存成功后改为“报告已保存 · 查看市场历史报告”，链接到已存在的 `/market/:id`。保留 A 的页面结构；已保存报告筛选和 count 方案交给 A，见 `B_DASHBOARD_HANDOFF.md`。

## 回归

Node.js 24.23.0；Core 98/98、B 22/22、C 32/32，合计 152/152 **PASS**。Typecheck、Prisma Validate、Next.js Build **PASS**。Prisma 使用仅用于生成/校验的本地占位连接字符串，未连接或迁移数据库。真实供应商、官网、DashScope 调用 **NOT RUN**，费用为 0。修复版 Preview 线上业务验收 **NOT RUN**，须待分支部署后复测。隔离构建的本地 HTTP 回归：`GET /login` 返回 200；未登录 `GET /api/market-runs?saved=true` 返回 401。未使用真实数据库登录，故认证后的 saved=true 响应仍 NOT RUN。

## 剩余问题

- A Dashboard 统计仍未实现；本分支只修提示与交接合同。
- `Product` 表尚无标准类别字段，复杂产品依赖名称/用途的保守推断；类别不明进入待核实。新增字段需与 A 协调单独迁移。
- LIVE 搜索缺经确认的 Production 授权、密钥/来源策略核对、预算上限和实际调用验收；不能把本轮 Mock/离线结果当真实客户发现。
- 原报告时区文案、Preview 文案和 Mock 证据单行标记属于后续独立界面工作，本轮未扩展 A 页面或重做已通过业务。

## 拟提交文件

`packages/search-intelligence/src/verify.ts`、`packages/search-intelligence/src/official-site.ts`、相关 Core 测试、`test/market-customer.test.mjs`、`app/market/save-report-button.tsx`，以及本报告、`B_PRODUCT_RELEVANCE_TEST_REPORT.md`、`B_DASHBOARD_HANDOFF.md`、`B_LIVE_SEARCH_CONFIGURATION_GUIDE.md`、`B_REAL_SEARCH_ACCEPTANCE_PLAN.md`。不含生成产物、依赖、密钥或迁移。
