import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { DEMO_INQUIRY_ID, type QuoteInput, type QuoteStatus } from "./types";

export type { QuoteDTO, QuoteInput, QuoteStatus, SnapshotDTO } from "./types";

/** 演示工作区。会话接口就绪后由 A 的 session 提供，本模块只认这一个来源 */
export const WORKSPACE_ID = "ws_demo_de";

/** 演示询盘（C 的确认结果，只读） */
export const DEMO_INQUIRY = {
  id: DEMO_INQUIRY_ID,
  version: 2,
  quantity: 1000,
} as const;

/** 演示客户（B 的已保存客户，只读） */
export const DEMO_CUSTOMER = {
  name: "Münchner Sensor Handel GmbH",
  city: "München",
  country: "DE",
  contact: "einkauf@muenchner-sensor.example",
} as const;

type Lang = "zh" | "en" | "de";

/** 演示产品（A 的企业与产品，名称与规格按语言提供，便于报价单切换语言） */
export const DEMO_PRODUCT = {
  model: "XS-100",
  name: {
    zh: "智能家居传感器 XS-100",
    en: "Smart home sensor XS-100",
    de: "Smart-Home-Sensor XS-100",
  } satisfies Record<Lang, string>,
  spec: {
    zh: "Zigbee 3.0 · ±0.1℃ · DC 3V",
    en: "Zigbee 3.0 · ±0.1 °C · DC 3 V",
    de: "Zigbee 3.0 · ±0,1 °C · DC 3 V",
  } satisfies Record<Lang, string>,
  unit: {
    zh: "件",
    en: "pcs",
    de: "Stück",
  } satisfies Record<Lang, string>,
} as const;

export const DEMO_SELLER = {
  name: {
    zh: "深圳智能家居传感器制造商（演示）",
    en: "Shenzhen Smart Sensor Manufacturer (demo)",
    de: "Shenzhen Smart Sensor Hersteller (Demo)",
  } satisfies Record<Lang, string>,
  city: "Shenzhen",
  country: "CN",
} as const;

export const quoteInputSchema = z.object({
  quantity: z.string().max(20),
  unit: z.string().max(20),
  unitPrice: z.string().max(20),
  currency: z.string().max(3),
  tradeTerm: z.string().max(10),
  tradeTermNote: z.string().max(80).default(""),
});

export const createQuoteSchema = z.object({
  input: quoteInputSchema,
  targetStatus: z.enum(["draft", "confirmed"]),
  /** 溯源：来自哪个询盘、哪个版本。缺省时回落到演示询盘（保持既有调用不变） */
  inquiryId: z.string().trim().min(1).max(64).optional(),
  inquiryVersion: z.number().int().positive().optional(),
});

export const updateQuoteSchema = createQuoteSchema.extend({
  version: z.number().int().positive(),
});



export interface ApiErrorBody {
  code: string;
  message: string;
  requestId: string;
  fieldErrors?: Record<string, string>;
}

/** 参与幂等比对的内容：字段排序后序列化，再取 SHA-256 */
export function contentHash(
  input: QuoteInput,
  targetStatus: QuoteStatus,
  inquiry: { inquiryId: string; inquiryVersion: number },
): string {
  const normalized = JSON.stringify({
    currency: input.currency.trim().toUpperCase(),
    quantity: input.quantity.trim(),
    targetStatus,
    inquiryId: inquiry.inquiryId,
    inquiryVersion: inquiry.inquiryVersion,
    tradeTerm: input.tradeTerm.trim(),
    tradeTermNote: input.tradeTermNote.trim(),
    unit: input.unit.trim(),
    unitPrice: input.unitPrice.trim(),
  });
  return createHash("sha256").update(normalized).digest("hex");
}

export function newId(): string {
  return randomUUID();
}
