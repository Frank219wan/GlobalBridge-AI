# 运行 A 模块
使用 Node.js 24，在仓库根目录运行 npm install。将 Neon 连接串保存在本机 .env 的 DATABASE_URL 中。运行前用 npx prisma migrate status 核对目标数据库；已登记基线的库用 npx prisma migrate deploy 应用待执行迁移。已有同名示例表的库需先核对并登记基线。

在 .env 中添加 DEMO_USERNAME 和 DEMO_PASSWORD（至少 12 个字符），执行 npm run seed:demo 初始化一个演示账号和专属工作区。重复运行会保留原口令和资料。生产部署使用 HTTPS。

运行 npm run dev，打开 http://localhost:3000/login。输入演示账号，保存企业资料，再添加一个带型号、单位和单价的产品。刷新或退出后重新登录，产品仍应出现在列表中。使用另一个账号的独立工作区时，资料应独立。生产构建使用 npm run build，启动使用 npm start。

## 通义千问询盘分析

在本机 .env 或部署平台的服务端环境变量里配置：

- `DASHSCOPE_API_KEY`：阿里云百炼 API Key。
- `DASHSCOPE_WORKSPACE_ID`：该 Key 对应的华北 2（北京）业务空间 ID。
- `DASHSCOPE_MODEL`：可选，默认 `qwen-flash`。

重新启动或部署后，从资料页进入「外贸询盘分析」，粘贴脱敏后的正文即可提取六项采购信息、风险和追问。接口接受登录后的 `POST /api/inquiry-analyses`，请求体为 `{"text":"询盘正文"}`，最多 6000 字符。当前为独立试用入口，正文和结果仅用于当前请求和页面，不写入项目数据库。

## B 市场与客户本地集成草案

`feature/market-customer-integration` 从 A 平台分支本地合入 B Core。仓库根目录使用 npm workspace 安装 `packages/search-intelligence`；运行 `npm run typecheck`、`npm run test:integration`、`npm test -w @globalbridge/search-intelligence`。`npm run build` 会先构建 B 包，再生成 Prisma Client 并构建 Next.js。B 的增量 Migration 尚待 A 审核，不要对生产库执行。开发环境默认显示清楚标记的 Mock 市场结果；生产环境默认关闭 B 搜索及客户转换。参见 [集成报告](B_INTEGRATION_REPORT.md)与 [接口草案](docs/engineering/B-MARKET-CUSTOMER-CONTRACT.md)。
