import { createHash } from 'node:crypto';
import { database } from './db.mjs';
import {
  fieldsOf,
  notes,
  invalid,
  conflict,
  RecordError,
} from '../modules/inquiry/records/confirmed.mjs';
import { quoteDefaults } from '../modules/inquiry/records/quote-defaults.mjs';
export const uuid = (value) =>
  typeof value === 'string' &&
  /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
const absent = () => {
  throw new RecordError(404, 'NOT_FOUND', '询盘或关联资料不可用。');
};
const visible = {
  id: true,
  customerId: true,
  productId: true,
  fields: true,
  risks: true,
  followUpItems: true,
  version: true,
  createdAt: true,
  updatedAt: true,
};
export async function readInquiry(workspaceId, id, db = database()) {
  if (!uuid(id)) absent();
  const r = await db.inquiry.findFirst({
    where: { workspaceId, id },
    select: visible,
  });
  if (!r) absent();
  return { ...r, status: 'confirmed' };
}
export async function listInquiries(workspaceId, cursor) {
  let boundary;
  if (cursor) {
    try {
      const [stamp, id] = JSON.parse(
        Buffer.from(cursor, 'base64url').toString()
      );
      const updatedAt = new Date(stamp);
      if (!uuid(id) || !Number.isFinite(updatedAt.getTime())) invalid();
      boundary = [
        { updatedAt: { lt: updatedAt } },
        { updatedAt, id: { lt: id } },
      ];
    } catch {
      invalid();
    }
  }
  const rows = await database().inquiry.findMany({
    where: { workspaceId, OR: boundary },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: 21,
    select: {
      id: true,
      version: true,
      updatedAt: true,
      customer: { select: { name: true } },
      product: { select: { name: true } },
    },
  });
  const items = rows.slice(0, 20),
    last = items.at(-1);
  return {
    items,
    nextCursor:
      rows.length === 21
        ? Buffer.from(JSON.stringify([last.updatedAt, last.id])).toString(
            'base64url'
          )
        : null,
  };
}
export async function createInquiry(workspaceId, submitKey, body) {
  const { customerId, productId } = body;
  if (
    !uuid(customerId) ||
    !uuid(productId) ||
    !submitKey?.trim() ||
    submitKey.length > 128
  )
    invalid();
  const data = {
    customerId,
    productId,
    fields: fieldsOf(body.fields),
    risks: notes(body.risks),
    followUpItems: notes(body.followUpItems),
  };
  const digest = createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex');
  return database().$transaction(async (db) => {
    const where = { workspaceId_submitKey: { workspaceId, submitKey } };
    const existing = await db.inquiry.findUnique({ where });
    let created = false;
    if (!existing) {
      const customer = await db.customer.findFirst({
        where: { id: customerId, workspaceId },
        select: { id: true },
      });
      const product = await db.product.findFirst({
        where: { id: productId, workspaceId, archivedAt: null },
        select: { id: true },
      });
      if (!customer || !product) absent();
      const inserted = await db.inquiry.createMany({
        data: [{ workspaceId, submitKey, digest, ...data }],
        skipDuplicates: true,
      });
      created = inserted.count === 1;
    }
    const r = existing ?? (await db.inquiry.findUniqueOrThrow({ where }));
    if (r.digest !== digest) conflict();
    return { created, record: await readInquiry(workspaceId, r.id, db) };
  });
}
export async function updateInquiry(workspaceId, id, body) {
  if (!Number.isSafeInteger(body.version) || body.version < 1) invalid();
  return database().$transaction(async (db) => {
    const current = await readInquiry(workspaceId, id, db);
    const fields = { ...current.fields, ...fieldsOf(body.fields, true) };
    const { count } = await db.inquiry.updateMany({
      where: { workspaceId, id, version: body.version },
      data: {
        fields,
        version: { increment: 1 },
        ...(body.risks !== undefined ? { risks: notes(body.risks) } : {}),
        ...(body.followUpItems !== undefined
          ? { followUpItems: notes(body.followUpItems) }
          : {}),
      },
    });
    if (count !== 1) conflict();
    return readInquiry(workspaceId, id, db);
  });
}
export async function platformDefaults(workspaceId, id) {
  const r = await readInquiry(workspaceId, id),
    defaults = quoteDefaults(r);
  const product = await database().product.findFirst({
    where: { id: r.productId, workspaceId },
    include: { company: { select: { id: true } } },
  });
  if (!product) absent();
  const unitMatches =
    !!defaults.unit &&
    product.unit.trim().toLowerCase() === defaults.unit.trim().toLowerCase();
  const unitPrice =
    unitMatches && product.unitPrice != null
      ? product.unitPrice.toFixed(2)
      : null;
  const out = {
    ...defaults,
    companyId: product.company.id,
    catalogUnit: product.unit,
    unitPrice,
    currency: unitPrice ? product.currency : null,
  };
  out.missingFields = [
    'quantity',
    'unit',
    'companyId',
    'unitPrice',
    'currency',
  ].filter((k) => out[k] == null);
  return out;
}
