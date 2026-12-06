import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { session } from "../../lib/api";
import QuoteWorkbench from "@/components/quotes/QuoteWorkbench";
import "./quotes.css";

export const metadata: Metadata = {
  title: "报价 · GlobalBridge AI",
};

export default async function QuotesPage() {
  const current = await session();
  if (!current) redirect("/login");
  return <QuoteWorkbench />;
}
