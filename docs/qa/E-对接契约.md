# E ↔ 队友对接契约

给 A / B / C / D 的最小请求，全部落在**已有文件之外**的 E 目录内，不改动各位的代码结构。
每条都标注了“E 需要什么 / 谁提供 / 什么时候要 / 不提供时 E 怎么降级”。

## 1. 给 A（平台与资料）

| 需求 | 内容 | 何时 | 无此项时的降级 |
| --- | --- | --- | --- |
| 部署地址 | 唯一 HTTPS 根地址，含 `/login` 路径 | D2 | 用 `--url=` 占位地址验证壳行为，业务回归挂起 |
| 允许域清单 | 是否需要子域（如 `app.` 前缀），是否需要 CDN 域留壳 | D2 | 默认只放行单一主机名 |
| 受控 Demo 账号 | 账号标识 + 口令交付方式（不写进仓库） | D5 | 回归用例 `test.skip` 并标记待 A 提供 |
| `/api/healthz` 响应结构 | 是否含 `status` / `db` 字段 | D5 | 探针只校验可达性与无敏感信息 |
| 会话过期策略 | Cookie 有效期、是否滑动续期 | D5 | 不在回归中断言具体时长 |
| Cookie 属性 | HttpOnly / Secure / SameSite 取值 | D5 | 探针记录告警，不阻断 |
| 恢复演练的独立环境 | A 负责的恢复部分所需环境与检查方式 | D10–D11 | 从证据表第 4 节拆出，标注“A 主责” |

**E 不会**：改 `docs/engineering/*`、根 `README.md`、A 的部署配置。

## 2. 给 B / C / D

| 对象 | 需求 | 何时 |
| --- | --- | --- |
| B | `/market`、`/customers` 页面路径与关键 `data-testid` | D5 |
| C | 询盘六项字段的 `data-field` 取值（product/quantity/spec/destination/delivery/payment） | D5 |
| C | 回复页语言切换与复制按钮的 `data-testid`、`data-lang` | D7 |
| D | 报价页字段 `data-testid`、总价节点、缺项节点、状态节点 | D8–D9 |
| D | 版本号在页面上的呈现方式（节点或文本） | D8 |
| 全员 | 统一错误结构 `code/message/requestId` 在前端如何展示（决定 `form-error` 的文本断言） | D2 |

## 3. 依赖顺序（E 的可开工边界）

```
D1–D2  ✅ 已完成本机验证：壳代码、运行时检测、导航自检、Windows x64 发布与便携 ZIP
D2     ⏳ 等 A：部署地址 → 壳联通验证
D3–D5  ✅ 现在可做：回归脚本（已就绪，等标识契约）
D6–D9  ⏳ 等 C/D：业务页面 → 失败分支串联
D10–D14 ⏳ 等全员：真实双端回归与演示；当前 ZIP 不是安装程序，清洁机器安装未验收
```

需要等队友的部分已全部落成**占位 + 单点常量**，接口就绪后改动量：改 1 个 JSON 文件、可能补几行 `data-testid`。

本机可生成 `GlobalBridgeAI-win-x64.zip` 与 SHA-256 校验文件；它是 framework-dependent 便携包，
目标机器还需 .NET 10 Desktop Runtime 和 WebView2 Evergreen Runtime。D11 的正式安装形式与清洁机器
试装仍待确认/验收。

## 4. 提交约定

- E 只在 `desktop/`、`tests/e2e/`、`docs/qa/` 下新增文件。
- 不改他人文件；若需他人补 `data-testid`，由 E 提交 PR 说明清单，队友合并。
- `.gitignore` 已在 E 目录内单独声明，不影响根规则。
- 仓库公开：不提交凭证、真实域名口令、个人终端日志、供应商原始响应。
