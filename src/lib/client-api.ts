/**
 * Browser-side calls. Everything goes to this app's own routes; the DeFindex API is
 * reached only through /api/defindex/*, which adds the key on the server.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfterSeconds: number | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let code = `HTTP_${res.status}`;
  let message = `Request failed with ${res.status}`;
  try {
    const body = (await res.json()) as { code?: unknown; message?: unknown; error?: unknown };
    if (typeof body.code === "string") code = body.code;
    if (typeof body.message === "string") message = body.message;
    else if (Array.isArray(body.message)) message = body.message.join("; ");
    else if (typeof body.error === "string") message = body.error;
  } catch {
    // not JSON; keep the generic message
  }
  const retry = Number.parseInt(res.headers.get("retry-after") ?? "", 10);
  return new ApiError(message, res.status, code, Number.isFinite(retry) ? retry : null);
}

export async function appFetch<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as T;
}

/** The proxy URL for an API path and query, as the browser calls it. */
export function proxyUrl(path: string, query?: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) qs.set(k, v);
  const s = qs.toString();
  return `/api/defindex${path}${s ? `?${s}` : ""}`;
}

/** GET on the DeFindex API through the proxy. `path` starts with "/". */
export function dfGet<T>(path: string, query?: Record<string, string | undefined>): Promise<T> {
  return appFetch<T>(proxyUrl(path, query));
}
