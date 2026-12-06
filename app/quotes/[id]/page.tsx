import { redirect } from "next/navigation";
import { session } from "../../../lib/api";

// 报价为单页应用（/quotes）；/quotes/{id} 保留深链入口，透传 open 参数到单页。
export default async function QuoteDetail({ params }: { params: Promise<{ id: string }> }) {
  const current = await session();
  if (!current) redirect("/login");
  const { id } = await params;
  redirect(`/quotes?open=${encodeURIComponent(id)}`);
}
