"use client";

import { useState } from "react";
import { apyLabel, type ApySource } from "@/lib/headline-apy";
import { project, type ProjectionPoint, type Simulation } from "@/lib/aggregate";
import { formatPercent, money, type AssetFormat } from "@/lib/amount";
import { Button, Segmented } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/Sheet";
import { SERIES } from "@/components/charts/common";

export const HORIZONS = [1, 3, 5, 10] as const;
const C_IN = SERIES[0];
const C_EARN = SERIES[3];

function pointLabel(p: ProjectionPoint, monthly: boolean): string {
  if (p.month === 0) return "Now";
  return monthly ? `M${p.month}` : `Y${p.month / 12}`;
}

/** Stacked bars: what was put in at the bottom, projected earnings on top. */
export function ProjectionBars({ points, asset }: { points: ProjectionPoint[]; asset: AssetFormat }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.total), 0);
  const monthly = points.length > 1 && points[1].month === 1;
  const n = points.length;
  const shown = hover ?? n - 1;
  const p = points[shown];
  return (
    <div>
      <div className={`flex h-[168px] items-end ${n > 10 ? "gap-1" : "gap-2"}`} role="group" aria-label="Projected balance">
        {points.map((pt, i) => {
          const hIn = max > 0 ? (pt.contributed / max) * 100 : 0;
          const hEarn = max > 0 ? (pt.earned / max) * 100 : 0;
          const active = i === shown;
          return (
            <button
              key={pt.month}
              type="button"
              onClick={() => setHover(i === hover ? null : i)}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              aria-label={`${pointLabel(pt, monthly)}: put in ${money(pt.contributed, asset)}, earned ${money(pt.earned, asset)}, total ${money(pt.total, asset)}`}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                active ? "" : "opacity-75"
              }`}
            >
              {pt.earned > 0 ? (
                <span
                  aria-hidden
                  className="block w-full max-w-[34px] rounded-t-[5px]"
                  style={{ height: `${hEarn}%`, minHeight: 2, background: C_EARN, marginBottom: 2 }}
                />
              ) : null}
              <span
                aria-hidden
                className={`block w-full max-w-[34px] rounded-b-[2px] ${pt.earned > 0 ? "" : "rounded-t-[5px]"}`}
                style={{ height: `${hIn}%`, minHeight: pt.contributed > 0 ? 3 : 0, background: C_IN }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted tabular" aria-hidden>
        <span>Now</span>
        <span>{pointLabel(points[n - 1], monthly)}</span>
      </div>
      {p ? (
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
          <div>
            <dt className="flex items-center gap-1.5 text-muted">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: C_IN }} />
              Put in
            </dt>
            <dd className="tabular font-medium text-ink">{money(p.contributed, asset)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-muted">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: C_EARN }} />
              Earned
            </dt>
            <dd className="tabular font-medium text-positive">{money(p.earned, asset)}</dd>
          </div>
          <div>
            <dt className="text-muted">{p.month === 0 ? "Now" : monthly ? `Month ${p.month}` : `Year ${p.month / 12}`}</dt>
            <dd className="tabular font-medium text-ink">{money(p.total, asset)}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}

export function useProjection(sim: Simulation, apy: number | null) {
  return project(sim, apy ?? 0);
}

const MODES = ["One-time", "Monthly"] as const;
const HORIZON_LABELS = ["1 year", "3 years", "5 years", "10 years"] as const;

/** "Edit simulation": one-time or monthly amount, whether to start from the balance, horizon. */
export function SimulationSheet({
  open,
  onClose,
  sim,
  balance,
  apy,
  apySource,
  asset,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  sim: Simulation;
  balance: number;
  apy: number | null;
  apySource: ApySource | null;
  asset: AssetFormat;
  onApply: (sim: Simulation) => void;
}) {
  const [mode, setMode] = useState<(typeof MODES)[number]>(sim.mode === "once" ? "One-time" : "Monthly");
  const [amount, setAmount] = useState(String(sim.amount));
  const [years, setYears] = useState<(typeof HORIZON_LABELS)[number]>(
    HORIZON_LABELS[Math.max(0, HORIZONS.indexOf(sim.years as (typeof HORIZONS)[number]))],
  );
  const [useBalance, setUseBalance] = useState(sim.start > 0 || balance === 0 ? sim.start > 0 : false);
  const parsed = Number(amount.replace(/,/g, ""));
  const valid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1e12;
  return (
    <Sheet open={open} onClose={onClose} title="Edit simulation">
      <div className="flex flex-col gap-5">
        <div>
          <div className="mb-1.5 text-sm font-medium text-ink">Contribution</div>
          <Segmented label="Contribution type" options={MODES} value={mode} onChange={setMode} />
        </div>
        <div>
          <label htmlFor="sim-amount" className="mb-1.5 block text-sm font-medium text-ink">
            {mode === "Monthly" ? "Amount every month" : "Amount added now"}
          </label>
          <div className="flex min-h-12 items-center rounded-2xl border border-line bg-surface px-4 focus-within:outline-2 focus-within:outline-ink">
            {asset.prefix ? <span className="text-muted">{asset.prefix}</span> : null}
            <input
              id="sim-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular w-full bg-transparent px-1 text-[15px] text-ink outline-none"
            />
            {!asset.prefix && asset.symbol ? <span className="text-muted">{asset.symbol}</span> : null}
          </div>
          {!valid ? <p className="mt-1.5 text-[13px] text-danger">Enter an amount of zero or more.</p> : null}
        </div>
        {balance > 0 ? (
          <label className="flex items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={useBalance}
              onChange={(e) => setUseBalance(e.target.checked)}
              className="h-5 w-5 accent-[var(--brand-primary)]"
            />
            Start from the current balance ({money(balance, asset)})
          </label>
        ) : null}
        <div>
          <div className="mb-1.5 text-sm font-medium text-ink">Horizon</div>
          <Segmented label="Horizon" options={HORIZON_LABELS} value={years} onChange={setYears} />
        </div>
        <p className="text-[13px] leading-relaxed text-muted">
          Uses the vault&apos;s {apyLabel(apySource)}, {formatPercent(apy)}, for the whole period, compounded monthly. Real
          yield changes over time and is not guaranteed.
        </p>
        <Button
          disabled={!valid}
          onClick={() => {
            onApply({
              mode: mode === "Monthly" ? "monthly" : "once",
              amount: parsed,
              start: useBalance ? balance : 0,
              years: HORIZONS[HORIZON_LABELS.indexOf(years)],
            });
            onClose();
          }}
        >
          Update projection
        </Button>
      </div>
    </Sheet>
  );
}
