# 报价模块接口交付说明（给 E · 桌面与双端验收）

读者：E 岗位负责人。目的：让你在不读源码的情况下，把 Windows WebView2 壳接到这个报价页面上，并能独立跑完双端验收。

---

## 1. 交付形态

| 项 | 内容 |
| --- | --- |
| 唯一页面 | `/quotes`（列表、新建、编辑、确认、历史回查都在这一页内完成，不依赖子路由） |
| 接口前缀 | `/api`，同源，同一 Node 实例 |
| 数据 | SQLite 单文件（`prisma/dev.db`）；换 PostgreSQL 只改 `prisma/schema.prisma` 的 provider 与 `DATABASE_URL` |
| 壳内要求 | 只让业务 HTTPS 域留在 WebView2 内；报价单里的客户官网等外链交给系统浏览器 |

WebView2 加载 `https://<业务域>/quotes` 即可，不需要原生桥接、不需要注入 JS。页面所有数据都走 `fetch` 到同源 `/api`。

---

## 2. 环境与启动

```bash
cd part-d-1
npm install
npx prisma db push        # 建表；已有 dev.db 时可跳过
npm run dev               # 开发：http://localhost:3000/quotes
# 或演示用：
npm run build && npm start
```

`.env` 只有一项：`DATABASE_URL="file:./dev.db"`（见 `.env.example`）。

---

## 3. 接口总表

| # | 方法 | 路径 | 用途 | 关键约定 |
| --- | --- | --- | --- | --- |
| 1 | GET | `/api/healthz` | 应用与数据库健康 | 200 `db:"up"`；数据库不可用 503 |
| 2 | GET | `/api/inquiries/{id}/quote-defaults` | 报价预填 | 目前仅 `inq_2026-1108` 有效，其它 404 |
| 3 | GET | `/api/quotes?limit=20&cursor={id}` | 报价列表 | `updatedAt` 倒序，游标分页，`limit` 1–100 |
| 4 | POST | `/api/quotes` | 创建报价 | **必带 `Idempotency-Key`**；201 新建 / 200 幂等重放 |
| 5 | GET | `/api/quotes/{id}` | 详情（含冻结快照） | 不存在或跨工作区 404 |
| 6 | PATCH | `/api/quotes/{id}` | 更新 / 确认 | 必带 `version`；旧版本 409；已确认 409 |
| 7 | POST | `/api/quotes/{id}/copy` | 复制为新草稿 | 201；沿用原快照，`version` 从 1 起 |
| 8 | PUT | `/api/demo/product-price` | 演示工具：改产品当前价 | 用于验证历史快照不变，正式演示可隐藏 |

统一响应约定：金额一律「整数分」字符串（`"235000"` = 2,350.00），时间 ISO 8601 UTC，ID 服务端生成。

---

## 4. 请求与响应样例

### 4.1 创建（幂等）

```http
POST /api/quotes
Content-Type: application/json
Idempotency-Key: 6f1c9a52-...   # UUID v4，8–80 位 [A-Za-z0-9_-]
```

```json
{
  "input": {
    "quantity": "1000",
    "unit": "件",
    "unitPrice": "2.35",
    "currency": "EUR",
    "tradeTerm": "CIF",
    "tradeTermNote": ""
  },
  "targetStatus": "draft"
}
```

201 新建 / 200 重放：

```json
{
  "quote": {
    "id": "b0f7…",
    "no": "Q-20261205-001",
    "status": "draft",
    "version": 1,
    "inquiryId": "inq_2026-1108",
    "inquiryVersion": 2,
    "input": { "quantity": "1000", "unit": "件", "unitPrice": "2.35", "currency": "EUR", "tradeTerm": "CIF", "tradeTermNote": "" },
    "quantity": 1000,
    "unitPriceCents": "235",
    "totalCents": "235000",
    "missing": [],
    "snapshot": {
      "seller": { "name": { "zh": "…", "en": "…", "de": "…" }, "city": "Shenzhen", "country": "CN" },
      "customer": { "name": "Münchner Sensor Handel GmbH", "city": "München", "country": "DE", "contact": "…" },
      "product": { "model": "XS-100", "name": { "zh": "…", "en": "…", "de": "…" }, "spec": { "…": "…" }, "unit": { "zh": "件", "en": "pcs", "de": "Stück" } },
      "capturedAt": "2026-12-05T13:48:02.115Z"
    },
    "originId": null,
    "createdAt": "2026-12-05T13:48:02.115Z",
    "updatedAt": "2026-12-05T13:48:02.115Z"
  },
  "idempotentReplay": false
}
```

`idempotentReplay:true` 表示同键同内容重放，返回的是原记录，未新建。

### 4.2 更新 / 确认

```http
PATCH /api/quotes/{id}
Content-Type: application/json
```

```json
{
  "input": { "quantity": "1000", "unit": "件", "unitPrice": "2.35", "currency": "EUR", "tradeTerm": "CIF", "tradeTermNote": "" },
  "targetStatus": "confirmed",
  "version": 2
}
```

- 成功 200，`quote.version` 变为 3、`status` 为 `confirmed`。
- `targetStatus:"confirmed"` 时服务端校验五项齐备（数量、单价、币种、单位、贸易条件），缺项 422 且**不落库**。
- 已是 `confirmed` 再 PATCH：409 `CONFIRMED_READONLY`，只能走 `/copy`。

### 4.3 列表

```json
{ "items": [ /* QuoteDTO[] */ ], "nextCursor": "b0f7…" }
```

`nextCursor` 为 `null` 表示到底。下一次带 `?cursor=b0f7…`。

### 4.4 错误体

```json
{
  "code": "VERSION_CONFLICT",
  "message": "版本冲突，请加载最新版本",
  "requestId": "9f2c…",
  "fieldErrors": { "unitPrice": "PRICE_FORMAT" },
  "latest": { /* 冲突时的最新记录，仅 409 携带 */ }
}
```

| HTTP | code | 场景 | 客户端应做 |
| --- | --- | --- | --- |
| 422 | `IDEMPOTENCY_KEY_REQUIRED` / `IDEMPOTENCY_KEY_INVALID` | 未带或格式错 | 生成 UUID 后重试 |
| 422 | `VALIDATION_ERROR` | 字段格式错（负数、三位小数、超上限等） | 按 `fieldErrors` 标红对应输入框 |
| 422 | `MISSING_FIELDS` | 确认时缺项 | 提示缺哪几项，可改存草稿 |
| 404 | `NOT_FOUND` | 记录不存在或跨工作区 | 回列表 |
| 409 | `VERSION_CONFLICT` | 版本已变（双端同时编辑） | 用 `latest` 覆盖当前视图或提示重新加载 |
| 409 | `CONFIRMED_READONLY` | 已确认记录被修改 | 引导「复制为新草稿」 |
| 409 | `IDEMPOTENCY_CONFLICT` | 同键但内容不同 | 换新键重新提交 |
| 409 | `INQUIRY_VERSION_STALE` | 提交的 `inquiryVersion` 已落后于询盘服务当前版本 | 重新拉取 `quote-defaults` 预填后再保存，不要重试原请求 |
| 404 | `INQUIRY_NOT_FOUND` | 询盘不存在或不属于当前工作区 | 回询盘列表 |
| 502 | `INQUIRY_UNAVAILABLE` | 询盘服务未启动或不可达 | 提示 C 模块未就绪；不影响演示主线（不带 `inquiryId` 建单） |
| 503 | — | 数据库不可用（`/api/healthz`） | 显示服务不可用 |

`fieldErrors` 的值是**机器码**（`QTY_FORMAT`、`PRICE_POSITIVE`、`PRICE_MAX`、`CURRENCY_CODE`、`UNIT_LENGTH`、`NOTE_LENGTH`、`REQUIRED`），文案由前端按语言渲染——后端不返回任何一句中文/德文，双端展示自己负责。

---

## 5. 幂等与版本：客户端必须遵守的两条

1. **一次提交意图一个键**：点「存草稿 / 确认」时若失败重试，沿用同一个 `Idempotency-Key`；一旦改动任何输入，必须换新键。否则服务端会把修改后的内容判为「同键异内容」并返回 409。
2. **PATCH 带当前 `version`**：服务端用 `id + workspace + version + status=draft` 做原子比较并自增。旧版本返回 409 且带 `latest`，此时不要自动重试写入，先让用户确认覆盖。

页面已按此实现，可作为壳内行为的参考；如果壳里要做「断网重试」，照这两条来即可。

---

## 6. 快照语义（验收重点）

- 创建时冻结：企业/客户/产品名称、型号、规格、单位、单价、币种写入 `snapshotJson`，之后再无更新路径。
- 产品改价只影响**新**报价；旧报价回查显示原价与原规格。
- 「复制为新草稿」沿用原记录快照，不读当前产品价。
- 因此 P0-08 的「产品改价后旧报价金额不变」不需要 E 额外做数据准备，用演示工具改价再回查即可验证。

---

## 7. 三语与页面行为

- 顶栏 `中 / EN / DE` 切换界面与报价单，金额按语言格式化（德 `2.350,00 EUR`、英 `2,350.00 EUR`），日期同理（德 `05.12.2026`）。
- 语言选择存在 `localStorage["gbai.lang"]`，壳内与浏览器各自记忆，不影响接口数据。
- `/quotes` 刷新后：表单回到默认预填（询盘 v2、数量 1000、产品当前价），最近报价列表来自服务端，从列表点开即可回查。
- 报价单右上「复制报价单」输出纯文本（含编号、客户、明细、金额、条款），可用于验证 WebView2 剪贴板；失败时页面会提示手动选中。
- 外链：当前页面未渲染可点外链；接入客户模块后由 B 提供，届时按「壳内只留业务域」处理。

---

## 8. E 侧验收清单（可直接照做）

| # | 操作 | 期望 |
| --- | --- | --- |
| 1 | 清洁 Windows 环境安装壳，打开业务域 `/quotes` | 页面完整加载，语言切换可用 |
| 2 | 空工作区首次进入 | 预填询盘 v2、数量 1000、单价取产品当前价，缺「贸易条件」1 项 |
| 3 | 选 CIF → 确认报价 | 状态变「已确认 · 只读」，表单禁用，只剩「复制为新草稿」 |
| 4 | 复制报价单 | 剪贴板得到纯文本报价单，页面提示已复制 |
| 5 | 复制为新草稿 → 改单价 → 存草稿 | 新记录 `v1`，原记录仍只读 |
| 6 | 断网后点保存，再恢复网络重试 | 只产生一条记录（幂等），无重复 |
| 7 | Web 端与桌面端同时打开同一条草稿，先后保存 | 后保存方收到版本冲突提示并可加载最新版本 |
| 8 | 演示工具改产品价后回查旧报价 | 旧报价金额与规格不变 |
| 9 | 切换 DE 后重开历史记录 | 报价单显示德语名称与德式金额格式 |
| 10 | 桌面端退出重登，打开 Dashboard 后回查 | 记录仍可打开（Dashboard 由 A 提供，本模块提供 `/api/quotes` 数据） |

---

## 9. 已知限制（交付时如实说明）

1. **会话未接入**：`workspaceId` 目前是常量 `ws_demo_de`，无鉴权；A 的 session 接上后 401 才生效。
2. **单页无深链**：`/quotes/{id}` 子路由未做，回查依赖页内列表选择；刷新不恢复「当前记录」。
3. **单行、USD/EUR**：多行、第三币种、税费运费汇率不在本版。
4. **SQLite 单实例**：适合演示；并发写入靠 SQLite 串行化，正式多实例需换 PostgreSQL。
5. **Dashboard 未实现**：列表数据已由 `/api/quotes` 提供，看板壳由 A 负责。

---

## 10. 自助验证

```bash
# 接口冒烟：幂等、版本、确认校验、快照、复制、游标、404，共 21 项
node scripts/check-api.mjs http://localhost:3000

# 规则单测：金额上限组合、浮点、非法输入
npx vitest run tests/quotes

# 手工探活
curl http://localhost:3000/api/healthz
curl http://localhost:3000/api/quotes?limit=5
```
