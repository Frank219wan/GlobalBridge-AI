import { errorResponse, ok } from "@/lib/quotes/http";
import { getDefaults } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 预填：路由只负责取参，取数与合并都在 service.getDefaults(inquiryId)。
 *
 * - 演示询盘 ID 或不传 → 本地常量（既有演示与冒烟测试不受影响）
 * - C 的 UUID → 服务端代取 C；C 未启动时 502 INQUIRY_UNAVAILABLE
 * - 非法 ID / 未知 UUID → 404 INQUIRY_NOT_FOUND
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return ok(await getDefaults(id));
  } catch (error) {
    return errorResponse(error);
  }
}
