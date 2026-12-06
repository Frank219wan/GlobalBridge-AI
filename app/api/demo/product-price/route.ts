import { z } from "zod";
import { ApiError, errorResponse, ok } from "@/lib/quotes/http";
import { getProductPrice, setProductPrice } from "@/lib/quotes/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  amount: z.string().max(20),
  currency: z.enum(["USD", "EUR"]),
});

export async function GET() {
  try {
    return ok(await getProductPrice());
  } catch (error) {
    return errorResponse(error);
  }
}

/** 演示工具：改产品当前价，用来验证历史报价快照不随改价变化 */
export async function PUT(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(422, "VALIDATION_ERROR", "请求体格式不正确");
    }
    return ok(await setProductPrice(parsed.data.amount, parsed.data.currency));
  } catch (error) {
    return errorResponse(error);
  }
}
