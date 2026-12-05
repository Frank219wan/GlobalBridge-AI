#!/usr/bin/env node
/**
 * 报价接口冒烟：幂等、版本冲突、确认校验、快照不变、复制草稿、游标。
 * 用法：node scripts/check-api.mjs [baseUrl]
 */

const BASE = process.argv[2] || "http://localhost:3100";

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function call(path, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

const input = {
  quantity: "1000",
  unit: "件",
  unitPrice: "2.35",
  currency: "EUR",
  tradeTerm: "CIF",
  tradeTermNote: "",
};

const key = `k_${Date.now()}_a`;

async function main() {
  console.log(`base: ${BASE}`);

  const health = await call("/api/healthz");
  check("健康检查 200 & db up", health.status === 200 && health.body.db === "up", JSON.stringify(health.body));

  const defaults = await call("/api/inquiries/inq_2026-1108/quote-defaults");
  check("预填接口返回产品价", defaults.status === 200 && defaults.body.price?.amount, JSON.stringify(defaults.body.price));
  check("未知询盘 404", (await call("/api/inquiries/nope/quote-defaults")).status === 404);

  const missingKey = await call("/api/quotes", { method: "POST", body: JSON.stringify({ input, targetStatus: "draft" }) });
  check("缺提交键 422", missingKey.status === 422 && missingKey.body.code === "IDEMPOTENCY_KEY_REQUIRED", JSON.stringify(missingKey.body));

  const first = await call("/api/quotes", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ input, targetStatus: "draft" }),
  });
  check("创建草稿 201", first.status === 201 && first.body.quote?.status === "draft", JSON.stringify(first.body));
  const quote = first.body.quote;
  check("总价 2350.00（整数分 235000）", quote?.totalCents === "235000", `got ${quote?.totalCents}`);
  check("创建时为 v1", quote?.version === 1);

  const replay = await call("/api/quotes", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ input, targetStatus: "draft" }),
  });
  check("同键同内容重放 200 且同一记录", replay.status === 200 && replay.body.idempotentReplay === true && replay.body.quote.id === quote.id, JSON.stringify(replay.body).slice(0, 200));

  const conflictKey = await call("/api/quotes", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ input: { ...input, quantity: "2000" }, targetStatus: "draft" }),
  });
  check("同键异内容 409", conflictKey.status === 409 && conflictKey.body.code === "IDEMPOTENCY_CONFLICT", JSON.stringify(conflictKey.body));

  const badPrice = await call("/api/quotes", {
    method: "POST",
    headers: { "Idempotency-Key": `${key}_bad` },
    body: JSON.stringify({ input: { ...input, unitPrice: "1.234" }, targetStatus: "draft" }),
  });
  check("超精度单价 422 + fieldErrors", badPrice.status === 422 && badPrice.body.fieldErrors?.unitPrice === "PRICE_FORMAT", JSON.stringify(badPrice.body).slice(0, 200));

  const confirmMissing = await call(`/api/quotes/${quote.id}`, {
    method: "PATCH",
    body: JSON.stringify({ input: { ...input, tradeTerm: "" }, targetStatus: "confirmed", version: 1 }),
  });
  check("缺贸易条件确认 422", confirmMissing.status === 422 && confirmMissing.body.fieldErrors?.tradeTerm === "REQUIRED", JSON.stringify(confirmMissing.body).slice(0, 200));

  const updated = await call(`/api/quotes/${quote.id}`, {
    method: "PATCH",
    body: JSON.stringify({ input, targetStatus: "draft", version: 1 }),
  });
  check("PATCH v1 → v2", updated.status === 200 && updated.body.quote.version === 2, JSON.stringify(updated.body).slice(0, 160));

  const stale = await call(`/api/quotes/${quote.id}`, {
    method: "PATCH",
    body: JSON.stringify({ input, targetStatus: "draft", version: 1 }),
  });
  check("旧版本 409 + latest", stale.status === 409 && stale.body.code === "VERSION_CONFLICT" && stale.body.latest?.version === 2, JSON.stringify(stale.body).slice(0, 160));

  const confirmed = await call(`/api/quotes/${quote.id}`, {
    method: "PATCH",
    body: JSON.stringify({ input, targetStatus: "confirmed", version: 2 }),
  });
  check("确认成功 v3", confirmed.status === 200 && confirmed.body.quote.status === "confirmed" && confirmed.body.quote.version === 3, JSON.stringify(confirmed.body).slice(0, 160));

  const again = await call(`/api/quotes/${quote.id}`, {
    method: "PATCH",
    body: JSON.stringify({ input, targetStatus: "draft", version: 3 }),
  });
  check("已确认再改 409 CONFIRMED_READONLY", again.status === 409 && again.body.code === "CONFIRMED_READONLY", JSON.stringify(again.body).slice(0, 160));

  const priceBefore = confirmed.body.quote.input.unitPrice;
  await call("/api/demo/product-price", { method: "PUT", body: JSON.stringify({ amount: "2.80", currency: "EUR" }) });
  const afterPrice = await call(`/api/quotes/${quote.id}`);
  check("改产品价后历史报价不变", afterPrice.body.quote.input.unitPrice === priceBefore && afterPrice.body.quote.totalCents === "235000", `${afterPrice.body.quote.input.unitPrice} / ${afterPrice.body.quote.totalCents}`);

  const newDefaults = await call("/api/inquiries/inq_2026-1108/quote-defaults");
  check("新报价预填用新价", newDefaults.body.price.amount === "2.80", newDefaults.body.price.amount);
  await call("/api/demo/product-price", { method: "PUT", body: JSON.stringify({ amount: "2.35", currency: "EUR" }) });

  const copy = await call(`/api/quotes/${quote.id}/copy`, { method: "POST" });
  check("复制为新草稿 v1 且带 originId", copy.status === 201 && copy.body.quote.version === 1 && copy.body.quote.originId === quote.id, JSON.stringify(copy.body).slice(0, 160));
  check("复制后快照沿用原价", copy.body.quote.totalCents === "235000", copy.body.quote.totalCents);

  const list = await call("/api/quotes?limit=1");
  check("列表游标分页", list.status === 200 && list.body.items.length === 1 && Boolean(list.body.nextCursor), JSON.stringify(list.body).slice(0, 160));

  check("未知记录 404", (await call("/api/quotes/does-not-exist")).status === 404);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("E2E error:", error);
  process.exit(1);
});
