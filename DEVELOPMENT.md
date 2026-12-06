# 运行 A 模块
使用 Node.js 24，在仓库根目录运行 npm install。将 Neon 连接串保存在本机 .env 的 DATABASE_URL 中。运行前用 npx prisma migrate status 核对目标数据库；已登记基线的库用 npx prisma migrate deploy 应用待执行迁移。已有同名示例表的库需先核对并登记基线。

在 .env 中添加 DEMO_USERNAME 和 DEMO_PASSWORD（至少 12 个字符），执行 npm run seed:demo 初始化一个演示账号和专属工作区。重复运行会保留原口令和资料。生产部署使用 HTTPS。

运行 npm run dev，打开 http://localhost:3000/login。输入演示账号，保存企业资料，再添加一个带型号、单位和单价的产品。刷新或退出后重新登录，产品仍应出现在列表中。使用另一个账号的独立工作区时，资料应独立。生产构建使用 npm run build，启动使用 npm start。

## C 模块询盘分析

在服务端配置 `DASHSCOPE_API_KEY`、`INQUIRY_MODEL_ID` 和
`INQUIRY_MODEL_BASE_URL`。Base URL 使用业务空间对应的 HTTPS 地址，路径止于
`/compatible-mode/v1`。更新原 A 分支的部署时需补齐后两个变量。

应用 `202612010001_inquiry_references` 迁移后，可在本地 .env 设置
`DEMO_INQUIRY_CUSTOMER=1` 并重新运行 `npm run seed:demo`，为该演示账号的
工作区添加一条演示客户。先保存一件产品，再从资料页进入询盘分析并选择两项关联。

`POST /api/inquiry-analyses` 接受 `customerId`、`productId`、
`inquiryText`。服务端验证登录、同工作区关联和每日 UTC 20 次调用额度。
分析按 C 的 JSON Schema 验证，正文和结果不写入数据库。客户表为联调提供最小持久化引用，
也可使用下述 B 模块保存客户。

## C 模块确认、回复和报价联调

应用 `202612010002_confirmed_inquiries` 迁移后，登录并打开 `/inquiries/new`。选择客户和产品，粘贴脱敏询盘，分析后逐项核实。若模型不可用，可切换手工核实。确认后进入详情，刷新可回查，支持编辑、生成英德草稿及读取报价预填。原文和字段证据仅在确认前的页面中显示。

在独立的一次性 PostgreSQL 数据库应用所有迁移，启动使用该数据库的本地服务。在仓库根目录设置指向该库的 `DATABASE_URL` 与指向该服务的 `INQUIRY_QA_ORIGIN`（两者的主机使用 `127.0.0.1`），关闭真实模型配置，运行 `node modules/inquiry/qa/platform-smoke.mjs`。脚本会创建两个测试工作区并验证保存、隔离、旧版本、目录计价和双语回复。完整的离线和合同回归入口见 [C 模块说明](modules/inquiry/README.md)。

## B 市场与客户本地集成草案

`feature/market-customer-integration` 从 A 平台分支本地合入 B Core。仓库根目录使用 npm workspace 安装 `packages/search-intelligence`；运行 `npm run typecheck`、`npm run test:integration`、`npm test -w @globalbridge/search-intelligence`。`npm run build` 会先构建 B 包，再生成 Prisma Client 并构建 Next.js。B 的增量 Migration 尚待 A 审核，不要对生产库执行。开发环境默认显示清楚标记的 Mock 市场结果；生产环境默认关闭 B 搜索及客户转换。参见 [集成报告](B_INTEGRATION_REPORT.md)与 [接口草案](docs/engineering/B-MARKET-CUSTOMER-CONTRACT.md)。

B/C 共用同一张客户表。已执行 A/C 迁移的环境按顺序追加 `202612020001_market_customer_extension`，保留现有客户 ID 和询盘。曾单独运行 B 草案迁移的实验库沿用原分支，使用全新实验库验证此集成版。B 保存的客户携带来源产品，在客户详情点击「新建询盘」预选客户和产品。客户可采购工作区内其他有效产品，询盘页允许更换，原发现记录仍保留其来源产品。旧演示客户仍可手选产品。

在同一个本地开发服务打开 `SEARCH_INTELLIGENCE_MODE=mock`，给检查脚本设置 `INQUIRY_QA_MARKET_MOCK=1`，即可额外验证 B 已核验客户进入 C 的完整路径。结果见 [B/C 联合复测记录](B_DATABASE_E2E_REPORT.md)。

## 平台问答助手

登录后从页头「问问助手」进入 `/assistant`。可用中文、英语或德语提问，或者选取本工作区的产品或已确认询盘再追问。问答接口为 `POST /api/assistant`，与 C 询盘共享工作区每日 20 次模型调用额度。部署时在服务端配置 `DASHSCOPE_API_KEY`、`INQUIRY_MODEL_ID` 和 `INQUIRY_MODEL_BASE_URL`（HTTPS，路径止于 `/compatible-mode/v1`），然后重启或重新部署。未配置时页面会提示联系管理员。

助手每次发送当前问题、最近三轮对话以及用户选取的业务资料，回答仅显示在当前页面。用户可以检查草稿后自行处理，助手没有发送邮件或修改业务记录的权限。

## 仪表盘与报价

登录后默认进入 `/dashboard`（业务概览与最近客户/询盘/报价，接口 `GET /api/dashboard`）。页头「报价」进入 `/quotes`（需登录）：单行报价、整数分定点金额、草稿/确认、幂等提交、版本冲突、复制快照与历史回查；当前为演示样本（1,000 × 2.35 EUR = 2,350.00），也可从询盘详情「发起报价 →」进入。产品在 `/catalog` 支持编辑与归档（`PATCH/DELETE /api/products/{id}`）。

## 环境变量与演示数据

完整变量见 `.env.example`，关键项：

- 数据库：`DATABASE_URL`（`docker compose` 下由 `POSTGRES_*` 在 entrypoint 组装）。
- 会话与同源：生产经反向代理时建议设 `APP_PUBLIC_ORIGIN` 并让 nginx 透传 `Host`，否则写操作可能因同源校验被拒。
- 询盘分析 / 问答助手模型：`DASHSCOPE_API_KEY`、`INQUIRY_MODEL_ID`、`INQUIRY_MODEL_BASE_URL`（不填回退规则引擎/模板）。
- 市场真实搜索（可选）：`SEARCH_INTELLIGENCE_MODE=live` 及 `ZHIHU_ACCESS_SECRET` / `EXA_API_KEY` / `TAVILY_API_KEY` / `MARKET_SOURCE_POLICIES_JSON`。
- 演示数据：`DEMO_SEED_DATA=1` 时 `npm run seed:demo` 额外种入企业、产品（2.35 EUR）、客户与询盘，便于端到端演示。
