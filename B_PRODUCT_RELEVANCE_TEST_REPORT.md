# B 产品相关性测试报告

基线：`a0607fa25b0dad6b7ee90f3f26f93edba2a02899`；分支：`fix/b-preview-acceptance`。运行环境：隔离 Node.js `v24.23.0`；测试仅使用 Mock fixture 与注入式离线传输。

## 修改与判定

`packages/search-intelligence/src/verify.ts` 将类别关系区分为 `MATCH`、`CONFLICT`、`UNKNOWN`。优先读取明确的 `ProductContext.category`；缺省时从名称提取有限类别，再参考用途。Core 的验证维度与排序分数共用同一关系。名称中的 V2、型号或验收后缀不再要求完整字符串相等。只映射有具体用途的智能家居/建筑自动化/KNX 温湿度、工业/工业压力、汽车、医疗传感器，以及已有回归需要的太阳能逆变器；泛称 `Sensor`、`Smart Device` 不构成匹配。否定或混合类别归 `UNKNOWN`，验证维度为 `MISSING`、推荐为 `NEEDS_REVIEW`。明确异类仍 `CONFLICT`/`LOW_RELEVANCE`。

`official-site.ts` 现在只从官网实际句子提取类别，不再把请求产品的名称或类别写成官网观察值。现有 `Product` 表没有独立标准类别字段；`modelNumber`、`specifications`、`introduction` 保持各自字段，未改 Schema。`lib/market-customer.mjs` 的 `contextFor` 保留名称、可选类别、简介/用途、规格/特性分离；现有数据库产品只能由名称和简介保守推断。未来若要录入标准类别，须与 A 协调 Schema/表单，不在本轮动共享迁移。

## 覆盖与实际结果

新增 Core 测试覆盖 Smart Home Sensor、V2、验收后缀、中文名，与明确类别证据 `Smart Home Sensor`、`KNX temperature humidity sensor`、`building automation sensor` 的组合；另覆盖工业压力、汽车、医疗异类，泛称、否定、混合类别、来源授权不足、缺失主体证据。新增 B 集成测试从 Workspace 产品读取到 Mock 推荐，覆盖三种名称变体。已有官网测试按更保守的事实口径调整：`Smart Sensors KNX` 不能自动推出智能家居类别；同一候选同时出现工业和智能家居类别时先待核实；工业压力保留具体类别。

- Core：**98/98 PASS**。
- B 业务：**22/22 PASS**。
- C 询盘：**32/32 PASS**。
- 合计：**152/152 PASS**，超过既有 144 项；新增 8 项测试。
- Typecheck、Prisma Validate、Next.js Build：**PASS**。

修复版线上 Preview 验收：**NOT RUN**。需要在新 PR 部署后，以同一产品变体重新核对推荐结果和来源证据；本报告不声称真实搜索通过。
