/**
 * Client-side aggregation of GET /account/{user}/vault/{vault}?interval=daily&includeEvents=true.
 *
 * The page fetches every daily point once and cuts and groups them here, so each week or
 * month shows the balance at its close. Pure functions over bigint stroops; tested.
 *
 * Days are UTC, like the API's points (stamped 00:00 UTC, carrying that day's closing or
 * current value).
 */

import { toBigInt } from "./amount";

export const DAY_MS = 86_400_000;

/** A daily point as the API returns it (only the fields used here). */
export interface AccountPoint {
  timestamp: string;
  positionValue: string;
  netDeposits: string;
  interestEarned: string;
  interestEarnedPeriod: string;
  events?: { type: string; assets?: { amount: string | number }[] }[];
}

export interface Day {
  /** 00:00 UTC of the day. */
  t: number;
  /** Position value at the end of the day (today: now). */
  balance: bigint;
  netDeposits: bigint;
  /** What the day earned (interestEarnedPeriod, rounding dust removed). */
  earned: bigint;
  deposited: bigint;
  withdrawn: bigint;
  received: bigint;
  sent: bigint;
  /** False for padding days before the first deposit. */
  active: boolean;
}

/**
 * The API reports a few stroops of interest (either sign) on days with a deposit. Below
 * 0.0001 of the asset (1,000 stroops at 7 decimals) it is treated as zero.
 */
export const DUST = BigInt(1_000);
export function noDust(v: bigint): bigint {
  return (v < BigInt(0) ? -v : v) < DUST ? BigInt(0) : v;
}

export function utcDayStart(t: number): number {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Monday 00:00 UTC of the week of `t`. */
export function utcWeekStart(t: number): number {
  const day = utcDayStart(t);
  const dow = (new Date(day).getUTCDay() + 6) % 7; // Monday = 0
  return day - dow * DAY_MS;
}

export function utcMonthStart(t: number): number {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

function addMonths(t: number, n: number): number {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
}

const ZERO = BigInt(0);

/**
 * One record per UTC day from the first point to today. Days the API skipped carry the
 * previous balance forward and earn nothing. Flows come from each point's `events`.
 */
export function toDays(points: AccountPoint[], nowMs: number): Day[] {
  const byDay = new Map<number, AccountPoint>();
  for (const p of points) {
    const t = Date.parse(p.timestamp);
    if (Number.isFinite(t)) byDay.set(utcDayStart(t), p); // last point of a day wins
  }
  if (byDay.size === 0) return [];
  const first = Math.min(...byDay.keys());
  const last = Math.max(utcDayStart(nowMs), ...byDay.keys());
  const days: Day[] = [];
  let balance = ZERO;
  let netDeposits = ZERO;
  for (let t = first; t <= last; t += DAY_MS) {
    const p = byDay.get(t);
    let earned = ZERO;
    let deposited = ZERO;
    let withdrawn = ZERO;
    let received = ZERO;
    let sent = ZERO;
    if (p) {
      balance = toBigInt(p.positionValue);
      netDeposits = toBigInt(p.netDeposits);
      earned = noDust(toBigInt(p.interestEarnedPeriod));
      for (const e of p.events ?? []) {
        const amount = (e.assets ?? []).reduce((s, a) => s + toBigInt(a.amount), ZERO);
        if (e.type === "deposit") deposited += amount;
        else if (e.type === "withdraw") withdrawn += amount;
        else if (e.type === "transfer_in") received += amount;
        else if (e.type === "transfer_out") sent += amount;
      }
    }
    days.push({ t, balance, netDeposits, earned, deposited, withdrawn, received, sent, active: true });
  }
  return days;
}

export type Range = "1W" | "1M" | "1Y" | "ALL";
export type Grain = "day" | "week" | "month";

export interface Bucket {
  /** Start of the bucket (00:00 UTC). */
  start: number;
  /** Last day in the bucket that has data, or the bucket start. */
  end: number;
  grain: Grain;
  /** Balance at the close of the bucket (the last day in it). */
  balance: bigint;
  earned: bigint;
  deposited: bigint;
  withdrawn: bigint;
  received: bigint;
  sent: bigint;
  /** False when the position did not exist yet in this bucket. */
  active: boolean;
}

/** Grain used for "All": days up to ~6 weeks, weeks up to a year, then months. */
export function grainForSpan(days: number): Grain {
  if (days <= 45) return "day";
  if (days <= 366) return "week";
  return "month";
}

function emptyBucket(start: number, grain: Grain): Bucket {
  return {
    start,
    end: start,
    grain,
    balance: ZERO,
    earned: ZERO,
    deposited: ZERO,
    withdrawn: ZERO,
    received: ZERO,
    sent: ZERO,
    active: false,
  };
}

/**
 * Buckets for a range tab. 1W: the last 7 days. 1M: the last 30 days. 1Y: the last 12
 * calendar months. ALL: from the first day, at `grainForSpan`. Fixed windows are padded
 * with inactive buckets before the first deposit, so a young position shows its real age.
 */
export function bucketize(days: Day[], range: Range, nowMs: number): Bucket[] {
  const today = utcDayStart(nowMs);
  let grain: Grain;
  let starts: number[];
  if (range === "1W" || range === "1M") {
    grain = "day";
    const n = range === "1W" ? 7 : 30;
    starts = Array.from({ length: n }, (_, i) => today - (n - 1 - i) * DAY_MS);
  } else if (range === "1Y") {
    grain = "month";
    const m0 = utcMonthStart(today);
    starts = Array.from({ length: 12 }, (_, i) => addMonths(m0, i - 11));
  } else {
    if (days.length === 0) return [];
    const first = days[0].t;
    grain = grainForSpan((today - first) / DAY_MS + 1);
    const step = (t: number) => (grain === "day" ? t + DAY_MS : grain === "week" ? t + 7 * DAY_MS : addMonths(t, 1));
    const align = grain === "day" ? first : grain === "week" ? utcWeekStart(first) : utcMonthStart(first);
    starts = [];
    for (let t = align; t <= today; t = step(t)) starts.push(t);
  }

  const buckets = starts.map((s) => emptyBucket(s, grain));
  const index = (t: number): number => {
    // starts are sorted; find the last start <= t
    let lo = 0;
    let hi = starts.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] <= t) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return found;
  };
  const windowEnd = grain === "month" ? addMonths(starts[starts.length - 1], 1) : grain === "week" ? starts[starts.length - 1] + 7 * DAY_MS : starts[starts.length - 1] + DAY_MS;
  for (const d of days) {
    if (d.t < starts[0] || d.t >= windowEnd) continue;
    const i = index(d.t);
    if (i < 0) continue;
    const b = buckets[i];
    b.balance = d.balance; // days are in order: the last one is the close
    b.end = d.t;
    b.earned += d.earned;
    b.deposited += d.deposited;
    b.withdrawn += d.withdrawn;
    b.received += d.received;
    b.sent += d.sent;
    b.active = true;
  }
  return buckets;
}

/** What the window of a range earned (the sum of its buckets). */
export function earnedIn(buckets: Bucket[]): bigint {
  return buckets.reduce((s, b) => s + b.earned, ZERO);
}

/** Start of the window a range covers, for the live estimate on top of the API's sum. */
export function rangeStart(range: Range, days: Day[], nowMs: number): number {
  const today = utcDayStart(nowMs);
  if (range === "1W") return today - 6 * DAY_MS;
  if (range === "1M") return today - 29 * DAY_MS;
  if (range === "1Y") return addMonths(utcMonthStart(today), -11);
  return days[0]?.t ?? today;
}

// ---------------------------------------------------------------------------------------
// Future: projection at the vault's APY.

export interface Simulation {
  /** What is already there (the user's balance), in whole units. */
  start: number;
  /** Contribution in whole units. */
  amount: number;
  mode: "once" | "monthly";
  years: number;
}

export interface ProjectionPoint {
  /** Months from now. */
  month: number;
  /** Everything put in so far (start + contributions). */
  contributed: number;
  /** Projected value minus contributed. */
  earned: number;
  total: number;
}

/**
 * Monthly compounding at the APY (APY is already the compounded yearly rate, so the
 * monthly rate is (1 + APY)^(1/12) - 1). A one-time amount goes in now; a monthly amount
 * goes in at the end of each month. Points: every month for a 1-year horizon, else every
 * year. Includes month 0 (now).
 */
export function project(sim: Simulation, apyPercent: number): ProjectionPoint[] {
  const months = Math.max(1, Math.round(sim.years * 12));
  const r = Math.pow(1 + Math.max(apyPercent, -99) / 100, 1 / 12) - 1;
  let value = sim.start + (sim.mode === "once" ? sim.amount : 0);
  let contributed = value;
  const every = months <= 12 ? 1 : 12;
  const out: ProjectionPoint[] = [{ month: 0, contributed, earned: 0, total: value }];
  for (let m = 1; m <= months; m++) {
    value = value * (1 + r);
    if (sim.mode === "monthly") {
      value += sim.amount;
      contributed += sim.amount;
    }
    if (m % every === 0 || m === months) {
      out.push({ month: m, contributed, earned: Math.max(0, value - contributed), total: value });
    }
  }
  return out;
}
