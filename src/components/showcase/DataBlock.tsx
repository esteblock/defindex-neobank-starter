"use client";

import { useState, type ReactNode } from "react";
import { downloadCsv, type Cell } from "@/lib/csv";
import { ErrorNote, Skeleton } from "@/components/ui/primitives";
import { explorerBase } from "@/config/brand";
import { shortAddress } from "@/lib/amount";

export interface BlockCall {
  /** e.g. "/vault/{vault}/history" */
  path: string;
  /** e.g. "period=all&interval=daily" (network is added by the proxy). */
  query?: string;
}

const JSON_LIMIT = 80_000;

function curlFor(call: BlockCall, vault: string, user: string | null): string {
  const path = call.path.replace("{vault}", vault).replace("{user}", user ?? "{user}");
  const query = [call.query, "network=mainnet"].filter(Boolean).join("&").replace("{user}", user ?? "{user}");
  return `curl -H "Authorization: Bearer $DEFINDEX_API_KEY" "https://api.defindex.io${path}?${query}"`;
}

/**
 * One block of the data section: a title, the exact call that returns it, the content, and
 * the raw JSON, a curl line and (where it is cheap) a CSV of the rows.
 */
export function DataBlock({
  id,
  title,
  calls,
  vault,
  user = null,
  intro,
  raw,
  csv,
  loading,
  error,
  wide = false,
  children,
}: {
  id?: string;
  title: string;
  calls: BlockCall[];
  vault: string;
  user?: string | null;
  intro?: ReactNode;
  raw?: unknown;
  csv?: { filename: string; columns: string[]; rows: () => Cell[][] };
  loading?: boolean;
  error?: unknown;
  wide?: boolean;
  children?: ReactNode;
}) {
  const [view, setView] = useState<"data" | "json">("data");
  const [copied, setCopied] = useState(false);
  const json = raw === undefined ? "" : JSON.stringify(raw, null, 2);
  const btn =
    "rounded-full border border-line px-3 py-1 text-[12px] font-medium text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-40";
  return (
    <section
      id={id}
      className={`min-w-0 scroll-mt-6 rounded-[24px] border border-line bg-surface p-4 sm:p-5 ${wide ? "md:col-span-2" : ""}`}
    >
      <header className="mb-3">
        <h3 className="font-display text-[17px] font-semibold text-ink">{title}</h3>
        <ul className="mt-1.5 flex flex-col gap-1">
          {calls.map((c) => (
            <li key={c.path + (c.query ?? "")} className="font-mono text-[11.5px] leading-snug break-all text-muted">
              <span className="font-medium text-primary">GET</span> {c.path}
              {c.query ? `?${c.query}` : ""}
            </li>
          ))}
        </ul>
        {intro ? <div className="mt-2 text-[13px] leading-relaxed text-muted">{intro}</div> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btn} aria-pressed={view === "json"} disabled={raw === undefined} onClick={() => setView(view === "json" ? "data" : "json")}>
            {view === "json" ? "Back to data" : "Raw JSON"}
          </button>
          {csv ? (
            <button
              type="button"
              className={btn}
              disabled={loading || raw === undefined}
              onClick={() => downloadCsv(csv.filename, csv.columns, csv.rows())}
            >
              Download CSV
            </button>
          ) : null}
          <button
            type="button"
            className={btn}
            onClick={() => {
              void navigator.clipboard?.writeText(calls.map((c) => curlFor(c, vault, user)).join("\n"));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy curl"}
          </button>
        </div>
      </header>
      {error ? (
        <ErrorNote error={error} what={title.toLowerCase()} />
      ) : loading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : view === "json" ? (
        <pre className="max-h-[420px] overflow-auto rounded-xl bg-sunken p-3 font-mono text-[11.5px] leading-relaxed text-ink">
          {json.length > JSON_LIMIT ? `${json.slice(0, JSON_LIMIT)}\n… truncated (${json.length.toLocaleString("en-US")} characters); use Copy curl for the full answer` : json}
        </pre>
      ) : (
        children
      )}
    </section>
  );
}

/** Label and value rows. */
export function Facts({ items }: { items: { label: ReactNode; value: ReactNode; hint?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {items.map((it, i) => (
        <div key={i} className="min-w-0">
          <dt className="text-[12px] text-muted">{it.label}</dt>
          <dd className="tabular mt-0.5 truncate text-[15px] font-medium text-ink">{it.value}</dd>
          {it.hint ? <dd className="text-[11.5px] text-muted">{it.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** A compact table that scrolls sideways on a phone. */
export function Table({
  columns,
  rows,
  align,
  hideOnPhone = [],
}: {
  columns: string[];
  rows: ReactNode[][];
  align?: ("left" | "right")[];
  /** Column indexes left out below the sm breakpoint, so the table fits a phone without scrolling. */
  hideOnPhone?: number[];
}) {
  const hide = (i: number) => (hideOnPhone.includes(i) ? "hidden sm:table-cell" : "");
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="tabular w-full text-left text-[13px]">
        <thead className="text-[12px] text-muted">
          <tr>
            {columns.map((c, i) => (
              <th key={c} className={`border-b border-line py-1.5 pr-3 font-medium ${align?.[i] === "right" ? "text-right" : ""} ${hide(i)}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/70 last:border-0">
              {r.map((cell, j) => (
                <td key={j} className={`py-2 pr-3 align-top text-ink ${align?.[j] === "right" ? "text-right" : ""} ${hide(j)}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A full address that links to the explorer; short on screen, full on hover and in the link. */
export function Addr({ address, full = false }: { address: string; full?: boolean }) {
  const kind = address.startsWith("C") ? "contract" : "account";
  return (
    <a
      href={`${explorerBase}/${kind}/${address}`}
      target="_blank"
      rel="noreferrer"
      title={address}
      className={`font-mono text-[12px] text-ink underline decoration-line underline-offset-2 hover:decoration-ink ${full ? "sm:break-all" : "whitespace-nowrap"}`}
    >
      {full ? (
        <>
          <span className="whitespace-nowrap sm:hidden">{shortAddress(address, 5)}</span>
          <span className="hidden sm:inline">{address}</span>
        </>
      ) : (
        shortAddress(address, 5)
      )}
    </a>
  );
}

/** Two-part horizontal bar (e.g. idle vs invested) with labels. */
export function SplitBar({ parts }: { parts: { label: string; value: number; text: string; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-sunken" role="img" aria-label={parts.map((p) => `${p.label} ${p.text}`).join(", ")}>
        {total > 0
          ? parts.map((p) => (p.value > 0 ? <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} /> : null))
          : null}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            <span className="text-muted">{p.label}</span>
            <span className="tabular font-medium text-ink">{p.text}</span>
            {total > 0 ? <span className="tabular text-muted">({((p.value / total) * 100).toFixed(1)}%)</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
