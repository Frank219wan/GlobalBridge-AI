# 变更说明：D 模块接入 C 的询盘预填（第 1 批）

- 日期：2026-12-05
- 范围：D 模块（报价）读取 C 模块（询盘）的预填数据
- 批次：第 1–3 项（取数一跳 + 配置 + 路由放行）→ 第 4–6 项（服务层溯源 + 保存带溯源 + 前端读参），见第 9 节
- 对 C 的影响：**无，未修改 C 的任何文件**

## 1. 背景与结论

C 的分支 `part-C`（`f41c605`）已在本机以独立工作区运行，提供 `GET /api/inquiries/{uuid}/quote-defaults`。
D 之前把询盘 ID 写死为 `inq_2026-1108`，导致 C 真实询盘的 UUID 进来一律 404。

本批变更解决"取数这一跳"，让 D 能读到 C 的询盘版本与数量；**尚未**解决报价落库时的溯源字段（第 2 批处理）。

合并可行性已核实：`part-C` 只新增 `modules/inquiry/**` 与 `docs/engineering/inquiry/**`，与 `main` 零共享文件，`git merge-tree` 无冲突。

## 2. 变更清单

| # | 文件 | 类型 | 作用 |
| --- | --- | --- | --- |
| 1 | `src/lib/quotes/inquirySource.ts` | 新增（97 行） | 服务端调用 C：5s 超时、错误映射、字段归一 |
| 2 | `.env` / `.env.example` | 修改 | 新增 `INQUIRY_BASE_URL="http://127.0.0.1:4376"` |
| 3 | `src/app/api/inquiries/[id]/quote-defaults/route.ts` | 修改 | 去掉写死的 404；演示 ID 走本地常量，其他 ID 代取 C |
| 4 | `src/lib/quotes/types.ts` | 修改 | `suggestedQuantity` 允许 `null`；新增 `inquiryUnit?` |
| 5 | `src/components/quotes/QuoteWorkbench.tsx` | 修改（2 处） | 空数量不再被 `String(null)` 变成 `"null"` |

第 4、5 项是类型一致性的必要配套，不涉及交互行为。

## 3. 接口合同（C → D 字段映射）

C 的返回（`modules/inquiry/records/quote-defaults.mjs`）：

```json
{
  "inquiryId": "cde18fb5-7377-4c23-b221-b6ca0a87ab92",
  "version": 2,
  "customerId": "00000000-0000-4000-8000-000000000022",
  "productId": "00000000-0000-4000-8000-000000000011",
  "quantity": 1250,
  "unit": "Stück",
  "companyId": null,
  "unitPrice": null,
  "currency": null,
  "missingFields": ["companyId", "unitPrice", "currency"]
}
```

映射规则：

| C | D | 规则 |
| --- | --- | --- |
| `inquiryId` | `inquiryId` | 原样；且回包 ID 必须等于请求 ID，否则判为脏响应 |
| `version` | `inquiryVersion` | 改名，要求 ≥ 1 |
| `quantity` | `suggestedQuantity` | 改名；`null` 保留，不补 0 |
| `unit` | `inquiryUnit` | 旁路保留，**不覆盖** `product.unit`（多语言单位仍由 D 决定） |
| `customerId` / `productId` | 仅记录 | C 只给 UUID，没有名称；客户/产品展示仍用 D 的目录 |
| `companyId` / `unitPrice` / `currency` | 忽略 | C 明确为 null，定价归 D（读 `ProductPrice`） |
| `missingFields` | 暂未消费 | 第 2 批并入 D 的缺项词表 |

## 4. 行为变化

| 请求 | 变更前 | 变更后 |
| --- | --- | --- |
| `GET /api/inquiries/inq_2026-1108/quote-defaults` | 200 | 200（完全不变，走本地常量） |
| `GET /api/inquiries/{C 的 UUID}/quote-defaults` | 404 | 200，数量/版本以 C 为准 |
| `GET /api/inquiries/{未知 UUID}/quote-defaults` | 404 `NOT_FOUND` | 404 `INQUIRY_NOT_FOUND` |
| `GET /api/inquiries/abc/quote-defaults` | 404 | 404，本地拦截，不发请求 |
| C 未启动 | — | 502 `INQUIRY_UNAVAILABLE` |

错误码新增：`INQUIRY_NOT_FOUND`(404)、`INQUIRY_UNAVAILABLE`(502)、`INQUIRY_BAD_RESPONSE`(502)。

## 5. 为什么必须服务端代取

C 的 `records/server.mjs` 有两道本机限制：

```js
const host = '127.0.0.1';
if (req.headers.host !== '127.0.0.1:4376' || (req.headers.origin && req.headers.origin !== origin)) → 403
```

- 用 `localhost` 访问直接 403（已实测）；
- C 不返回任何 CORS 头，浏览器跨源无法读取。

因此浏览器不能直连，只能由 D 的 Next 服务端发起请求。这与"金额只信服务端"的既有设计一致，不构成额外妥协。
注意：C 的数据在 `modules/inquiry/.demo-data/inquiries.sqlite`，与 D 的 `prisma/dev.db` 是两个库，不需要迁移。

## 6. 验证记录

| 检查 | 结果 |
| --- | --- |
| `npx tsc --noEmit` | 通过 |
| C 的真实 UUID | 200，`inquiryVersion=2`、`suggestedQuantity=1250`、`inquiryUnit="Stück"` |
| 演示 ID | 200，数量仍为 1000（行为不变） |
| 未知 UUID / 非法 ID | 404 `INQUIRY_NOT_FOUND` |
| 停掉 C 进程 | 502 `INQUIRY_UNAVAILABLE`，提示"请确认 C 模块已启动" |
| `npx vitest run tests/quotes` | 10/10 |
| `node scripts/check-api.mjs` | 21/21 |
| 页面回归（截图） | 1000 × 2.35 = 2,350.00 EUR，无报错 |

## 7. 第 2 批（第 4–6 项）：已完成

### 7.1 变更清单

| # | 文件 | 动作 |
| --- | --- | --- |
| 4 | `src/lib/quotes/service.ts` | `getDefaults(inquiryId?)` 接收参数，把取数与合并下沉到服务层；新增 `resolveProvenance()` |
| 5 | `src/lib/quotes/service.ts` | `createQuote()` 新增 `provenance` 参数，落库的 `inquiryId / inquiryVersion` 改由入参决定；`contentHash()` 纳入溯源 |
| 6 | `src/lib/quotes/dto.ts` | `createQuoteSchema` 增加可选 `inquiryId`、`inquiryVersion`；`contentHash()` 签名加第三参数 |
| 6b | `src/lib/quotes/service.ts` | `resolveProvenance()` 改为异步：非演示询盘**现场向 C 核对版本**，不一致 → 409 `INQUIRY_VERSION_STALE` |
| 6c | `src/lib/i18n.ts` + `QuoteWorkbench.tsx` | 新增消息类型 `inquiryStale`（中/英/德三语），409 时按 `code` 选择提示 |
| 7 | `src/app/api/inquiries/[id]/quote-defaults/route.ts` | 退回"只取参"，合并逻辑不再留在路由 |
| 8 | `src/app/api/quotes/route.ts` | POST 透传两个溯源字段 |
| 9 | `src/components/quotes/QuoteWorkbench.tsx` | 读 URL 的 `?inquiryId=`；保存时带上 `inquiryId / inquiryVersion`；改价重取沿用当前询盘 |

### 7.2 关键行为

- `contentHash` 现在包含 `inquiryId` 与 `inquiryVersion`：同一个提交键换了询盘，不再是"重放"，而是 **409 IDEMPOTENCY_CONFLICT**。
- 溯源缺省仍回落演示询盘，`POST /api/quotes` 不带这两个字段时行为与之前完全一致（既有冒烟脚本无需修改）。
- 新增三个错误码：`INQUIRY_ID_FORMAT`（非 UUID，422）、`INQUIRY_VERSION_REQUIRED`（给了 UUID 却没给版本，422）、`INQUIRY_VERSION_STALE`（提交版本落后，409）。
- **版本强校验**：带 C 溯源创建时，服务端先 `GET /api/inquiries/{id}/quote-defaults` 核对当前版本；一致才落库，不一致返回 409 并提示重新预填。询盘不存在 404，C 未启动 502——宁可拒绝，也不把旧版本内容写进新报价。

### 7.3 第 2 批验证

| 检查 | 结果 |
| --- | --- |
| 带 C 溯源创建 | `Q-20261205-020`，`inquiryId=cde18fb5…`、`inquiryVersion=2`、1250、293750 分 |
| 同键换询盘 | 409 `IDEMPOTENCY_CONFLICT` |
| 非 UUID 询盘号 | 422 `fieldErrors.inquiryId=INQUIRY_ID_FORMAT` |
| UUID 缺版本 | 422 `fieldErrors.inquiryVersion=INQUIRY_VERSION_REQUIRED` |
| `node scripts/check-api.mjs` | 21/21（未改脚本，向后兼容） |
| `npx vitest run tests/quotes` | 10/10 |
| 浏览器全链路 | `/quotes?inquiryId=cde18fb5…` → 预填 1250 → 选 CIF → 确认 → `Q-20261205-023`，`inquiryId` 为 C 的 UUID、v2、2,937.50 EUR、表单只读 |
| 强校验：版本一致 | 201，`Q-20261205-024`（C 的 UUID、v2、293750 分） |
| 强校验：提交 v1 而 C 为 v2 | 409 `INQUIRY_VERSION_STALE`，报文写"询盘已更新到 v2（提交的是 v1）" |
| 强校验：不存在的 UUID | 404 `INQUIRY_NOT_FOUND`（在落库前被拦） |
| 强校验：C 停机 | 502 `INQUIRY_UNAVAILABLE`；不带溯源的演示路径仍 201 |
| 演示路径不受影响 | 不带 `inquiryId` 建单 201，不产生对 C 的请求 |

### 7.4 对 E 的影响

`POST /api/quotes` 与 `PATCH /api/quotes/{id}` 的请求体新增两个**可选**字段：

```json
{ "input": { … }, "targetStatus": "confirmed", "inquiryId": "<C 的 UUID>", "inquiryVersion": 2 }
```

不传即沿用演示询盘；从询盘详情跳转时，页面地址加 `?inquiryId=<UUID>` 即可自动预填。

## 8. 已知限制

- **强校验的成本**：带 C 溯源的创建会比不带的多一次往返回 C（约 5–15ms 本机）。C 不可用时后果是"建单被拒"（502），这是有意的——宁可拒绝，也不写错溯源；不带 `inquiryId` 的演示主线完全不受影响。
- **只校验创建**：更新（PATCH）沿用记录创建时冻结的溯源，不再回查；询盘在报价确认后又被修改，不会自动改写已确认报价（与快照语义一致）。
- **工作区未统一**：C 是常量 `local-c-demo`，D 是 `ws_demo_de`，当前两侧都不校验，接 A 的会话后必须统一。
- **单位口径**：C 给的是德语字面值（`Stück`），D 的 `product.unit` 是中/英/德三语映射；本批只旁路保存，不参与渲染。
- **单实例**：C 只监听 127.0.0.1，无法跨机器共享；正式环境需 A 把询盘接口暴露到同一网关。
