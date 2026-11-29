# 运行 A 模块
使用 Node.js 24，在仓库根目录运行 npm install。将 Neon 连接串保存在本机 .env 的 DATABASE_URL 中。运行前用 npx prisma migrate status 核对目标数据库；已登记基线的库用 npx prisma migrate deploy 应用待执行迁移。已有同名示例表的库需先核对并登记基线。

在 .env 中添加 DEMO_USERNAME 和 DEMO_PASSWORD（至少 12 个字符），执行 npm run seed:demo 初始化一个演示账号和专属工作区。重复运行会保留原口令和资料。生产部署使用 HTTPS。

运行 npm run dev，打开 http://localhost:3000/login。输入演示账号，保存企业资料，再添加一个带型号、单位和单价的产品。刷新或退出后重新登录，产品仍应出现在列表中。使用另一个账号的独立工作区时，资料应独立。生产构建使用 npm run build，启动使用 npm start。
