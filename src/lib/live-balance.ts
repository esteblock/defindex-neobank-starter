"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { toNumber } from "@/lib/amount";

/**
 * Live-ticking balance that never visibly goes backwards.
 *
 * The real value comes from GET /vault/{v}/balance (refetched every minute). Between
 * refreshes the display grows at the vault's current APY from the moment that real value
 * was first seen. Rules:
 *
 * - Same real value as before: keep ticking from when it was first seen (also across
 *   reloads, so reopening the app never shows a smaller number).
 * - Real value changed and is above the display: jump up to it and tick from there.
 * - Real value changed but is below the display (the strategies reported a bit less than
 *   the estimate): hold the display until the new estimate catches up.
 * - Shares changed (a deposit or a withdrawal): start over from the real value, which may
 *   be lower. That drop is real.
 * - The estimate never runs more than MAX_RUN_AHEAD_DAYS of yield ahead of the last real
 *   value; past that it holds and waits for the next real value.
 *
 * The anchor is stored per vault and user (`wl_live_<vault>_<user>`), so a reload never
 * shows a smaller number.
 */

const MAX_RUN_AHEAD_DAYS = 4;
const TICK_MS = 200;
export const YEAR_MS = 365 * 86_400_000;
const STORAGE_PREFIX = "wl_live_";

interface LiveSnapshot {
  value: number;
  /** When `value` was computed (ms). Lets callers split the tick by day or month. */
  at: number;
}

interface Anchor {
  shares: string;
  /** Last real value, in stroops. */
  real: string;
  /** When that real value was first seen. */
  since: number;
  /** Never display less than this (the last displayed value when the anchor moved). */
  floor: number;
}

function load(key: string): Anchor | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const a = JSON.parse(raw) as Anchor;
    return typeof a.shares === "string" && typeof a.real === "string" ? a : null;
  } catch {
    return null;
  }
}

function save(key: string, a: Anchor) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(a));
  } catch {
    // storage full or blocked: ticking still works for this visit
  }
}

class LiveBalanceStore {
  private anchor: Anchor | null = null;
  private apy = 0;
  private shown: number | null = null;
  private snap: LiveSnapshot | null = null;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastSave = 0;

  constructor(
    private readonly key: string,
    private readonly decimals: number,
  ) {}

  private estimate(now: number): number | null {
    const a = this.anchor;
    if (!a) return null;
    const real = toNumber(a.real, this.decimals);
    if (!(this.apy > 0)) return Math.max(a.floor, real);
    const growth = real * (this.apy / 100) * ((now - a.since) / YEAR_MS);
    const cap = real * (this.apy / 100) * (MAX_RUN_AHEAD_DAYS / 365);
    return Math.max(a.floor, real + Math.min(Math.max(growth, 0), cap));
  }

  update(real: string, shares: string, apy: number | null) {
    const now = Date.now();
    this.apy = apy ?? 0;
    const prev = this.anchor ?? load(this.key);
    if (!prev || prev.shares !== shares) {
      // First sight, or a deposit or withdrawal: the real value is the truth.
      this.anchor = { shares, real, since: now, floor: 0 };
    } else if (prev.real !== real) {
      // New real value: never show less than what is on screen now.
      this.anchor = prev;
      const onScreen = this.estimate(now) ?? 0;
      this.anchor = { shares, real, since: now, floor: onScreen };
    } else {
      this.anchor = prev;
    }
    save(this.key, this.anchor);
    this.recompute();
  }

  private recompute() {
    const now = Date.now();
    const next = this.estimate(now);
    if (next !== this.shown) {
      this.shown = next;
      this.snap = next === null ? null : { value: next, at: now };
      this.listeners.forEach((l) => l());
    }
    if (this.anchor && now - this.lastSave > 5_000 && next !== null) {
      // Persist what is on screen so a reload starts from at least this.
      this.lastSave = now;
      save(this.key, { ...this.anchor, floor: Math.max(this.anchor.floor, next) });
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (!this.timer) this.timer = setInterval(() => this.recompute(), TICK_MS);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };

  getSnapshot = () => this.snap;

  /**
   * Estimated yield the display has added since `t0` that the API has not reported yet.
   * It is what makes "Today" tick with the balance: the API's figure for the day plus this.
   * Counts from `t0` or from the last real value, whichever is later, and never from below
   * the last real value, so a real jump is not counted twice.
   */
  aheadSince(t0: number): number {
    const a = this.anchor;
    const s = this.snap;
    if (!a || !s) return 0;
    const real = toNumber(a.real, this.decimals);
    const base = t0 > a.since ? Math.max(real, this.estimate(t0) ?? real) : real;
    return Math.max(0, s.value - base);
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Returns the number to show in the hero. `live` is false when there is nothing to
 * tick with (no APY, no position, reduced motion), and the value is then the real one.
 * The store is created once per mount: callers remount it (a `key`) when the vault or the
 * address changes.
 */
export function useLiveBalance(
  vault: string,
  address: string,
  real: string | null,
  shares: string | null,
  apy: number | null,
  decimals: number,
): { value: number | null; live: boolean; at: number | null; aheadSince: (t0: number) => number } {
  const [store] = useState(
    () => new LiveBalanceStore(`${vault}_${address}`, decimals),
  );
  const [reduced] = useState(prefersReducedMotion);
  const live = !reduced && real !== null && shares !== null && apy !== null && apy > 0 && toNumber(real, decimals) > 0;

  useEffect(() => {
    if (live && real !== null && shares !== null) store.update(real, shares, apy);
  }, [store, live, real, shares, apy]);

  const ticking = useSyncExternalStore(store.subscribe, store.getSnapshot, () => null);
  if (!live) return { value: real !== null ? toNumber(real, decimals) : null, live: false, at: null, aheadSince: () => 0 };
  return {
    value: ticking?.value ?? toNumber(real, decimals),
    live: true,
    at: ticking?.at ?? null,
    aheadSince: (t0: number) => store.aheadSince(t0),
  };
}
