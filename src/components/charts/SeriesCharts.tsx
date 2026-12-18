"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AXIS_TICK,
  DataTable,
  EmptyChart,
  GRID_STROKE,
  LegendRow,
  TooltipBox,
  fmtDay,
  fmtFullDay,
  series,
} from "./common";

export interface Point {
  t: number;
  v: number;
}

const H = 180;

/**
 * Half the spacing between points, so the first and last bars of a bar chart on a time axis sit
 * inside the plot instead of half over the y axis.
 */
function halfStep(ts: number[]): number {
  if (ts.length < 2) return 12 * 3_600_000;
  let step = Infinity;
  for (let i = 1; i < ts.length; i++) step = Math.min(step, Math.abs(ts[i] - ts[i - 1]) || Infinity);
  return Number.isFinite(step) ? step / 2 : 12 * 3_600_000;
}

function xAxis(pad = 0) {
  return (
    <XAxis
      dataKey="t"
      type="number"
      scale="time"
      domain={pad ? [(min: number) => min - pad, (max: number) => max + pad] : ["dataMin", "dataMax"]}
      tickFormatter={fmtDay}
      tick={AXIS_TICK}
      axisLine={false}
      tickLine={false}
      minTickGap={32}
    />
  );
}

type Domain = [number | "auto", number | "auto"];

/**
 * Bars always include zero (a bar's length is its value). Negatives smaller than 1% of
 * the largest bar (a -1 stroop rounding "gain") are not worth half the plot, so the
 * axis then starts at zero and keeps recharts' round ticks.
 */
function barDomain(values: number[]): { domain: Domain; overflow: boolean } {
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  if (min < 0 && Math.abs(min) >= max * 0.01) return { domain: ["auto", "auto"], overflow: false };
  return { domain: [0, "auto"], overflow: true };
}

function yAxis(format: (v: number) => string, width = 58, bars?: { domain: Domain; overflow: boolean }) {
  return (
    <YAxis
      tickFormatter={format}
      tick={AXIS_TICK}
      axisLine={false}
      tickLine={false}
      width={width}
      tickCount={4}
      domain={bars ? bars.domain : ["auto", "auto"]}
      allowDataOverflow={bars?.overflow ?? false}
    />
  );
}

/** One series over time, as a line or a filled area. */
export function TimeSeries({
  data,
  label,
  format,
  axisFormat,
  kind = "line",
  colorIndex = 0,
  emptyText = "Not enough history yet.",
  stepped = false,
}: {
  data: Point[];
  label: string;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  kind?: "line" | "area";
  colorIndex?: number;
  emptyText?: string;
  stepped?: boolean;
}) {
  const gid = useId();
  const color = series(colorIndex);
  if (data.length < 2) return <EmptyChart height={H}>{emptyText}</EmptyChart>;
  const tooltip = (
    <Tooltip
      cursor={{ stroke: "var(--brand-muted)", strokeDasharray: "3 3" }}
      content={({ active, payload }) => {
        const p = payload?.[0]?.payload as Point | undefined;
        if (!active || !p) return null;
        return <TooltipBox title={fmtFullDay(p.t)} rows={[{ label, value: format(p.v), color }]} />;
      }}
    />
  );
  const curve = stepped ? "stepAfter" : "linear";
  return (
    <>
      <div role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height={H}>
          {kind === "area" ? (
            <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              {xAxis()}
              {yAxis(axisFormat ?? format)}
              {tooltip}
              <Area
                type={curve}
                dataKey="v"
                stroke={color}
                strokeWidth={2}
                fill={`url(#${gid})`}
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: "var(--brand-surface)", strokeWidth: 2, fill: color }}
              />
            </AreaChart>
          ) : (
            <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              {xAxis()}
              {yAxis(axisFormat ?? format)}
              {tooltip}
              <Line
                type={curve}
                dataKey="v"
                stroke={color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: "var(--brand-surface)", strokeWidth: 2, fill: color }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <DataTable columns={["Date", label]} rows={data.map((p) => [fmtFullDay(p.t), format(p.v)])} />
    </>
  );
}

/** One series as bars (per-day amounts). */
export function BarSeries({
  data,
  label,
  format,
  axisFormat,
  colorIndex = 0,
  emptyText = "No activity in this range.",
}: {
  data: Point[];
  label: string;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  colorIndex?: number;
  emptyText?: string;
}) {
  const color = series(colorIndex);
  if (data.length === 0 || data.every((d) => d.v === 0)) return <EmptyChart height={H}>{emptyText}</EmptyChart>;
  return (
    <>
      <div role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            {xAxis(halfStep(data.map((d) => d.t)))}
            {yAxis(axisFormat ?? format, 58, barDomain(data.map((d) => d.v)))}
            <ReferenceLine y={0} stroke="var(--brand-line)" />
            <Tooltip
              cursor={{ fill: "var(--brand-sunken)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Point | undefined;
                if (!active || !p) return null;
                return <TooltipBox title={fmtFullDay(p.t)} rows={[{ label, value: format(p.v), color }]} />;
              }}
            />
            <Bar dataKey="v" fill={color} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable columns={["Date", label]} rows={data.map((p) => [fmtFullDay(p.t), format(p.v)])} />
    </>
  );
}

/** Two to four series over time on one axis (same unit), with a legend. */
export function MultiLine({
  data,
  lines,
  format,
  axisFormat,
  stepped = false,
}: {
  data: (Record<string, number> & { t: number })[];
  lines: { key: string; label: string; colorIndex: number; dashed?: boolean }[];
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  stepped?: boolean;
}) {
  if (data.length < 2) return <EmptyChart height={H}>Not enough history yet.</EmptyChart>;
  return (
    <>
      <div role="img" aria-label={lines.map((l) => l.label).join(" and ")}>
        <ResponsiveContainer width="100%" height={H}>
          <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            {xAxis()}
            {yAxis(axisFormat ?? format)}
            <Tooltip
              cursor={{ stroke: "var(--brand-muted)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (Record<string, number> & { t: number }) | undefined;
                if (!active || !p) return null;
                return (
                  <TooltipBox
                    title={fmtFullDay(p.t)}
                    rows={lines.map((l) => ({ label: l.label, value: format(p[l.key]), color: series(l.colorIndex), dashed: l.dashed }))}
                  />
                );
              }}
            />
            {lines.map((l) => (
              <Line
                key={l.key}
                type={stepped ? "stepAfter" : "linear"}
                dataKey={l.key}
                stroke={series(l.colorIndex)}
                strokeWidth={2}
                strokeDasharray={l.dashed ? "5 4" : undefined}
                dot={false}
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: "var(--brand-surface)", strokeWidth: 2, fill: series(l.colorIndex) }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <LegendRow items={lines.map((l) => ({ label: l.label, color: series(l.colorIndex), dashed: l.dashed }))} />
      <DataTable
        columns={["Date", ...lines.map((l) => l.label)]}
        rows={data.map((p) => [fmtFullDay(p.t), ...lines.map((l) => format(p[l.key]))])}
      />
    </>
  );
}

export interface FlowPoint {
  t: number;
  inflow: number;
  outflow: number;
}

/** Diverging bars: inflows up, outflows down, on one zero baseline. */
export function FlowsChart({
  data,
  inLabel,
  outLabel,
  format,
  axisFormat,
}: {
  data: FlowPoint[];
  inLabel: string;
  outLabel: string;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
}) {
  const cIn = series(0);
  const cOut = series(1);
  if (data.every((d) => d.inflow === 0 && d.outflow === 0)) {
    return <EmptyChart height={H}>No deposits or withdrawals in this range.</EmptyChart>;
  }
  const rows = data.map((d) => ({ t: d.t, inflow: d.inflow, outflow: -d.outflow }));
  return (
    <>
      <div role="img" aria-label={`${inLabel} and ${outLabel}`}>
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={rows} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            {xAxis(halfStep(rows.map((r) => r.t)))}
            {yAxis(axisFormat ?? format, 58, barDomain(rows.flatMap((d) => [d.inflow, d.outflow])))}
            <ReferenceLine y={0} stroke="var(--brand-muted)" />
            <Tooltip
              cursor={{ fill: "var(--brand-sunken)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { t: number; inflow: number; outflow: number } | undefined;
                if (!active || !p) return null;
                return (
                  <TooltipBox
                    title={fmtFullDay(p.t)}
                    rows={[
                      { label: inLabel, value: format(p.inflow), color: cIn },
                      { label: outLabel, value: format(-p.outflow), color: cOut },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="inflow" stackId="flow" fill={cIn} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="outflow" stackId="flow" fill={cOut} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <LegendRow
        items={[
          { label: `${inLabel} (up)`, color: cIn },
          { label: `${outLabel} (down)`, color: cOut },
        ]}
      />
      <DataTable
        columns={["Date", inLabel, outLabel]}
        rows={data.map((d) => [fmtFullDay(d.t), format(d.inflow), format(d.outflow)])}
      />
    </>
  );
}

export interface Slice {
  name: string;
  value: number;
}

/** Allocation donut. At most four named slices in fixed colour order; the rest fold into Other. */
export function AllocationDonut({ slices, format }: { slices: Slice[]; format: (v: number) => string }) {
  const sorted = [...slices].filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const head = sorted.slice(0, 3);
  const rest = sorted.slice(3);
  const all = rest.length ? [...head, { name: "Other", value: rest.reduce((s, r) => s + r.value, 0) }] : head;
  const total = all.reduce((s, r) => s + r.value, 0);
  if (total === 0) return <EmptyChart height={160}>Nothing allocated right now.</EmptyChart>;
  const data = all.map((s, i) => ({ ...s, fill: series(i) }));
  return (
    <div className="flex items-center gap-4">
      <div role="img" aria-label="Allocation by strategy" className="h-[150px] w-[150px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={46}
              outerRadius={70}
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="var(--brand-surface)"
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (Slice & { fill: string }) | undefined;
                if (!active || !p) return null;
                return (
                  <TooltipBox
                    title={p.name}
                    rows={[
                      { label: "Amount", value: format(p.value), color: p.fill },
                      { label: "Share", value: `${((p.value / total) * 100).toFixed(1)}%` },
                    ]}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-0 flex-1 space-y-2 text-sm">
        {data.map((s) => (
          <li key={s.name} className="flex items-start gap-2">
            <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.fill }} />
            <span className="min-w-0 flex-1 text-ink">{s.name}</span>
            <span className="tabular text-muted">{((s.value / total) * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
