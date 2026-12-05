import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "报价 · GlobalBridge AI",
  description: "比赛 MVP 报价页面（初版）：单行报价、金额计算、草稿与确认。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
