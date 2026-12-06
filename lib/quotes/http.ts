import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string>,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorResponse(error: unknown): NextResponse {
  const requestId = randomUUID();
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        code: error.code,
        message: error.message,
        requestId,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        ...(error.details ? { latest: error.details } : {}),
      },
      { status: error.status },
    );
  }
  console.error("[api] unhandled", error);
  return NextResponse.json({ code: "INTERNAL", message: "Internal error", requestId }, { status: 500 });
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}
