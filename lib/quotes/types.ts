/** 客户端与服务端共用的纯类型（不含任何 Node 依赖） */

export type Lang = "zh" | "en" | "de";
export type QuoteStatus = "draft" | "confirmed";

/** 演示询盘 ID（C 的确认结果），客户端只读引用 */
export const DEMO_INQUIRY_ID = "inq_2026-1108";

export interface QuoteInput {
  quantity: string;
  unit: string;
  unitPrice: string;
  currency: string;
  tradeTerm: string;
  tradeTermNote: string;
}

export interface PartyBlock {
  name: string;
  city: string;
  country: string;
  contact?: string;
}

export interface SellerBlock {
  name: Record<Lang, string>;
  city: string;
  country: string;
}

export interface ProductBlock {
  model: string;
  name: Record<Lang, string>;
  spec: Record<Lang, string>;
  unit: Record<Lang, string>;
}

export interface SnapshotDTO {
  seller: SellerBlock;
  customer: PartyBlock;
  product: ProductBlock;
  capturedAt: string;
}

export interface QuoteDTO {
  id: string;
  no: string;
  status: QuoteStatus;
  version: number;
  inquiryId: string;
  inquiryVersion: number;
  input: QuoteInput;
  quantity: number | null;
  unitPriceCents: string | null;
  totalCents: string | null;
  missing: string[];
  snapshot: SnapshotDTO;
  originId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DefaultsDTO {
  workspaceId: string;
  inquiryId: string;
  inquiryVersion: number;
  /** 未确认的询盘（C 侧）没有数量，保留 null，不要用 0 顶替 */
  suggestedQuantity: number | null;
  /** 询盘自带的计价单位字面值（如 "Stück"），与 product.unit 的多语言值并存 */
  inquiryUnit?: string | null;
  customer: PartyBlock;
  seller: SellerBlock;
  product: ProductBlock;
  price: { amount: string; currency: string; updatedAt: string };
  paymentTermDefault: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  requestId: string;
  fieldErrors?: Record<string, string>;
  latest?: QuoteDTO;
}
