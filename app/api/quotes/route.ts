import { createQuoteSchema } from "@/lib/quotes/dto";
import { ApiError, errorResponse, ok } from "@/lib/quotes/http";
import { createQuote, listQuotes } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? "20");
    const cursor = url.searchParams.get("cursor");
    return ok(await listQuotes(Number.isFinite(limit) ? limit : 20, cursor));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = createQuoteSchema.safeParse(raw);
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
    const key = request.headers.get("Idempotency-Key");
    const { quote, idempotentReplay } = await createQuote(
      parsed.data.input,
      parsed.data.targetStatus,
      key,
      { inquiryId: parsed.data.inquiryId, inquiryVersion: parsed.data.inquiryVersion },
    );
    return ok({ quote, idempotentReplay }, idempotentReplay ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
