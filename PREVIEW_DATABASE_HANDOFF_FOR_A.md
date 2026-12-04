# PR #8 Preview 数据库交接给 A

## 标识与迁移链

目标代码为 PR #8 最新 Head；交接消息提供提交后的准确 SHA，A 执行前在检出的分支运行 `git rev-parse HEAD` 并核对 PR Head。当前链共六项：

1. `0_baseline`：`playing_with_neon` 示例表。
2. `202611260001_platform_catalog`：Workspace、账号、Session、Company、Product。
3. `202612010001_inquiry_references`：A 原 Customer 与 InquiryQuota。
4. `202612010002_confirmed_inquiries`：C Inquiry 及复合键。
5. `202612020001_b_customer_extension`：B 扩展原 Customer，新增市场运行、候选和证据表。
6. `202612030001_market_report_save`：新增市场分析 JSON、`saved_at`、`version`、`updated_at` 和索引；不重建 Customer。

第 1–5 项相对 PR #8 未修改。A 应先确认 Preview 与 Production 是不同的 Neon 项目/分支及库，且部署的 Preview Secret 指向经确认的目标。当前交接不包含连接串或真实凭证。迁移使用 Neon **直连**，应用运行可使用连接池；`prisma.config.ts` 会将 Neon `-pooler` 主机转换为直连用于 Prisma CLI。不得将下面命令指向 Production。

## 只读核对与选择路径

先以仅指向确认后的 Preview 库的 `DATABASE_URL` 运行：

```bash
npx prisma migrate status
```

数据库只读 SQL（先执行第一条，若迁移表不存在就不要执行第二条）：

```sql
SELECT current_database(), current_schema(), to_regclass('public._prisma_migrations');
SELECT migration_name, checksum, started_at, finished_at, rolled_back_at FROM public._prisma_migrations ORDER BY started_at;
SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;
```

- **真正空库**（无业务表、无迁移历史）：`npx prisma migrate deploy`，随后 `npx prisma migrate status`。
- **仅有 `playing_with_neon` 且未登记基线**：A 必须逐列、类型、主键及默认值核对与 `0_baseline/migration.sql` 完全一致，确认没有其他对象冲突，才可执行 `npx prisma migrate resolve --applied 0_baseline`；然后 `npx prisma migrate deploy` 与 `npx prisma migrate status`。
- **已有 Prisma 迁移历史**：逐项比对名称、checksum、完成/回滚状态与实际表结构；无异常且只有本轮新增迁移待执行时，才运行 `npx prisma migrate deploy`。如果旧 B 扩展曾以另一 checksum 执行、表已存在却无记录、迁移失败或 Preview/Production 隔离不明，立即停止，交由 A 制定保全方案；不要 `reset`、`db push` 或盲目 `resolve`。

迁移后用 `npx prisma migrate status` 和只读 Schema diff 核对：

```bash
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
```

## Demo 与线上核验

A 在确认后的 Preview 库设置仅供本次命令使用的 `DEMO_USERNAME`、`DEMO_PASSWORD` 和 `DATABASE_URL`，执行 `npm run seed:demo`。脚本不再强制存在本地 `.env`；再次运行保留原口令与资料。不要把凭证放进 shell 历史、Git 或报告。随后验证登录、Workspace、企业/产品、市场报告、客户、询盘与历史；观察 Runtime Logs。需要 Mock 全链路时，先确认隔离，再按 [环境合同](VERCEL_ENVIRONMENT_CONTRACT.md) 只在 Preview 开启双重开关。

迁移失败时停止后续种子与业务写入，记录失败迁移名及不含凭证的错误；不要重置或清空现有客户。恢复应由 A 根据 Neon Preview 分支的可用快照/还原能力和迁移前记录制定，回滚不能简单依赖 Prisma 自动撤销已应用 SQL。生产迁移另行批准。
