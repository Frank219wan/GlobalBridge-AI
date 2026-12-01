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
正式的 B 客户发现与导入流程仍待接入。

## C 模块确认、回复和报价联调

应用 `202612010002_confirmed_inquiries` 迁移后，登录并打开 `/inquiries/new`。选择客户和产品，粘贴脱敏询盘，分析后逐项核实。若模型不可用，可切换手工核实。确认后进入详情，刷新可回查，支持编辑、生成英德草稿及读取报价预填。原文和字段证据仅在确认前的页面中显示。

在独立的一次性 PostgreSQL 数据库应用所有迁移，启动使用该数据库的本地服务。在仓库根目录设置指向该库的 `DATABASE_URL` 与指向该服务的 `INQUIRY_QA_ORIGIN`（两者的主机使用 `127.0.0.1`），关闭真实模型配置，运行 `node modules/inquiry/qa/platform-smoke.mjs`。脚本会创建两个测试工作区并验证保存、隔离、旧版本、目录计价和双语回复。完整的离线和合同回归入口见 [C 模块说明](modules/inquiry/README.md)。
