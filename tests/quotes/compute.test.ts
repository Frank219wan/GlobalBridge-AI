import { describe, expect, it } from "vitest";
import {
  MAX_QUANTITY,
  buildTitle,
  computeTotalCents,
  findMissing,
  formatAmount,
  parseAmountToCents,
  validateInput,
  type QuoteInput,
} from "../../src/lib/quotes/compute";

const base: QuoteInput = {
  quantity: "1000",
  unit: "件",
  unitPrice: "2.35",
  currency: "EUR",
  tradeTerm: "EXW",
  tradeTermNote: "",
};

describe("金额计算", () => {
  it("1,000 × 2.35 = 2,350.00 EUR（验收用例）", () => {
    const total = computeTotalCents(base);
    expect(total).not.toBeNull();
    expect(formatAmount(total!, "EUR")).toBe("2,350.00 EUR");
  });

  it("上限组合不损失精度", () => {
    const total = computeTotalCents({ ...base, quantity: String(MAX_QUANTITY), unitPrice: "999999.99" });
    expect(formatAmount(total!, "EUR")).toBe("999,999,990,000.00 EUR");
  });

  it("小数按整数分累加，不出现浮点误差", () => {
    expect(formatAmount(parseAmountToCents("0.1")! + parseAmountToCents("0.2")!, "USD")).toBe("0.30 USD");
  });

  it("缺单价时不计算总价", () => {
    expect(computeTotalCents({ ...base, unitPrice: "" })).toBeNull();
  });
});

describe("字段校验", () => {
  it("负数、三位小数、非数字单价都被拒绝", () => {
    for (const bad of ["-1", "1.234", "abc", "1,2.3"]) {
      expect(validateInput({ ...base, unitPrice: bad }).unitPrice).toBeTruthy();
    }
  });

  it("单价超上限被拒绝", () => {
    expect(validateInput({ ...base, unitPrice: "1000000" }).unitPrice).toBeTruthy();
  });

  it("数量为 0、小数、超上限被拒绝", () => {
    expect(validateInput({ ...base, quantity: "0" }).quantity).toBeTruthy();
    expect(validateInput({ ...base, quantity: "1.5" }).quantity).toBeTruthy();
    expect(validateInput({ ...base, quantity: String(MAX_QUANTITY + 1) }).quantity).toBeTruthy();
  });

  it("草稿允许留空，但填了必须合法", () => {
    expect(validateInput({ ...base, quantity: "", unitPrice: "" })).toEqual({});
    expect(findMissing({ ...base, quantity: "", unitPrice: "", currency: "" })).toEqual([
      "quantity",
      "unitPrice",
      "currency",
    ]);
  });

  it("贸易条件选其他时，说明为空视为缺项", () => {
    expect(findMissing({ ...base, tradeTerm: "custom" })).toEqual(["tradeTerm"]);
    expect(findMissing({ ...base, tradeTerm: "custom", tradeTermNote: "含内陆运费" })).toEqual([]);
  });
});

describe("标题", () => {
  it("缺数量时不留空连接符", () => {
    expect(buildTitle("A 公司", "XS-100", "")).toBe("A 公司 · XS-100");
    expect(buildTitle("A 公司", "XS-100", "1000")).toBe("A 公司 · XS-100 · 1000 件");
  });
});
