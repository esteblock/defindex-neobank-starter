import { describe, expect, it } from "vitest";
import { pickHeadlineApy, vaultAgeMs } from "@/lib/headline-apy";
import type { VaultHistory } from "@/lib/defindex/types";

const NOW = Date.parse("2026-12-18T12:00:00.000Z");
const DAY = 24 * 3_600_000;

function history(opts: { seven?: number | null; days?: number; firstDaysAgo?: number }): VaultHistory {
  return {
    vaultAddress: "C",
    network: "mainnet",
    period: "all",
    interval: "daily",
    metrics: {
      ...(opts.seven === undefined ? {} : { period7d: { apy: opts.seven, ppsChange: 0.15 } }),
      ...(opts.days === undefined ? {} : { fullPeriod: { days: opts.days, totalReturn: 0, annualizedReturn: 0, totalGains: "0", totalFees: "0" } }),
    },
    data:
      opts.firstDaysAgo === undefined
        ? []
        : [{ timestamp: new Date(NOW - opts.firstDaysAgo * DAY).toISOString(), vaultPPS: 1, totalSupply: "0", totalManagedFunds: "0", periodDeposits: "0", periodWithdrawals: "0" }],
  } as unknown as VaultHistory;
}

describe("pickHeadlineApy", () => {
  it("uses the 7-day APY from the share price when the vault has 7 days of history", () => {
    expect(pickHeadlineApy(history({ seven: 8.12, days: 9 }), { apy: 8 }, NOW)).toEqual({ value: 8.12, source: "7d" });
  });

  it("keeps a 7-day value of zero or below: it is a real reading, not a missing one", () => {
    expect(pickHeadlineApy(history({ seven: 0, days: 30 }), { apy: 5 }, NOW)).toEqual({ value: 0, source: "7d" });
    expect(pickHeadlineApy(history({ seven: -1.5, days: 30 }), { apy: 5 }, NOW)).toEqual({ value: -1.5, source: "7d" });
  });

  it("falls back to /apy when the vault is younger than 7 days", () => {
    expect(pickHeadlineApy(history({ seven: 40, days: 3 }), { apy: 7.5 }, NOW)).toEqual({ value: 7.5, source: "api" });
  });

  it("measures age from the first daily point when fullPeriod is missing", () => {
    expect(pickHeadlineApy(history({ seven: 6, firstDaysAgo: 8 }), { apy: 7 }, NOW).source).toBe("7d");
    expect(pickHeadlineApy(history({ seven: 6, firstDaysAgo: 2 }), { apy: 7 }, NOW).source).toBe("api");
  });

  it("falls back to /apy when the 7-day metric is missing or null", () => {
    expect(pickHeadlineApy(history({ days: 20 }), { apy: 6.6 }, NOW)).toEqual({ value: 6.6, source: "api" });
    expect(pickHeadlineApy(history({ seven: null, days: 20 }), { apy: 6.6 }, NOW)).toEqual({ value: 6.6, source: "api" });
  });

  it("falls back to /apy when the history call failed", () => {
    expect(pickHeadlineApy(undefined, { apy: 6.6 }, NOW)).toEqual({ value: 6.6, source: "api" });
  });

  it("returns nothing when neither source has a number", () => {
    expect(pickHeadlineApy(undefined, { apy: null }, NOW)).toEqual({ value: null, source: null });
    expect(pickHeadlineApy(history({ days: 2 }), undefined, NOW)).toEqual({ value: null, source: null });
  });
});

describe("vaultAgeMs", () => {
  it("prefers fullPeriod.days", () => {
    expect(vaultAgeMs(history({ days: 9, firstDaysAgo: 2 }), NOW)).toBe(9 * DAY);
  });
  it("returns null without any date", () => {
    expect(vaultAgeMs(history({}), NOW)).toBeNull();
  });
});
