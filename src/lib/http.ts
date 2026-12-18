import "server-only";
import { NextResponse } from "next/server";
import type { AppError } from "@/lib/defindex/types";

export function appError(status: number, code: string, message: string) {
  return NextResponse.json<AppError>({ code, message, status }, { status, headers: { "Cache-Control": "no-store" } });
}

export function apiKeyMissing() {
  return appError(
    503,
    "API_KEY_NOT_CONFIGURED",
    "This deployment has no DeFindex API key. Set DEFINDEX_API_KEY on the server and redeploy.",
  );
}
