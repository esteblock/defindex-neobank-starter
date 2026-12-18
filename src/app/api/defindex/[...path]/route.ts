import { NextResponse, type NextRequest } from "next/server";
import { decideProxy, redactDepositors } from "@/lib/defindex/allowlist";
import { ApiKeyMissingError, getUpstream } from "@/lib/defindex/upstream";
import { apiKeyMissing, appError } from "@/lib/http";

/**
 * Read-only proxy from the browser to api.defindex.io. The browser never sees the API key:
 * it calls /api/defindex/<api path> and this handler adds the key on the server.
 *
 * What passes is decided by `decideProxy` (src/lib/defindex/allowlist.ts): GET only, only
 * the read endpoints the page uses, only their known query parameters, addresses
 * StrKey-checked, `network=mainnet` always. Anything else is refused before the key is
 * used, so nobody can build deposits, withdrawals or submissions through this deployment.
 */

async function handle(req: NextRequest, ctx: RouteContext<"/api/defindex/[...path]">) {
  const { path } = await ctx.params;
  const decision = decideProxy(req.method, path, req.nextUrl.searchParams);
  if (!decision.ok) {
    const res = appError(decision.status, decision.code, decision.message);
    if (decision.status === 405) res.headers.set("Allow", "GET");
    return res;
  }
  try {
    const r = await getUpstream(decision.path, decision.query, decision.shared);
    const body = decision.route === "vault-depositors" ? redactDepositors(r.body) : r.body;
    const headers: Record<string, string> = {
      "Content-Type": r.contentType,
      "Cache-Control": "no-store",
      "X-Upstream-Latency": String(r.latencyMs),
      "X-Upstream-Cache": r.cache,
    };
    if (r.retryAfter) headers["Retry-After"] = r.retryAfter;
    return new NextResponse(body, { status: r.status, headers });
  } catch (err) {
    if (err instanceof ApiKeyMissingError) return apiKeyMissing();
    const timeout = err instanceof Error && err.name === "TimeoutError";
    return appError(
      timeout ? 504 : 502,
      timeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNREACHABLE",
      "The DeFindex API did not answer",
    );
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
