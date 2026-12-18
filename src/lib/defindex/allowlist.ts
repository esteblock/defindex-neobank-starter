/**
 * What the proxy (`src/app/api/defindex/[...path]/route.ts`) lets through to the DeFindex
 * API. Pure, so it is unit tested.
 *
 * Only GET, only the read endpoints this page uses, only their known query parameters with
 * checked values. Vault and user addresses in the path are StrKey-checked. `network` is
 * always `mainnet`, set here and never taken from the caller. Everything else (deposit,
 * withdraw and send builders, admin routes, unknown parameters) is refused before the
 * API key is used.
 */

import { isContractAddress, isUserAddress } from "@/lib/strkey";

export const NETWORK = "mainnet";

type Check = (value: string) => boolean;

const oneOf =
  (...values: string[]): Check =>
  (v) =>
    values.includes(v);

const intBetween =
  (min: number, max: number): Check =>
  (v) => {
    if (!/^\d{1,12}$/.test(v)) return false;
    const n = Number(v);
    return n >= min && n <= max;
  };

/** Non-negative integer amount in stroops (up to 30 digits). */
const stroops: Check = (v) => /^\d{1,30}$/.test(v);

export type RouteId =
  | "vault"
  | "vault-apy"
  | "vault-history"
  | "vault-fees-history"
  | "vault-fees-status"
  | "vault-risk"
  | "vault-active-users"
  | "vault-depositors"
  | "vault-balance"
  | "account"
  | "account-events";

interface Route {
  id: RouteId;
  pattern: RegExp;
  params: Record<string, Check>;
  required?: string[];
  /** Same answer for every visitor (cached and shared on the server). */
  shared: boolean;
}

const C = "(?<vault>C[A-Z2-7]{55})";
const U = "(?<user>[GC][A-Z2-7]{55})";
const PERIOD = oneOf("7d", "30d", "90d", "1y", "all");
const INTERVAL = oneOf("daily", "weekly", "monthly");

const ROUTES: Route[] = [
  { id: "vault", pattern: new RegExp(`^vault/${C}$`), params: {}, shared: true },
  { id: "vault-apy", pattern: new RegExp(`^vault/${C}/apy$`), params: {}, shared: true },
  {
    id: "vault-history",
    pattern: new RegExp(`^vault/${C}/history$`),
    params: { period: PERIOD, interval: INTERVAL },
    shared: true,
  },
  {
    id: "vault-fees-history",
    pattern: new RegExp(`^vault/${C}/fees/history$`),
    params: { period: PERIOD, interval: INTERVAL },
    shared: true,
  },
  { id: "vault-fees-status", pattern: new RegExp(`^vault/${C}/fees/status$`), params: {}, shared: true },
  { id: "vault-risk", pattern: new RegExp(`^vault/${C}/risk$`), params: {}, shared: true },
  {
    id: "vault-active-users",
    pattern: new RegExp(`^vault/${C}/active-users$`),
    params: { period: oneOf("7d", "30d", "90d"), interval: oneOf("daily") },
    shared: true,
  },
  {
    id: "vault-depositors",
    pattern: new RegExp(`^vault/${C}/depositors$`),
    params: {
      limit: intBetween(1, 100),
      offset: intBetween(0, 1_000_000),
      sortBy: oneOf("balance", "lastActivityAt", "totalDeposited"),
      sortOrder: oneOf("asc", "desc"),
      status: oneOf("active", "idle", "inactive"),
      minBalance: stroops,
      idleThresholdDays: intBetween(1, 365),
    },
    shared: true,
  },
  {
    id: "vault-balance",
    pattern: new RegExp(`^vault/${C}/balance$`),
    params: { from: isUserAddress },
    required: ["from"],
    shared: false,
  },
  {
    id: "account",
    pattern: new RegExp(`^account/${U}/vault/${C}$`),
    params: { interval: INTERVAL, includeEvents: oneOf("true", "false") },
    shared: false,
  },
  {
    id: "account-events",
    pattern: new RegExp(`^account/${U}/vault/${C}/events$`),
    params: {
      limit: intBetween(1, 200),
      offset: intBetween(0, 1_000_000),
      eventType: oneOf("deposit", "withdraw", "transfer_in", "transfer_out"),
    },
    shared: false,
  },
];

export type ProxyDecision =
  | { ok: true; route: RouteId; path: string; query: URLSearchParams; shared: boolean }
  | { ok: false; status: number; code: string; message: string };

const deny = (status: number, code: string, message: string): ProxyDecision => ({ ok: false, status, code, message });

/** Decides whether a browser request may reach the API, and with which exact query. */
export function decideProxy(method: string, segments: string[], search: URLSearchParams): ProxyDecision {
  if (method !== "GET") {
    return deny(405, "METHOD_NOT_ALLOWED", `${method} is not allowed: this app only reads data`);
  }
  const path = segments.join("/");
  let route: Route | undefined;
  let match: RegExpMatchArray | null = null;
  for (const r of ROUTES) {
    match = path.match(r.pattern);
    if (match) {
      route = r;
      break;
    }
  }
  if (!route || !match) return deny(404, "ROUTE_NOT_ALLOWED", `GET /${path} is not exposed by this app`);

  const vault = match.groups?.vault;
  if (vault !== undefined && !isContractAddress(vault)) {
    return deny(400, "INVALID_VAULT", "The vault is not a valid contract address");
  }
  const user = match.groups?.user;
  if (user !== undefined && !isUserAddress(user)) {
    return deny(400, "INVALID_USER", "The user is not a valid Stellar address");
  }

  const query = new URLSearchParams();
  for (const [key, value] of search) {
    if (key === "network") continue; // always ours
    const check = route.params[key];
    if (!check) return deny(400, "PARAM_NOT_ALLOWED", `Query parameter '${key}' is not allowed here`);
    if (query.has(key)) return deny(400, "PARAM_REPEATED", `Query parameter '${key}' appears twice`);
    if (!check(value)) return deny(400, "INVALID_PARAM", `Invalid value for '${key}'`);
    query.set(key, value);
  }
  for (const key of route.required ?? []) {
    if (!query.has(key)) return deny(400, "PARAM_REQUIRED", `Query parameter '${key}' is required`);
  }
  query.set("network", NETWORK);
  query.sort();
  return { ok: true, route: route.id, path: `/${path}`, query, shared: route.shared };
}

/**
 * The depositors endpoint lists every holder's address. This page only shows aggregates,
 * and a public deployment should not hand out a vault's full holder list on its key, so
 * the proxy blanks `walletAddress` before the answer reaches the browser.
 */
export function redactDepositors(body: string): string {
  try {
    const parsed = JSON.parse(body) as { depositors?: unknown };
    if (!Array.isArray(parsed.depositors)) return body;
    parsed.depositors = parsed.depositors.map((d) =>
      d && typeof d === "object" ? { ...(d as Record<string, unknown>), walletAddress: null } : d,
    );
    return JSON.stringify(parsed);
  } catch {
    return body;
  }
}
