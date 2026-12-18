import "server-only";
import { cacheLife } from "next/cache";
import { serverConfig } from "@/config/server";

/**
 * Shared cache for vault-level reads (the same answer for every visitor): vault info, APY,
 * history, fees, risk, active users, depositor aggregates. One API call per minute per URL
 * serves every visitor, which keeps one API key usable for a public page. `use cache: remote` stores entries in the platform's shared cache handler
 * when the host provides one; without one, Next falls back to its in-memory cache,
 * which is per server instance (still one call per minute per warm instance).
 *
 * A 429 is retried twice on the server first (waiting what Retry-After asks, at most 3 s).
 * A 200 is kept for a minute. Anything else (a 429, a 5xx, a 400) is kept for one
 * second only, so errors pass through with their real status and are retried soon.
 * Errors are returned, not thrown: production builds replace the message of an error
 * thrown inside a cached function.
 */

export interface SharedResult {
  status: number;
  body: string;
  contentType: string;
  latencyMs: number;
  retryAfter: string | null;
  rateLimitRemaining: string | null;
  fetchedAt: number;
}

// The key is read inside, never passed in: arguments become part of the cache key.
export async function sharedGet(url: string, timeoutMs: number): Promise<SharedResult> {
  "use cache: remote";
  const started = performance.now();
  let res: Response;
  let body: string;
  const call = () =>
    fetch(url, {
      headers: { Authorization: `Bearer ${serverConfig().apiKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  try {
    res = await call();
    // A cold page asks for a dozen vault-level answers at once and the key's token bucket can
    // run dry. Wait what the API asks (at most 3 s) and try again, twice, before passing a 429 on.
    for (let attempt = 0; res.status === 429 && attempt < 2; attempt++) {
      const wait = Number.parseFloat(res.headers.get("retry-after") ?? "1");
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, Math.min(Number.isFinite(wait) ? wait : 1, 3) * 1000));
      res = await call();
    }
    body = await res.text();
  } catch (err) {
    // Network failure or timeout: answer like the proxy would, cached for a second.
    cacheLife({ stale: 0, revalidate: 1, expire: 1 });
    const timeout = err instanceof Error && err.name === "TimeoutError";
    const status = timeout ? 504 : 502;
    const code = timeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNREACHABLE";
    return {
      status,
      body: JSON.stringify({ code, message: "DeFindex API did not answer", status }),
      contentType: "application/json",
      latencyMs: Math.round(performance.now() - started),
      retryAfter: null,
      rateLimitRemaining: null,
      fetchedAt: Date.now(),
    };
  }
  if (res.status === 200) {
    cacheLife({ stale: 30, revalidate: 60, expire: 600 });
  } else {
    cacheLife({ stale: 0, revalidate: 1, expire: 1 });
  }
  return {
    status: res.status,
    body,
    contentType: res.headers.get("content-type") ?? "application/json",
    latencyMs: Math.round(performance.now() - started),
    retryAfter: res.headers.get("retry-after"),
    rateLimitRemaining: res.headers.get("x-ratelimit-remaining"),
    fetchedAt: Date.now(),
  };
}
