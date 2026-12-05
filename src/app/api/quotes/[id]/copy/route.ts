import { errorResponse, ok } from "@/lib/quotes/http";
import { copyQuote } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 已确认报价不可就地改：复制为新草稿，沿用原快照 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return ok({ quote: await copyQuote(id) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
