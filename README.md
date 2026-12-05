# GlobalBridge AI · 报价模块

> 这份 README 写给 **E（桌面与双端验收）**：你要接的页面在哪、接口怎么调、我为什么这么设计、现在能验到什么程度、还差什么。

一个面向德国市场的单行报价模块：从询盘确认值预填，到金额计算、草稿与确认、幂等写入、版本冲突、历史快照与回查，页面与报价单支持中 / 英 / 德切换。技术栈 Next.js 15 App Router + React 19 + Prisma + SQLite（可换 PostgreSQL）。

---

## 一、这次做了什么

| 阶段 | 产出 |
| --- | --- |
| 1 · 读文档、定范围 | 读完团队文档（PRD、五人版技术设计、分工、API 合同），确定 D 的边界：页面、接口、1 张主表、金额与一致性规则 |
| 2 · 单页初版 | 一个报价页面跑通「预填 → 计算 → 存草稿 → 确认 → 复制新草稿」，先用本地存储验证交互 |
| 3 · 完整模块 | 补 Prisma/SQLite 持久化、7 个接口、幂等与版本冲突、快照冻结、历史回查、中英德切换、复制报价单、演示改价工具、21 项接口冒烟与 10 项规则单测 |

原来的仓库只有文档和空目录（没有 `package.json`），现在是一个 `npm run dev` 就能跑起来的应用。

---

## 二、实现了什么

| 能力 | 状态 | 说明 |
| --- | --- | --- |
| 报价页面 `/quotes` | 已完成 | 一页内含明细、报价单预览、汇总、历史回查，无子路由 |
| 金额计算 | 已完成 | 整数分（BigInt）× 数量，服务端复算；单价 ≤999,999.99、数量 ≤1,000,000 |
| 草稿 / 确认 | 已完成 | 缺项可存草稿；确认前五项校验，缺项 422 且不落库；确认后只读 |
| 幂等写入 | 已完成 | `Idempotency-Key` + 内容 SHA-256 + `(workspace, key)` 唯一约束；同键同内容返回原记录 |
| 版本冲突 | 已完成 | `PATCH` 带 `version`，条件更新原子递增；旧版本 409 并回传 `latest` |
| 历史快照与回查 | 已完成 | 创建时冻结快照；改产品价不影响旧报价；复制草稿沿用原快照 |
| 中 / 英 / 德 | 已完成 | 界面、报价单、金额与日期格式同时切换；语言记在 localStorage |
| 复制报价单 | 已完成 | 纯文本进剪贴板（含 WebView2 兜底），便于验剪贴板 |
| 接口文档 | 已完成 | `docs/engineering/QUOTE-API-FOR-E.md`：样例、错误码、验收清单 |
| 自检脚本 | 已完成 | `scripts/check-api.mjs`（21 项）、`tests/quotes`（10 项） |
| 会话与鉴权 | 未做 | `workspaceId` 为常量 `ws_demo_de`，等 A 的 session 接入 |
| Dashboard | 未做 | 列表数据已由 `/api/quotes` 提供，看板壳由 A 负责 |
| 多行 / PDF / 税费汇率 | 未做 | 按 PRD 属 P1 或赛后范围 |

---

## 三、设计思路（为什么这么做）

**1）一页装完，不做三页。**
技术设计里是 `/quotes`、`/quotes/new`、`/quotes/[id]` 三个路由。这版合成一页：新建、编辑、确认、回查都在同一处切换状态。演示只有一条主线，跨页跳转反而增加壳内导航与状态同步成本；接口层仍按资源设计（`/api/quotes`、`/api/quotes/{id}`），后续拆页不用改后端。

**2）金额用整数分，不用浮点，且只信服务端。**
`2.35 × 1000` 用 JS number 会出现 `2349.9999999999995` 这类结果。所以全链路以「分」为整数（存 BigInt，传输为字符串），乘法在服务端做；页面金额只是预览，保存后一律以接口返回的 `totalCents` 为准。前端不做金额运算，只做格式化。

**3）幂等交给数据库，不放在内存。**
创建时用唯一约束 `(workspaceId, submitKey)` 兜底，撞键就回读原记录比对内容哈希：同内容返回原记录（200），不同内容 409。进程重启、双端并发都成立，不需要维护内存键表。代价是客户端必须遵守「一次提交意图一个键、改内容换新键」——已写进接口文档。

**4）版本用条件更新，不做「先读再写」。**
`updateMany({ where: { id, workspaceId, version, status: "draft" } })`，命中 0 行说明版本已变或记录已确认，直接 409 并回传最新记录。读-改-写中间有窗口，条件更新没有。

**5）快照在创建时冻结。**
客户名、产品名/型号/规格/单位/单价/币种一次写入 `snapshotJson`，之后没有更新路径。产品改价、归档都不影响历史，也就不需要额外的历史版本表。复制草稿是有意的例外：沿用原快照，因为用户改的是价格，不是当时的报价依据。

**6）错误只回机器码，文案留在前端。**
后端返回 `PRICE_FORMAT`、`VERSION_CONFLICT` 这类码，三语文案在前端字典里。接口与语言无关，Web、Windows 壳、以后的邮件模块可共用同一套错误语义。

**7）语言做成可重渲染的状态。**
提示消息存「类型 + 参数」，切语言后连「版本冲突」这类消息也会跟着翻译；产品名称与规格在快照里按三语各存一份，历史记录换语言也能正确显示。

---

## 四、怎么跑（Web 与 Windows 壳一样）

```bash
cd part-d-1
npm install
npx prisma db push      # 建表（SQLite 单文件，已有 dev.db 可跳过）
npm run dev             # http://localhost:3000/quotes
# 演示更干净：
npm run build && npm start
```

- `.env` 需要两项：`DATABASE_URL="file:./dev.db"`、`INQUIRY_BASE_URL="http://127.0.0.1:4376"`（示例见 `.env.example`）。
- 预填来自 C 的询盘服务：先起 C（`modules/inquiry` 里 `npm run records`，监听 127.0.0.1:4376），再打开 `http://localhost:3000/quotes?inquiryId=<C 的 UUID>`；不传参数时用演示询盘，页面照常可用。C 未启动时预填返回 502 `INQUIRY_UNAVAILABLE`，不影响演示主线。
- WebView2 直接加载 `https://<业务域>/quotes`，无需原生桥接；外链按「壳内只留业务域」处理。
- 页面刷新后回到默认预填，历史列表来自服务端，点条目回查。

---

## 五、目录与关键文件

```
src/app/quotes/page.tsx                   页面入口（唯一路由）
src/components/quotes/QuoteWorkbench.tsx  界面：明细、报价单、汇总、历史、语言切换
src/lib/quotes/
  compute.ts   金额与校验（纯函数，可单测）
  service.ts   用例：预填 / 创建 / 更新 / 复制 / 改价
  inquirySource.ts  服务端代取 C 的预填（127.0.0.1:4376，5s 超时，字段归一）
  dto.ts       zod 校验、常量、内容哈希
  prisma.ts    客户端单例
  http.ts      错误体与状态码映射
  types.ts     前后端共用类型
src/lib/i18n.ts                           中英德字典与金额/日期格式化
src/app/api/…                             7 个接口（见接口文档）
prisma/schema.prisma + dev.db             数据模型与数据库
tests/quotes/compute.test.ts              规则单测
scripts/check-api.mjs                     接口冒烟
docs/engineering/QUOTE-API-FOR-E.md       给你（E）的接口与验收说明
```

---

## 六、怎么验证

```bash
node scripts/check-api.mjs http://localhost:3000   # 21 项：幂等/版本/确认/快照/复制/游标/404
npx vitest run tests/quotes                        # 10 项：金额与非法输入
curl http://localhost:3000/api/healthz             # {"status":"ok","db":"up"}
```

已通过：接口 21/21、规则 10/10；手工验过三语切换、确认只读、复制草稿、两端并发冲突提示、改价后旧报价不变。逐条验收步骤见接口文档第 8 节。

---

## 七、已知限制与下一步

1. **会话未接入**（最重要）：现在所有请求落在常量工作区，没有 401 分支。等 A 的 `POST /session` 就绪，替换 `WORKSPACE_ID` 取值并加鉴权，接口路径不变。
2. **无深链**：`/quotes/{id}` 未做，刷新不恢复当前记录。若要在壳里做「从 Dashboard 直接打开某条报价」，说一声，我加子路由（复用现有接口）。
3. **单实例 SQLite**：演示够用；多实例部署换 PostgreSQL，改 provider 与连接串，schema 不重写。
4. **Dashboard 与客户外链**由 A、B 提供，本模块只暴露数据。

---

## 八、文档索引

| 文档 | 用途 |
| --- | --- |
| [给 E 的接口说明](docs/engineering/QUOTE-API-FOR-E.md) | 接口样例、错误码、双端验收清单 |
| [业务 API 合同](docs/engineering/API-CONTRACT.md) | 全项目接口与一致性约定（上游基线） |
| [技术设计（五人版）](docs/engineering/TECHNICAL-DESIGN.md) | 架构、页面、数据与规则 |
| [五人团队分工](docs/engineering/TEAM-RESPONSIBILITIES.md) | 岗位、排期、交接与验收 |
| [产品需求 PRD](docs/product/PRD.md) | 产品范围与 P0 清单 |
