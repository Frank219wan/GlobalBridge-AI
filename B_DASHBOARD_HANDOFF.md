# B → A Dashboard 合同交接

基线：`origin/integration/all-branches` @ `a0607fa25b0dad6b7ee90f3f26f93edba2a02899`；本分支仅修 B 提示，不修改 A 的 `/` 或 `/catalog` 布局。

## 现有可用合同

- `GET /api/market-runs?saved=true`：要求登录；从 Session 取 `workspaceId`；返回 `{items, nextCursor}`。`items` 最多 20 条，字段为 `id, productId, countryCode, provenance, status, businessStatus, permissionStatus, searchedAt, createdAt, updatedAt, savedAt, version, summary`。只返回当前 Workspace 的 `savedAt != null` 行；以 `id ASC` 分页，`?after=<id>` 续页。省略 `saved=true` 返回所有运行。
- `PATCH /api/market-runs/:id` 请求 `{version}`：成功返回 `{id, savedAt, version, updatedAt, alreadySaved}`。`savedAt` 是首次成功保存的数据库时间；首次保存原子设置并递增 `version`。已保存记录在当前版本下重试返回 `alreadySaved:true`；旧版本仍报 `VERSION_CONFLICT`。`searchedAt` 是搜索时间，不能代替保存时间。
- `GET /api/market-runs/:id`：当前 Workspace 的完整历史报告；页面路由 `/market/:id` 已存在。保存按钮现改为该真实路由的链接，避免声称 Dashboard 已接入。

## A 侧 count 建议

现有列表接口不能准确代表总数（每页 20 条）。Dashboard 若需总数，A 可在已认证的 Server Component 或独立统计 API 中执行：

```ts
const count = await database().marketRun.count({
  where: { workspaceId: current.account.workspace.id, savedAt: { not: null } }
});
```

该查询与现有 `@@index([workspaceId, savedAt])` 一致。只统计 MarketRun；Mock 报告不得计入真实客户发现或真实客户数。若展示最近保存记录，须明确按 `savedAt DESC` 查询，因为现有列表按 `id ASC` 分页。A 负责决定 Dashboard 页面布局和统计 API；本分支不作共享 Schema 变更。

## 验证状态

`GET saved=true` 的过滤及 Workspace 条件已由源码确认；报告保存与历史的业务回归通过。本地未登录请求 `GET /api/market-runs?saved=true` 返回 401；认证后的筛选响应、修复版线上 HTTP 响应和 A Dashboard 展示 **NOT RUN**，待部署 Preview 后验收。
