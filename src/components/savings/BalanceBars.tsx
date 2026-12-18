"use client";

import type { Bucket } from "@/lib/aggregate";
import { formatAmount, toNumber, type AssetFormat } from "@/lib/amount";

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthYearFmt = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Dec 15", "Week of Dec 8", "December 2026". */
export function bucketTitle(b: Bucket): string {
  if (b.grain === "day") return fullFmt.format(new Date(b.start));
  if (b.grain === "week") return `Week of ${dayFmt.format(new Date(b.start))}`;
  return monthYearFmt.format(new Date(b.start));
}

function tick(b: Bucket): string {
  return b.grain === "month" ? monthFmt.format(new Date(b.start)) : dayFmt.format(new Date(b.start));
}

export function hasIn(b: Bucket): boolean {
  return b.deposited + b.received > BigInt(0);
}
export function hasOut(b: Bucket): boolean {
  return b.withdrawn + b.sent > BigInt(0);
}

/**
 * Balance per day (or week, or month) as bars on a zero baseline. Each bar is a button:
 * tapping it selects the bucket, and the screen above shows its balance, what it earned
 * and what came in or went out. A filled dot over a bar marks money added, a ring money
 * taken out.
 */
export function BalanceBars({
  buckets,
  asset,
  selected,
  onSelect,
}: {
  buckets: Bucket[];
  asset: AssetFormat;
  selected: number | null;
  onSelect: (i: number | null) => void;
}) {
  const values = buckets.map((b) => toNumber(b.balance, asset.decimals));
  const max = Math.max(...values, 0);
  const n = buckets.length;
  const labelIdx = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1];
  const gap = n > 20 ? "gap-[2px]" : n > 10 ? "gap-1" : "gap-2";
  return (
    <div>
      <div className={`flex h-[168px] items-end ${gap}`} role="group" aria-label="Balance by period">
        {buckets.map((b, i) => {
          const v = values[i];
          const pct = max > 0 ? Math.max((v / max) * 100, v > 0 ? 2 : 0) : 0;
          const isSel = selected === i;
          const dim = selected !== null && !isSel;
          const parts = [
            `${bucketTitle(b)}: balance ${formatAmount(b.balance, asset)}`,
            b.active ? `earned ${formatAmount(b.earned, asset)}` : "no balance yet",
          ];
          if (b.deposited > BigInt(0)) parts.push(`added ${formatAmount(b.deposited, asset)}`);
          if (b.withdrawn > BigInt(0)) parts.push(`withdrew ${formatAmount(b.withdrawn, asset)}`);
          return (
            <button
              key={b.start}
              type="button"
              aria-pressed={isSel}
              aria-label={parts.join(", ")}
              onClick={() => onSelect(isSel ? null : i)}
              className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span aria-hidden className="mb-1 flex h-3.5 flex-col items-center justify-end gap-0.5">
                {hasIn(b) ? <span className="block h-[7px] w-[7px] rounded-full bg-positive" /> : null}
                {hasOut(b) ? <span className="block h-[7px] w-[7px] rounded-full border-[1.5px] border-ink bg-surface" /> : null}
              </span>
              {b.active && v > 0 ? (
                <span
                  aria-hidden
                  className={`block w-full max-w-[34px] rounded-t-[5px] rounded-b-[2px] transition-colors ${
                    isSel ? "bg-primary" : dim ? "bg-primary/25" : "bg-primary/55 group-hover:bg-primary/75"
                  }`}
                  style={{ height: `calc(${pct}% - 18px)`, minHeight: 3 }}
                />
              ) : (
                <span aria-hidden className="block h-[3px] w-full max-w-[34px] rounded-full bg-line" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted tabular" aria-hidden>
        {labelIdx.map((i) => (
          <span key={i}>{i === n - 1 && buckets[i]?.grain === "day" ? "Today" : buckets[i] ? tick(buckets[i]) : ""}</span>
        ))}
      </div>
    </div>
  );
}
