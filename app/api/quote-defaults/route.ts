import { errorResponse, ok } from "@/lib/quotes/http";
import { getDefaults } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 报价专属预填端点（返回 D 的 DefaultsDTO：客户/产品/卖家/当前价 + 建议数量）。
 *
 * 说明：平台 C 模块已在 /api/inquiries/<id>/quote-defaults 提供询盘预填（C 结构），
 * 报价工作台需要的是含演示客户/产品/卖家/价格的 DefaultsDTO，两者结构不同，
 * 故单列此端点，避免覆盖或破坏 C 的询盘预填。
 */
export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("inquiryId") ?? "";
    return ok(await getDefaults(id));
  } catch (error) {
    return errorResponse(error);
  }
}
