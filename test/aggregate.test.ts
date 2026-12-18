import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  type AccountPoint,
  bucketize,
  earnedIn,
  grainForSpan,
  project,
  rangeStart,
  toDays,
  utcWeekStart,
} from "@/lib/aggregate";

const U = 10_000_000; // one unit in stroops
const s = (units: number) => String(Math.round(units * U));
const day = (iso: string) => Date.parse(`${iso}T00:00:00.000Z`);

function point(iso: string, balance: number, net: number, earnedTotal: number, earnedDay: number, events: AccountPoint["events"] = []): AccountPoint {
  return {
    timestamp: `${iso}T00:00:00.000Z`,
    positionValue: s(balance),
    netDeposits: s(net),
    interestEarned: s(earnedTotal),
    interestEarnedPeriod: s(earnedDay),
    events,
  };
}

const deposit = (units: number) => ({ type: "deposit", assets: [{ amount: Math.round(units * U) }] });
const withdraw = (units: number) => ({ type: "withdraw", assets: [{ amount: s(units) }] });

// A position opened on Dec 1, a deposit on Dec 3, a skipped day (Dec 5), a withdrawal on Dec 6.
const points: AccountPoint[] = [
  point("2026-12-01", 100, 100, 0, 0, [deposit(100)]),
  point("2026-12-02", 100.02, 100, 0.02, 0.02),
  point("2026-12-03", 150.05, 150, 0.05, 0.03, [deposit(50)]),
  point("2026-12-04", 150.1, 150, 0.1, 0.05),
  point("2026-12-06", 130.2, 130, 0.2, 0.1, [withdraw(20)]),
];
const NOW = Date.parse("2026-12-07T15:00:00.000Z");

describe("toDays", () => {
  const days = toDays(points, NOW);

  it("has one record per UTC day up to today, gaps carried forward", () => {
    expect(days.map((d) => new Date(d.t).toISOString().slice(0, 10))).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
    const dec5 = days[4];
    expect(dec5.balance).toBe(BigInt(s(150.1)));
    expect(dec5.earned).toBe(BigInt(0));
    expect(days[6].balance).toBe(BigInt(s(130.2)));
  });

  it("reads flows from the point events, numbers and strings alike", () => {
    expect(days[0].deposited).toBe(BigInt(s(100)));
    expect(days[2].deposited).toBe(BigInt(s(50)));
    expect(days[5].withdrawn).toBe(BigInt(s(20)));
    expect(days[1].deposited + days[1].withdrawn).toBe(BigInt(0));
  });

  it("drops interest dust", () => {
    const d = toDays([{ ...point("2026-12-01", 1, 1, 0, 0), interestEarnedPeriod: "-3" }], day("2026-12-01"));
    expect(d[0].earned).toBe(BigInt(0));
  });

  it("is empty without points", () => {
    expect(toDays([], NOW)).toEqual([]);
  });
});

describe("bucketize", () => {
  const days = toDays(points, NOW);

  it("1W is the last 7 days, padded before the first deposit", () => {
    const b = bucketize(days, "1W", NOW);
    expect(b).toHaveLength(7);
    expect(b[0].start).toBe(day("2026-12-01"));
    expect(b[6].start).toBe(day("2026-12-07"));
    expect(b.every((x) => x.active)).toBe(true);
    expect(earnedIn(b)).toBe(BigInt(s(0.2)));
  });

  it("1M pads 30 days with inactive buckets", () => {
    const b = bucketize(days, "1M", NOW);
    expect(b).toHaveLength(30);
    expect(b.filter((x) => x.active)).toHaveLength(7);
    expect(b[0].active).toBe(false);
    expect(b[0].balance).toBe(BigInt(0));
  });

  it("1Y closes each month at its last day, never at the value after a transaction", () => {
    const b = bucketize(days, "1Y", NOW);
    expect(b).toHaveLength(12);
    const dec = b[11];
    expect(new Date(dec.start).toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(dec.balance).toBe(BigInt(s(130.2)));
    expect(dec.deposited).toBe(BigInt(s(150)));
    expect(dec.withdrawn).toBe(BigInt(s(20)));
    expect(dec.earned).toBe(BigInt(s(0.2)));
    expect(b.slice(0, 11).every((x) => !x.active)).toBe(true);
  });

  it("ALL starts at the first day and picks its grain by age", () => {
    const b = bucketize(days, "ALL", NOW);
    expect(b[0].start).toBe(day("2026-12-01"));
    expect(b).toHaveLength(7);
    expect(grainForSpan(30)).toBe("day");
    expect(grainForSpan(200)).toBe("week");
    expect(grainForSpan(800)).toBe("month");
  });

  it("ALL in weeks starts on a Monday and sums each week", () => {
    const long: AccountPoint[] = [];
    for (let i = 0; i < 100; i++) {
      const iso = new Date(day("2026-01-01") + i * DAY_MS).toISOString().slice(0, 10);
      long.push(point(iso, 100 + i, 100, i, 1));
    }
    const now = day("2026-04-10") + 3_600_000;
    const b = bucketize(toDays(long, now), "ALL", now);
    expect(b[0].grain).toBe("week");
    expect(b[0].start).toBe(utcWeekStart(day("2026-01-01")));
    expect(new Date(b[0].start).getUTCDay()).toBe(1);
    // Jan 1 2026 is a Thursday: the first week holds Thu-Sun, 4 days.
    expect(b[0].earned).toBe(BigInt(s(4)));
    expect(earnedIn(b)).toBe(BigInt(s(100)));
  });

  it("rangeStart matches the first bucket", () => {
    expect(rangeStart("1W", days, NOW)).toBe(bucketize(days, "1W", NOW)[0].start);
    expect(rangeStart("1Y", days, NOW)).toBe(bucketize(days, "1Y", NOW)[0].start);
    expect(rangeStart("ALL", days, NOW)).toBe(day("2026-12-01"));
  });
});

describe("project", () => {
  it("compounds a one-time amount at the APY", () => {
    const p = project({ start: 0, amount: 1000, mode: "once", years: 1 }, 5);
    expect(p).toHaveLength(13);
    expect(p[0]).toMatchObject({ month: 0, contributed: 1000, earned: 0 });
    expect(p[12].total).toBeCloseTo(1050, 6);
    expect(p[12].earned).toBeCloseTo(50, 6);
  });

  it("adds monthly contributions and reports yearly points past one year", () => {
    const p = project({ start: 100, amount: 10, mode: "monthly", years: 3 }, 0);
    expect(p.map((x) => x.month)).toEqual([0, 12, 24, 36]);
    expect(p[3].contributed).toBe(460);
    expect(p[3].earned).toBe(0);
  });

  it("never reports negative earnings", () => {
    const p = project({ start: 100, amount: 0, mode: "once", years: 1 }, -5);
    expect(p.every((x) => x.earned >= 0)).toBe(true);
  });
});
