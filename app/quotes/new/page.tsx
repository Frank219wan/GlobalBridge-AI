import { redirect } from "next/navigation";
import { session } from "../../../lib/api";

// 报价为单页应用（/quotes）；保留 /quotes/new 入口以兼容 E2E 契约路由。
export default async function NewQuote() {
  const current = await session();
  if (!current) redirect("/login");
  redirect("/quotes");
}
