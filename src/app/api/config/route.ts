import { NextResponse, connection } from "next/server";
import { serverConfig } from "@/config/server";

/** Whether the deployment has its API key (a boolean only, never the key). */
export async function GET() {
  await connection(); // read the environment per request, never at build time
  const { apiKeyConfigured } = serverConfig();
  return NextResponse.json({ apiKeyConfigured }, { headers: { "Cache-Control": "no-store" } });
}
