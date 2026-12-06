import { handle, workspace } from "../../../lib/api";
import { database } from "../../../lib/db.mjs";

// 报价为演示工作区（D 模块单演示工作区）
const QUOTE_WORKSPACE = "ws_demo_de";

export const GET = () =>
  handle(async () => {
    const workspaceId = await workspace();
    const db = database();
    const [company, products, customers, inquiries, quotes, savedReports] = await Promise.all([
      db.company.findUnique({ where: { workspaceId }, select: { name: true } }),
      db.product.count({ where: { workspaceId, archivedAt: null } }),
      db.customer.count({ where: { workspaceId } }),
      db.inquiry.count({ where: { workspaceId } }),
      db.quote.count({ where: { workspaceId: QUOTE_WORKSPACE } }),
      db.marketRun.count({ where: { workspaceId, savedAt: { not: null } } }),
    ]);
    return {
      workspace: { id: workspaceId },
      company: company ? { name: company.name } : null,
      counts: { products, customers, inquiries, quotes, savedReports },
    };
  });
