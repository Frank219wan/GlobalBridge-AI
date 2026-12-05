# B 真实 LIVE 搜索配置审查

本指南来自当前源码静态审查及离线测试；没有读取、设置或展示真实密钥，没有发起真实供应商请求。Preview 既有 Mock 验收不等于 LIVE 授权。

## 启动门槛

`lib/market-runtime.mjs` 仅在 `SEARCH_INTELLIGENCE_MODE=LIVE` 时尝试真实搜索。三项密钥 `ZHIHU_ACCESS_SECRET`、`EXA_API_KEY`、`TAVILY_API_KEY` 和三份 `MARKET_SOURCE_POLICIES_JSON` 策略（键 `zhihu`、`exa`、`tavily`）缺一即 `DISABLED`。默认生产环境为 `DISABLED`。`MARKET_PREVIEW_MOCK_ENABLED` 只与 `VERCEL=1`、`VERCEL_ENV=preview` 配合开启 Mock，不构成 LIVE 授权。

每份 LIVE 来源策略至少须满足以下门槛；这是结构示例，不代表已取得授权：

```json
{
  "zhihu": {
    "provenance": "LIVE", "authorization": "CONFIRMED",
    "authorizationBasis": "<经法务或供应商确认的依据>",
    "authorizationScope": {
      "environment": "PRODUCTION", "providerId": "zhihu",
      "accountRef": "<获准账号标识>", "purpose": "MARKET_CUSTOMER_PRODUCTION"
    },
    "processingAllowed": true, "displayAllowed": true,
    "metadataStorageAllowed": true, "derivedDataStorageAllowed": true,
    "cachingAllowed": false, "excerptStorageAllowed": false,
    "fullContentStorageAllowed": false, "llmProcessingAllowed": false,
    "attributionRequired": true
  }
}
```

`exa`、`tavily` 须各有同样结构且 `providerId` 对应。`authorizationBasis`、`accountRef` 必须是真实确认内容；不可填合成占位符上线。`official-site` 可选但严格客户核验实际上需要官方官网证据；它同样需单独的正式授权策略，且官网访问要满足 robots、同主机、HTTPS、公开 DNS、内容类型/大小与访问条件。`LOCAL_ACCEPTANCE` 策略不能通过正式运行门槛。处理、展示和留存分别由 `processingAllowed`、`displayAllowed`、`metadataStorageAllowed`/`derivedDataStorageAllowed` 控制；摘录只在 `excerptStorageAllowed` 时保留；模型输入还要求 `llmProcessingAllowed=true`。各供应商条款应分别核实，不能以单一宽泛许可替代。

## 调用与降级

B 业务每次运行传 `maxQueries=3`、`requestBudget=3`、`deadlineMs=25000`；单次供应商请求通常 8 秒，官网发现最多 4 站点且逐页 6–8 秒，整体受 25 秒截止时间约束。Zhihu 独立；海外查询通常 Exa 优先，`MARKET_RESEARCH`/`WEB_EVIDENCE` 用 Tavily。`OverseasRouter` 只在额外预算且 Exa 出错时回退 Tavily；当前 3/3 预算下不会分配额外回退。供应商 AUTH/QUOTA/RATE_LIMIT/HTTP/TIMEOUT 变成有状态的失败或 partial，不伪造候选；全部失败时 API 可返回 503，超时且无候选时 504。

官方结果并不自动成为已核验客户。企业主体、官网、国家、产品类别、目标角色和来源权限仍须分别满足严格证据门槛。Exa 结构化企业字段标为未核验，Tavily 搜索摘录不能直接当官网证据。

`MARKET_LLM_ENABLED=true` 加 `DASHSCOPE_API_KEY`、`DASHSCOPE_WORKSPACE_ID` 才构建模型适配器；`DASHSCOPE_MODEL` 默认 `qwen-flash`。模型最多 2 次/运行，每次最多 5 秒；只有允许 LLM 处理的证据可输入。模型建议不能提升规则核验等级。模型失败时保留确定性搜索结果并标记执行状态。当前代码没有跨运行的硬性金额上限或配额计数器；正式启用前需要供应商侧限额、监控和人工停止阈值。当前单次预算不等于日预算。

## 上线前逐项确认

1. A 核对 Preview 与 Production 数据库隔离、Schema 和作用域；不要共享连接串。
2. 逐一取得 Zhihu、Exa、Tavily 与官网抓取的处理、展示、元数据、摘录、派生结果、模型使用及留存授权，按实际权利配置；未确认的权限保持 false。
3. 为 Preview LIVE 指定确有正式使用权的账号范围和用量上限；不得复用本地验收策略冒充 Production 授权。
4. 先保持 `MARKET_LLM_ENABLED` 关闭，独立验收搜索和官网证据，再讨论模型额度。
5. 配置由有权限的负责人完成；本分支不修改 Vercel 环境变量。
