import { Prisma, type Quote } from "@prisma/client";
import {
  DEMO_CUSTOMER,
  DEMO_INQUIRY,
  DEMO_PRODUCT,
  DEMO_SELLER,
  WORKSPACE_ID,
  contentHash,
  newId,
  type QuoteDTO,
  type QuoteInput,
  type QuoteStatus,
  type SnapshotDTO,
} from "./dto";
import { buildQuoteNo, computeTotalCents, findMissing, parseAmountToCents, validateInput } from "./compute";
import { ApiError } from "./http";
import { fetchInquirySource, isInquiryUuid } from "./inquirySource";
import { prisma } from "./prisma";
import type { DefaultsDTO } from "./types";

const PRICE_ID = "price_xs100";
const PAYMENT_TERM_DEFAULT = "T/T 30% deposit, balance before shipment";

type QuoteRow = Quote;

function today(): Date {
  return new Date();
}

/** 产品改价只影响新报价：快照在创建时冻结，历史记录永远读自己那份 */
function buildSnapshot(at: Date): SnapshotDTO {
  return {
    seller: { ...DEMO_SELLER },
    customer: { ...DEMO_CUSTOMER },
    product: {
      model: DEMO_PRODUCT.model,
      name: { ...DEMO_PRODUCT.name },
      spec: { ...DEMO_PRODUCT.spec },
      unit: { ...DEMO_PRODUCT.unit },
    },
    capturedAt: at.toISOString(),
  };
}

function toDTO(row: QuoteRow): QuoteDTO {
  const missing = JSON.parse(row.missingJson) as string[];
  return {
    id: row.id,
    no: row.no,
    status: row.status as QuoteStatus,
    version: row.version,
    inquiryId: row.inquiryId,
    inquiryVersion: row.inquiryVersion,
    input: {
      quantity: row.quantity === null ? "" : String(row.quantity),
      unit: row.unit,
      unitPrice: row.unitPriceCents === null ? "" : (Number(row.unitPriceCents) / 100).toFixed(2),
      currency: row.currency,
      tradeTerm: row.tradeTerm,
      tradeTermNote: row.tradeTermNote,
    },
    quantity: row.quantity,
    unitPriceCents: row.unitPriceCents === null ? null : row.unitPriceCents.toString(),
    totalCents: row.totalCents === null ? null : row.totalCents.toString(),
    missing,
    snapshot: JSON.parse(row.snapshotJson) as SnapshotDTO,
    originId: row.originId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** 服务端复核：草稿允许留空，但填了必须合法；确认前五项必须齐备 */
function assertValid(input: QuoteInput, targetStatus: QuoteStatus): void {
  const errors = validateInput(input);
  if (Object.keys(errors).length > 0) {
    throw new ApiError(422, "VALIDATION_ERROR", "字段格式不正确", errors);
  }
  if (targetStatus === "confirmed") {
    const missing = findMissing(input);
    if (missing.length > 0) {
      const fieldErrors = Object.fromEntries(missing.map((key) => [key, "REQUIRED"]));
      throw new ApiError(422, "MISSING_FIELDS", "确认前字段不齐", fieldErrors);
    }
  }
}

async function nextNo(at: Date): Promise<string> {
  const count = await prisma.quote.count({ where: { workspaceId: WORKSPACE_ID } });
  return buildQuoteNo(count + 1, at);
}

export async function getProductPrice() {
  const existing = await prisma.productPrice.findUnique({ where: { id: PRICE_ID } });
  if (existing) return existing;
  return prisma.productPrice.create({
    data: { id: PRICE_ID, model: DEMO_PRODUCT.model, amount: "2.35", currency: "EUR" },
  });
}

export async function setProductPrice(amount: string, currency: string) {
  const cents = parseAmountToCents(amount);
  if (cents === null || cents === 0n) {
    throw new ApiError(422, "VALIDATION_ERROR", "单价格式不正确", { amount: "PRICE_FORMAT" });
  }
  if (!["USD", "EUR"].includes(currency)) {
    throw new ApiError(422, "VALIDATION_ERROR", "币种只支持 USD 或 EUR", { currency: "CURRENCY_CODE" });
  }
  const existing = await getProductPrice();
  return prisma.productPrice.update({
    where: { id: existing.id },
    data: { amount: (Number(cents) / 100).toFixed(2), currency },
  });
}

/**
 * 溯源：明确要求"哪个询盘的哪个版本"，缺省回落到演示询盘。
 * 非演示询盘会向 C 现场核对版本：提交的版本与 C 当前版本不一致即 409，
 * 避免把"旧版本的询盘内容"写进新报价。
 */
async function resolveProvenance(raw?: { inquiryId?: string; inquiryVersion?: number }): Promise<{
  inquiryId: string;
  inquiryVersion: number;
}> {
  const id = (raw?.inquiryId ?? "").trim();
  if (id === "" || id === DEMO_INQUIRY.id) {
    return { inquiryId: DEMO_INQUIRY.id, inquiryVersion: raw?.inquiryVersion ?? DEMO_INQUIRY.version };
  }
  if (!isInquiryUuid(id)) {
    throw new ApiError(422, "VALIDATION_ERROR", "询盘 ID 格式不正确", { inquiryId: "INQUIRY_ID_FORMAT" });
  }
  const version = raw?.inquiryVersion;
  if (version === undefined) {
    throw new ApiError(422, "VALIDATION_ERROR", "缺少询盘版本", { inquiryVersion: "INQUIRY_VERSION_REQUIRED" });
  }

  // 强校验：C 未启动 → 502；询盘不存在 → 404；版本过期 → 409
  const source = await fetchInquirySource(id);
  if (source.inquiryVersion !== version) {
    throw new ApiError(
      409,
      "INQUIRY_VERSION_STALE",
      `询盘已更新到 v${source.inquiryVersion}（提交的是 v${version}），请重新预填`,
      { inquiryVersion: "INQUIRY_VERSION_STALE" },
    );
  }
  return { inquiryId: source.inquiryId, inquiryVersion: source.inquiryVersion };
}

/**
 * 预填：目录与价格来自 D，数量与版本以 C 为准。
 * 传入 C 的 UUID 时由服务端代取；演示 ID 或不传时走本地常量。
 */
export async function getDefaults(inquiryId?: string): Promise<DefaultsDTO> {
  const id = (inquiryId ?? "").trim();
  const price = await getProductPrice();
  const base: DefaultsDTO = {
    workspaceId: WORKSPACE_ID,
    inquiryId: DEMO_INQUIRY.id,
    inquiryVersion: DEMO_INQUIRY.version,
    suggestedQuantity: DEMO_INQUIRY.quantity,
    inquiryUnit: null,
    customer: DEMO_CUSTOMER,
    seller: DEMO_SELLER,
    product: DEMO_PRODUCT,
    price: { amount: price.amount, currency: price.currency, updatedAt: price.updatedAt.toISOString() },
    paymentTermDefault: PAYMENT_TERM_DEFAULT,
  };
  if (id === "" || id === DEMO_INQUIRY.id) return base;

  const source = await fetchInquirySource(id);
  return {
    ...base,
    inquiryId: source.inquiryId,
    inquiryVersion: source.inquiryVersion,
    suggestedQuantity: source.suggestedQuantity,
    inquiryUnit: source.unit,
  };
}

export async function createQuote(
  input: QuoteInput,
  targetStatus: QuoteStatus,
  submitKeyRaw: string | null,
  provenanceRaw?: { inquiryId?: string; inquiryVersion?: number },
): Promise<{ quote: QuoteDTO; idempotentReplay: boolean }> {
  const provenance = await resolveProvenance(provenanceRaw);
  const submitKey = (submitKeyRaw ?? "").trim();
  if (submitKey === "") {
    throw new ApiError(422, "IDEMPOTENCY_KEY_REQUIRED", "缺少 Idempotency-Key 请求头");
  }
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(submitKey)) {
    throw new ApiError(422, "IDEMPOTENCY_KEY_INVALID", "提交键格式不正确", { "Idempotency-Key": "FORMAT" });
  }

  assertValid(input, targetStatus);
  const hash = contentHash(input, targetStatus, provenance);
  const now = today();
  const quantity = input.quantity.trim() === "" ? null : Number(input.quantity);
  const priceCents = input.unitPrice.trim() === "" ? null : parseAmountToCents(input.unitPrice.trim());
  const totalCents = computeTotalCents(input);
  const missing = findMissing(input);
  const snapshot = buildSnapshot(now);

  try {
    const created = await prisma.quote.create({
      data: {
        id: newId(),
        workspaceId: WORKSPACE_ID,
        inquiryId: provenance.inquiryId,
        inquiryVersion: provenance.inquiryVersion,
        no: await nextNo(now),
        title: `${DEMO_CUSTOMER.name} · ${DEMO_PRODUCT.model}${quantity === null ? "" : ` · ${quantity}`}`,
        status: targetStatus,
        version: 1,
        quantity,
        unit: input.unit.trim(),
        unitPriceCents: priceCents,
        currency: input.currency.trim().toUpperCase(),
        tradeTerm: input.tradeTerm.trim(),
        tradeTermNote: input.tradeTermNote.trim(),
        totalCents,
        missingJson: JSON.stringify(missing),
        snapshotJson: JSON.stringify(snapshot),
        submitKey,
        contentHash: hash,
        createdAt: now,
        updatedAt: now,
      },
    });
    return { quote: toDTO(created), idempotentReplay: false };
  } catch (error) {
    // 提交键唯一约束：命中即对比内容，同内容重放返回原记录，不同内容 409
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.quote.findUnique({
        where: { workspaceId_submitKey: { workspaceId: WORKSPACE_ID, submitKey } },
      });
      if (existing) {
        if (existing.contentHash !== hash) {
          throw new ApiError(409, "IDEMPOTENCY_CONFLICT", "提交键已用于不同内容");
        }
        return { quote: toDTO(existing), idempotentReplay: true };
      }
    }
    throw error;
  }
}

export async function listQuotes(limit = 20, cursor?: string | null) {
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = await prisma.quote.findMany({
    where: { workspaceId: WORKSPACE_ID },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > take;
  const items = (hasMore ? rows.slice(0, take) : rows).map(toDTO);
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

export async function getQuote(id: string): Promise<QuoteDTO> {
  const row = await prisma.quote.findFirst({ where: { id, workspaceId: WORKSPACE_ID } });
  if (!row) throw new ApiError(404, "NOT_FOUND", "记录不存在");
  return toDTO(row);
}

export async function updateQuote(
  id: string,
  input: QuoteInput,
  targetStatus: QuoteStatus,
  expectedVersion: number,
): Promise<QuoteDTO> {
  const current = await prisma.quote.findFirst({ where: { id, workspaceId: WORKSPACE_ID } });
  if (!current) throw new ApiError(404, "NOT_FOUND", "记录不存在");
  if (current.status === "confirmed") {
    throw new ApiError(409, "CONFIRMED_READONLY", "已确认报价只读，请复制为新草稿", undefined, toDTO(current));
  }
  if (current.version !== expectedVersion) {
    throw new ApiError(409, "VERSION_CONFLICT", "版本冲突，请加载最新版本", undefined, toDTO(current));
  }

  assertValid(input, targetStatus);
  const quantity = input.quantity.trim() === "" ? null : Number(input.quantity);
  const priceCents = input.unitPrice.trim() === "" ? null : parseAmountToCents(input.unitPrice.trim());
  const totalCents = computeTotalCents(input);
  const missing = findMissing(input);

  // 原子比较并递增：只有 id + workspace + version + draft 同时命中才更新
  const result = await prisma.quote.updateMany({
    where: { id, workspaceId: WORKSPACE_ID, version: expectedVersion, status: "draft" },
    data: {
      status: targetStatus,
      version: { increment: 1 },
      quantity,
      unit: input.unit.trim(),
      unitPriceCents: priceCents,
      currency: input.currency.trim().toUpperCase(),
      tradeTerm: input.tradeTerm.trim(),
      tradeTermNote: input.tradeTermNote.trim(),
      totalCents,
      missingJson: JSON.stringify(missing),
      updatedAt: today(),
    },
  });

  if (result.count === 0) {
    const latest = await prisma.quote.findFirst({ where: { id, workspaceId: WORKSPACE_ID } });
    if (!latest) throw new ApiError(404, "NOT_FOUND", "记录不存在");
    throw new ApiError(409, "VERSION_CONFLICT", "版本冲突，请加载最新版本", undefined, toDTO(latest));
  }

  return getQuote(id);
}

/** 已确认（或任意状态）记录 → 复制为新草稿：沿用原快照与明细，版本从 1 起 */
export async function copyQuote(id: string): Promise<QuoteDTO> {
  const source = await prisma.quote.findFirst({ where: { id, workspaceId: WORKSPACE_ID } });
  if (!source) throw new ApiError(404, "NOT_FOUND", "记录不存在");
  const now = today();
  const input: QuoteInput = {
    quantity: source.quantity === null ? "" : String(source.quantity),
    unit: source.unit,
    unitPrice:
      source.unitPriceCents === null ? "" : (Number(source.unitPriceCents) / 100).toFixed(2),
    currency: source.currency,
    tradeTerm: source.tradeTerm,
    tradeTermNote: source.tradeTermNote,
  };
  const created = await prisma.quote.create({
    data: {
      id: newId(),
      workspaceId: WORKSPACE_ID,
      inquiryId: source.inquiryId,
      inquiryVersion: source.inquiryVersion,
      no: await nextNo(now),
      title: source.title,
      status: "draft",
      version: 1,
      quantity: source.quantity,
      unit: source.unit,
      unitPriceCents: source.unitPriceCents,
      currency: source.currency,
      tradeTerm: source.tradeTerm,
      tradeTermNote: source.tradeTermNote,
      totalCents: source.totalCents,
      missingJson: source.missingJson,
      snapshotJson: source.snapshotJson, // 关键：原快照原样带走，不读当前产品价
      submitKey: newId(),
      contentHash: contentHash(input, "draft", {
        inquiryId: source.inquiryId,
        inquiryVersion: source.inquiryVersion,
      }),
      originId: source.id,
      createdAt: now,
      updatedAt: now,
    },
  });
  return toDTO(created);
}
