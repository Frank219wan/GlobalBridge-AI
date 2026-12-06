import { updateQuoteSchema } from "@/lib/quotes/dto";
import { ApiError, errorResponse, ok } from "@/lib/quotes/http";
import { getQuote, updateQuote } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return ok({ quote: await getQuote(id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const raw = await request.json().catch(() => null);
    const parsed = updateQuoteSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        "请求体格式不正确",
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join(".") || "body", issue.code]),
        ),
      );
    }
    const { input, targetStatus, version } = parsed.data;
    return ok({ quote: await updateQuote(id, input, targetStatus, version) });
  } catch (error) {
    return errorResponse(error);
  }
}
