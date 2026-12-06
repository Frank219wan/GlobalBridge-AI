import type { Metadata } from "next";
import QuoteWorkbench from "@/components/quotes/QuoteWorkbench";
import "./quotes.css";

export const metadata: Metadata = {
  title: "报价 · GlobalBridge AI",
};

export default function QuotesPage() {
  return <QuoteWorkbench />;
}
