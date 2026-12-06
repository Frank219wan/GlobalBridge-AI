import { body, Failure, field, handle, sameOrigin, workspace } from "../../../../lib/api";
import { database } from "../../../../lib/db.mjs";

function assertPrice(input: Record<string, unknown>) {
  const unitPrice = field(input, "unitPrice");
  const currency = field(input, "currency");
  if (
    (unitPrice === null) !== (currency === null) ||
    (unitPrice && (!/^\d{1,14}(\.\d{1,2})?$/.test(unitPrice) || !/[1-9]/.test(unitPrice))) ||
    (currency && !/^[A-Z]{3}$/.test(currency))
  )
    throw new Failure(422, "INVALID", "单价和三位币种须同时填写；单价须大于零，最多两位小数", "unitPrice");
  return { unitPrice, currency };
}

export const PATCH = (r: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const workspaceId = await workspace();
    const { id } = await params;
    const input = await body(r);
    const version = input.version;
    if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1)
      throw new Failure(422, "INVALID", "请输入有效版本", "version");
    const { unitPrice, currency } = assertPrice(input);
    const existing = await database().product.findFirst({
      where: { id, workspaceId, archivedAt: null },
      select: { id: true },
    });
    if (!existing) throw new Failure(404, "NOT_FOUND", "产品不存在");
    const { count } = await database().product.updateMany({
      where: { id, workspaceId, version },
      data: {
        name: field(input, "name", true, 160)!,
        unit: field(input, "unit", true, 40)!,
        unitPrice,
        currency,
        modelNumber: field(input, "modelNumber"),
        specifications: field(input, "specifications"),
        introduction: field(input, "introduction"),
        version: { increment: 1 },
      },
    });
    if (count !== 1) throw new Failure(409, "VERSION_CONFLICT", "产品已变更，请刷新后重试");
    return database().product.findFirst({ where: { id, workspaceId } });
  });

export const DELETE = (r: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    sameOrigin(r);
    const workspaceId = await workspace();
    const { id } = await params;
    const { count } = await database().product.updateMany({
      where: { id, workspaceId, archivedAt: null },
      data: { archivedAt: new Date(), version: { increment: 1 } },
    });
    if (count !== 1) throw new Failure(404, "NOT_FOUND", "产品不存在或已归档");
    return { ok: true };
  });
