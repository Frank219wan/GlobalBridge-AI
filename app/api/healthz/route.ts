import { NextResponse } from "next/server";
import { prisma } from "@/lib/quotes/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", db: "up", at: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "degraded", db: "down", at: new Date().toISOString() }, { status: 503 });
  }
}
