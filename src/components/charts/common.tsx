"use client";

import type { ReactNode } from "react";
import { DevHint, type DevInfo } from "@/components/ui/DevHint";

/**
 * Series colours in fixed order; colour follows the series, never its rank. Checked with a
 * palette validator on a white surface (lightness band, chroma floor, colour-blind
 * separation, contrast). Re-check before changing them.
 */
export const SERIES = ["#0089a0", "#f05a2c", "#7356d8", "#b07f00"];
export const series = (i: number) => SERIES[i % SERIES.length];

export const AXIS_TICK = { fill: "var(--brand-muted)", fontSize: 11 };
export const GRID_STROKE = "var(--brand-line)";

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export const fmtDay = (t: number) => dayFmt.format(new Date(t));
export const fmtFullDay = (t: number) => fullFmt.format(new Date(t));

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  dashed?: boolean;
}

/** Tooltip body: date on top, then one row per series with its swatch. Text stays in ink. */
export function TooltipBox({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-sm">
      <div className="mb-1 text-muted">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-ink">
          {r.color ? (
            <span
              aria-hidden
              className="inline-block h-0.5 w-3"
              style={{
                background: r.dashed ? "transparent" : r.color,
                borderTop: r.dashed ? `2px dashed ${r.color}` : undefined,
              }}
            />
          ) : null}
          <span className="text-muted">{r.label}</span>
          <span className="tabular ml-auto pl-3 font-medium">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function LegendRow({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block h-0 w-4"
            style={{ borderTop: `2px ${i.dashed ? "dashed" : "solid"} ${i.color}` }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  footer,
  dev,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  dev?: DevInfo;
}) {
  return (
    <figure className="rounded-2xl border border-line bg-surface p-4">
      <figcaption className="mb-3">
        <DevHint info={dev}>
          <div className="font-display text-[15px] font-semibold text-ink">{title}</div>
        </DevHint>
        {subtitle ? <div className="mt-0.5 text-xs text-muted">{subtitle}</div> : null}
      </figcaption>
      {children}
      {footer ? <div className="mt-2 text-xs text-muted">{footer}</div> : null}
    </figure>
  );
}

export function EmptyChart({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div
      className="flex items-center justify-center rounded-xl bg-sunken px-6 text-center text-sm text-muted"
      style={{ height }}
    >
      {children}
    </div>
  );
}

/** Accessible table fallback: the same numbers as the chart, behind a disclosure. */
export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-muted hover:text-ink">Show data table</summary>
      <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line">
        <table className="tabular w-full text-left">
          <thead className="sticky top-0 bg-sunken text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c} className="px-2 py-1 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line text-ink">
                {r.map((cell, j) => (
                  <td key={j} className="px-2 py-1">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
