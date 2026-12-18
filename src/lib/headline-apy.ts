import type { VaultApy, VaultHistory } from "@/lib/defindex/types";

export const SEVEN_DAYS_MS = 7 * 24 * 3_600_000;

export type ApySource = "7d" | "api";

export interface HeadlineApy {
  /** Percent, net of fees; null when neither source has a number. */
  value: number | null;
  /** "7d": metrics.period7d.apy from /history. "api": /apy, the fallback. */
  source: ApySource | null;
}

/** Days of history behind the vault: fullPeriod.days, else the span of the daily points. */
export function vaultAgeMs(history: VaultHistory, nowMs: number): number | null {
  const days = history.metrics?.fullPeriod?.days;
  if (typeof days === "number" && Number.isFinite(days)) return days * 24 * 3_600_000;
  const first = history.data?.[0]?.timestamp;
  const t = first ? Date.parse(first) : Number.NaN;
  return Number.isFinite(t) ? nowMs - t : null;
}

/**
 * The APY the savings screen shows and projects with. The 7-day APY from the share price
 * (`/history` metrics.period7d.apy, unclamped, always the same window) when the vault has at
 * least 7 days of history; otherwise the API's `/apy`, whose window and display band are set
 * per vault.
 */
export function pickHeadlineApy(
  history: VaultHistory | null | undefined,
  api: VaultApy | null | undefined,
  nowMs: number,
): HeadlineApy {
  const seven = history?.metrics?.period7d?.apy;
  const age = history ? vaultAgeMs(history, nowMs) : null;
  if (typeof seven === "number" && Number.isFinite(seven) && age !== null && age >= SEVEN_DAYS_MS) {
    return { value: seven, source: "7d" };
  }
  const shown = api?.apy;
  if (typeof shown === "number" && Number.isFinite(shown)) return { value: shown, source: "api" };
  return { value: null, source: null };
}

/** The words next to the number: always say which APY it is. */
export function apyLabel(source: ApySource | null): string {
  return source === "7d" ? "7-day APY" : "APY";
}

/** Where the number comes from, for dev mode hints. */
export function apyEndpoint(source: ApySource | null): string {
  return source === "7d" ? "GET /vault/{vault}/history → metrics.period7d.apy" : "GET /vault/{vault}/apy → apy";
}

export const APY_EXPLAINED: Record<ApySource, string> = {
  "7d": "Annualized from the change in share price over the last 7 days, net of fees.",
  api: "The APY the DeFindex API reports for this vault, net of fees. Its window and display band are set per vault. The 7-day figure from the share price is not available yet, for example because the vault is younger than 7 days.",
};
