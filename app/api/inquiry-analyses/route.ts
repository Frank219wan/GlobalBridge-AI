import {reserveCall} from '../../../lib/inquiry-quota';
import { sameOrigin, session } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
import { createAnalysisPost } from '../../../modules/inquiry/handler.mjs';
import { InquiryError } from '../../../modules/inquiry/model.mjs';

export const maxDuration = 30;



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
  reserveCall,
});
