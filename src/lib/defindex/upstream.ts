import "server-only";
import { API_BASE_URL, serverConfig } from "@/config/server";
import { sharedGet } from "./shared-cache";

/**
 * The only place that talks to api.defindex.io. Adds the API key, measures latency and
 * caches successful GETs so many visitors do not burn the key's rate limit:
 * - vault-level reads (the same for every visitor) go through `sharedGet`, a
 *   `use cache: remote` function kept 60 s and shared across server instances where the
 *   host provides a shared cache handler;
 * - per-user reads (balance, account, events) use a short per-instance Map.
 * The caller (the proxy) has already checked the route and built the query, including
 * `network=mainnet`.
 */

export class ApiKeyMissingError extends Error {
  constructor() {
    super("DEFINDEX_API_KEY is not configured on the server");
    this.name = "ApiKeyMissingError";
  }
}

export interface UpstreamResult {
  status: number;
  body: string;
  contentType: string;
  latencyMs: number;
  cache: "hit" | "miss";
  retryAfter: string | null;
}

const userCache = new Map<string, { expires: number; result: UpstreamResult }>();
const USER_TTL_MS = 15_000;
const MAX_ENTRIES = 500;

export async function getUpstream(path: string, query: URLSearchParams, shared: boolean): Promise<UpstreamResult> {
  const cfg = serverConfig();
  if (!cfg.apiKeyConfigured) throw new ApiKeyMissingError();
  const qs = query.toString();
  const url = `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;

  if (shared) {
    const asked = Date.now();
    const r = await sharedGet(url, 30_000);
    const hit = r.fetchedAt < asked;
    return {
      status: r.status,
      body: r.body,
      contentType: r.contentType,
      latencyMs: hit ? 0 : r.latencyMs,
      cache: hit ? "hit" : "miss",
      retryAfter: r.retryAfter,
    };
  }

  const cached = userCache.get(url);
  if (cached && cached.expires > Date.now()) return { ...cached.result, cache: "hit", latencyMs: 0 };

  const started = performance.now();
  const call = () =>
    fetch(url, {
      headers: { Authorization: `Bearer ${cfg.apiKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  // One key serves every visitor, so a 429 is usually someone else's burst. Wait what the
  // API asks (capped) and try again before the visitor sees an error.
  let res = await call();
  for (let attempt = 0; res.status === 429 && attempt < 2; attempt++) {
    const wait = Number.parseFloat(res.headers.get("retry-after") ?? "1");
    await new Promise((ok) => setTimeout(ok, Math.min(Number.isFinite(wait) ? wait : 1, 3) * 1000 + 150 * attempt));
    res = await call();
  }
  const result: UpstreamResult = {
    status: res.status,
    body: await res.text(),
    contentType: res.headers.get("content-type") ?? "application/json",
    latencyMs: Math.round(performance.now() - started),
    cache: "miss",
    retryAfter: res.headers.get("retry-after"),
  };
  if (res.status === 200) {
    if (userCache.size >= MAX_ENTRIES) userCache.clear();
    userCache.set(url, { expires: Date.now() + USER_TTL_MS, result });
  }
  return result;
}
