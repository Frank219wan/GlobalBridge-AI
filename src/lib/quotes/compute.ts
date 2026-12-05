/**
 * 报价领域规则（纯函数，无 IO）
 * 金额全程以「整数分 + BigInt」计算，不经过浮点数。
 */

export const CURRENCIES = ["USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const TRADE_TERMS = ["EXW", "FOB", "CIF", "DDP", "custom"] as const;
export type TradeTerm = (typeof TRADE_TERMS)[number];

export const MAX_QUANTITY = 1_000_000;
export const MAX_UNIT_PRICE_CENTS = 99_999_999n; // 999,999.99

export type QuoteStatus = "draft" | "confirmed";
/** 错误码由界面按语言翻译，服务端只回机器码 */
export type FieldErrors = Record<string, string>;

export interface QuoteInput {
  quantity: string;
  unit: string;
  unitPrice: string;
  currency: string;
  tradeTerm: string;
  tradeTermNote: string;
}

/** 缺失字段的中文名，按展示顺序 */
export const MISSING_LABELS = {
  quantity: "数量",
  unitPrice: "单价",
  currency: "币种",
  unit: "计价单位",
  tradeTerm: "贸易条件",
} as const;

export type MissingKey = keyof typeof MISSING_LABELS;

/** 解析金额字符串为整数分；超过两位小数或非法字符返回 null */
export function parseAmountToCents(raw: string): bigint | null {
  let s = raw.trim();
  if (s.includes(",")) {
    // 只接受合法的千分位写法，避免把 "1,2.3" 这类输入静默纠成 12.3
    if (!/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return null;
    s = s.replace(/,/g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [intPart, fracPart = ""] = s.split(".");
  const frac = (fracPart + "00").slice(0, 2);
  return BigInt(intPart) * 100n + BigInt(frac);
}

/** 整数分 → 带千分位的两位小数字符串（不含币种） */
export function centsToDecimal(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const fracPart = (abs % 100n).toString().padStart(2, "0");
  const grouped = intPart.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}.${fracPart}`;
}

export function formatAmount(cents: bigint, currency: string): string {
  return `${centsToDecimal(cents)} ${currency}`.trim();
}

/** 只校验当前已填写的字段；草稿允许留空，填了就必须合法 */
export function validateInput(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};

  const q = input.quantity.trim();
  if (q !== "") {
    if (!/^\d+$/.test(q)) {
      errors.quantity = "QTY_FORMAT";
    } else if (BigInt(q) === 0n) {
      errors.quantity = "QTY_POSITIVE";
    } else if (BigInt(q) > BigInt(MAX_QUANTITY)) {
      errors.quantity = "QTY_MAX";
    }
  }

  const price = input.unitPrice.trim();
  if (price !== "") {
    const cents = parseAmountToCents(price);
    if (cents === null) {
      errors.unitPrice = "PRICE_FORMAT";
    } else if (cents === 0n) {
      errors.unitPrice = "PRICE_POSITIVE";
    } else if (cents > MAX_UNIT_PRICE_CENTS) {
      errors.unitPrice = "PRICE_MAX";
    }
  }

  if (input.currency !== "" && !CURRENCIES.includes(input.currency as Currency)) {
    errors.currency = "CURRENCY_CODE";
  }

  if (input.tradeTerm === "custom" && input.tradeTermNote.trim() !== "" && input.tradeTermNote.length > 60) {
    errors.tradeTermNote = "NOTE_LENGTH";
  }

  if (input.unit.length > 20) errors.unit = "UNIT_LENGTH";

  return errors;
}

/** 确认前必须齐全的五项 */
export function findMissing(input: QuoteInput): MissingKey[] {
  const missing: MissingKey[] = [];
  if (input.quantity.trim() === "") missing.push("quantity");
  if (input.unitPrice.trim() === "") missing.push("unitPrice");
  if (input.currency === "") missing.push("currency");
  if (input.unit.trim() === "") missing.push("unit");
  if (input.tradeTerm === "" || (input.tradeTerm === "custom" && input.tradeTermNote.trim() === "")) {
    missing.push("tradeTerm");
  }
  return missing;
}

/** 总价：数量 × 单价，返回整数分；缺项或非法返回 null */
export function computeTotalCents(input: QuoteInput): bigint | null {
  if (Object.keys(validateInput(input)).length > 0) return null;
  const q = input.quantity.trim();
  if (!/^\d+$/.test(q) || BigInt(q) === 0n) return null;
  const cents = parseAmountToCents(input.unitPrice.trim());
  if (cents === null) return null;
  return cents * BigInt(q);
}

/** 报价标题：客户 + 产品 + 数量，缺段跳过 */
export function buildTitle(customerName: string, productName: string, quantity: string): string {
  const parts = [customerName.trim(), productName.trim()];
  const q = quantity.trim();
  if (/^\d+$/.test(q) && BigInt(q) > 0n) parts.push(`${q} 件`);
  return parts.filter((p) => p !== "").join(" · ");
}

/** 记录编号：Q-YYYYMMDD-三位序号 */
export function buildQuoteNo(seq: number, at = new Date()): string {
  const y = at.getFullYear();
  const m = `${at.getMonth() + 1}`.padStart(2, "0");
  const d = `${at.getDate()}`.padStart(2, "0");
  return `Q-${y}${m}${d}-${`${seq}`.padStart(3, "0")}`;
}
