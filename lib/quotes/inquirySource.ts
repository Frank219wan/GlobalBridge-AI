import { ApiError } from "./http";

/**
 * C 模块（询盘）的预填数据源。
 *
 * 约束来自 C 的服务实现，不要改：
 * 1) 只接受 Host = 127.0.0.1:4376，用 localhost 会被 403 "仅供本机演示"；
 * 2) 不发 CORS 头，浏览器不能直连，只能由 Next 服务端代取；
 * 3) 数据落在 C 自己的 SQLite，与 D 的 prisma/dev.db 无关。
 *
 * 因此这里只做三件事：发请求、超时兜底、把 C 的字段名翻译成 D 的口径。
 * 金额不从这里取——C 明确 unitPrice/currency 为 null，定价归 D。
 */

export const DEFAULT_INQUIRY_BASE_URL = "http://127.0.0.1:4376";
const TIMEOUT_MS = 5000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** C 的原始返回（records/quote-defaults.mjs） */
interface InquirySourceRaw {
  inquiryId: string;
  version: number;
  customerId: string | null;
  productId: string | null;
  quantity: number | null;
  unit: string | null;
  companyId: string | null;
  unitPrice: string | null;
  currency: string | null;
  missingFields: string[];
}

/** 归一后 D 使用的形状：只保留 D 真正消费的字段 + 溯源 */
export interface InquirySource {
  inquiryId: string;
  /** C 的 version → D 的 inquiryVersion */
  inquiryVersion: number;
  /** C 的 quantity → D 的 suggestedQuantity；未确认时为 null */
  suggestedQuantity: number | null;
  /** C 给的计价单位字面值（如 "Stück"），暂不覆盖产品单位 */
  unit: string | null;
  customerId: string | null;
  productId: string | null;
  /** C 侧仍缺的字段名（companyId / unitPrice / currency / quantity / unit） */
  missingFields: string[];
  /** 是否已确认（C 只对已确认询盘给数量） */
  confirmed: boolean;
}

function baseUrl(): string {
  const raw = process.env.INQUIRY_BASE_URL?.trim() || DEFAULT_INQUIRY_BASE_URL;
  return raw.replace(/\/+$/, "");
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function asNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

export function isInquiryUuid(id: string): boolean {
  return UUID_RE.test(id);
}

export async function fetchInquirySource(inquiryId: string): Promise<InquirySource> {
  if (!isInquiryUuid(inquiryId)) {
    // C 的路由只匹配 UUID，非法 ID 直接判不存在，省一次往返
    throw new ApiError(404, "INQUIRY_NOT_FOUND", "询盘不存在");
  }

  const url = `${baseUrl()}/api/inquiries/${inquiryId}/quote-defaults`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "INQUIRY_UNAVAILABLE", "无法连接询盘服务，请确认 C 模块已启动");
  }

  if (response.status === 404) {
    throw new ApiError(404, "INQUIRY_NOT_FOUND", "询盘不存在");
  }
  if (!response.ok) {
    throw new ApiError(502, "INQUIRY_UNAVAILABLE", `询盘服务返回 ${response.status}`);
  }

  let raw: InquirySourceRaw;
  try {
    raw = (await response.json()) as InquirySourceRaw;
  } catch {
    throw new ApiError(502, "INQUIRY_BAD_RESPONSE", "询盘服务返回内容无法解析");
  }

  const version = asNumberOrNull(raw?.version);
  if (!raw || asText(raw.inquiryId) !== inquiryId || version === null || version < 1) {
    throw new ApiError(502, "INQUIRY_BAD_RESPONSE", "询盘服务返回结构不符合预期");
  }

  const quantity = asNumberOrNull(raw.quantity);
  return {
    inquiryId,
    inquiryVersion: version,
    suggestedQuantity: quantity,
    unit: asText(raw.unit),
    customerId: asText(raw.customerId),
    productId: asText(raw.productId),
    missingFields: Array.isArray(raw.missingFields) ? raw.missingFields.filter((x) => typeof x === "string") : [],
    confirmed: quantity !== null,
  };
}
