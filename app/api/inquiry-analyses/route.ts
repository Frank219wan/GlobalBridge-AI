import { sameOrigin, session } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
import { createAnalysisPost } from '../../../modules/inquiry/handler.mjs';
import { InquiryError } from '../../../modules/inquiry/model.mjs';

export const maxDuration = 30;

const dailyLimit = 20;

export const POST = createAnalysisPost({
  async getWorkspace(request: Request) {
    try {
      sameOrigin(request);
    } catch {
      throw new InquiryError(403, 'ORIGIN', '请求来源无效');
    }
    return (await session())?.account.workspace.id ?? null;
  },
  async hasReferences({ workspaceId, customerId, productId }: {
    workspaceId: string;
    customerId: string;
    productId: string;
  }) {
    const db = database();
    const [customer, product] = await Promise.all([
      db.customer.findFirst({ where: { id: customerId, workspaceId }, select: { id: true } }),
      db.product.findFirst({ where: { id: productId, workspaceId, archivedAt: null }, select: { id: true } }),
    ]);
    return Boolean(customer && product);
  },
  async reserveCall(workspaceId: string) {
    const day = new Date().toISOString().slice(0, 10);
    const updated = await database().$executeRaw`
      INSERT INTO inquiry_quotas (workspace_id, day, calls)
      VALUES (${workspaceId}::uuid, ${day}::date, 1)
      ON CONFLICT (workspace_id, day) DO UPDATE
      SET calls = inquiry_quotas.calls + 1
      WHERE inquiry_quotas.calls < ${dailyLimit}
    `;
    return updated === 1;
  },
});
