# Vercel 环境变量合同

所有密钥仅存服务器端 Sensitive/Secret 变量；不得使用 `NEXT_PUBLIC_` 前缀。Preview 与 Production 的 `DATABASE_URL` 必须指向已核对的不同数据库。源码不内置任何真实密钥或连接串。

| 名称 | 用途与范围 | 默认/要求 |
| --- | --- | --- |
| `DATABASE_URL` | 构建时 Prisma Generate、运行时 PostgreSQL、A 的迁移与种子命令 | 必需；Preview/Production 分开；迁移使用直连。 |
| `APP_PUBLIC_ORIGIN` | HTTPS 反向代理同源检查 | Preview 设为当前 Preview Origin，Production 单独配置；需真实代理验收。 |
| `SEARCH_INTELLIGENCE_MODE` | B 搜索 | `DISABLED` 安全默认；`MOCK` 仅本地或明确开启的 Vercel Preview；`LIVE` 须正式授权。 |
| `MARKET_PREVIEW_MOCK_ENABLED` | Preview Mock 双重开关 | 默认未设置；只在数据库隔离确认后设 Preview `true`，Production 不设置。还须 Vercel 系统变量 `VERCEL=1`、`VERCEL_ENV=preview`。 |
| `MARKET_SOURCE_POLICIES_JSON` | LIVE 来源逐供应商授权与留存策略 | LIVE 专用；缺失则拒绝；不得用本地验收策略替代。 |
| `ZHIHU_ACCESS_SECRET`, `EXA_API_KEY`, `TAVILY_API_KEY` | 三家真实 Provider | LIVE 专用，Secret；Mock/Disabled 不需要。 |
| `MARKET_LLM_ENABLED` | B 市场模型开关 | 默认关闭；只有实际授权和预算确认后设 `true`。 |
| `DASHSCOPE_API_KEY`, `DASHSCOPE_WORKSPACE_ID`, `DASHSCOPE_MODEL` | 团队北京地域模型适配器 | LLM 专用，前两项必需，模型缺省 `qwen-flash`；真实调用未验收。 |
| `DEMO_USERNAME`, `DEMO_PASSWORD` | `npm run seed:demo` | A 的 Preview 初始化专用；密码 12–256 字符；不要输出或提交。 |
| `DEMO_INQUIRY_CUSTOMER` | 可选旧版演示询盘客户 | 默认不设置；仅明确需要时设 `1`。 |

Vercel 官方说明 `VERCEL_ENV` 由系统提供，取值包含 `preview` 和 `production`；项目须启用系统环境变量自动暴露。[官方文档](https://vercel.com/docs/environment-variables/system-environment-variables)。若系统变量不可用，Preview Mock 保持关闭。`VERCEL_ENV` 与显式开关只决定 Mock 隔离，不构成真实数据使用授权。
