"use client";

import type { ReactNode } from "react";
import { setDevMode, useDevMode } from "@/lib/dev-mode";

/** Where a number comes from: the DeFindex call (or app route) and how it is computed. */
export interface DevInfo {
  /** One or more calls, e.g. "GET /vault/{vault}/balance?from={wallet} → underlyingBalance[0]". */
  endpoint: string | string[];
  /** How the app turns the response into what is on screen. */
  calc?: string;
}

/**
 * Wraps a number. Outside dev mode it renders the children and nothing else. In dev mode it
 * outlines them and shows `info` beside them on hover, focus or tap.
 */
export function DevHint({
  info,
  children,
  block = false,
  className = "",
}: {
  info?: DevInfo;
  children: ReactNode;
  /** Render as a block (a tile, a chart) instead of inline. */
  block?: boolean;
  className?: string;
}) {
  const dev = useDevMode();
  if (!dev || !info) return <>{children}</>;
  const Tag = block ? "div" : "span";
  const calls = Array.isArray(info.endpoint) ? info.endpoint : [info.endpoint];
  return (
    <Tag
      tabIndex={0}
      className={`group/dev relative rounded-md outline-1 outline-offset-2 outline-amber-500/80 outline-dashed focus:outline-solid ${
        block ? "block" : "inline-block"
      } ${className}`}
    >
      {children}
      <span
        role="tooltip"
        className="invisible absolute top-full left-0 z-50 mt-2 block w-72 max-w-[85vw] rounded-lg bg-[#1f2328] px-3 py-2.5 text-left text-[11.5px] leading-snug font-normal tracking-normal text-white opacity-0 shadow-xl transition-opacity group-hover/dev:visible group-hover/dev:opacity-100 group-focus/dev:visible group-focus/dev:opacity-100 sm:top-0 sm:left-full sm:mt-0 sm:ml-3"
      >
        {calls.map((c) => (
          <span key={c} className="block font-mono text-[11px] break-words text-amber-300">
            {c}
          </span>
        ))}
        {info.calc ? <span className="mt-1.5 block text-white/85">{info.calc}</span> : null}
      </span>
    </Tag>
  );
}

/** Small fixed pill while dev mode is on: says what it does and turns it off. */
export function DevBadge({ vault }: { vault: string | null }) {
  const dev = useDevMode();
  if (!dev) return null;
  return (
    <div className="fixed bottom-3 left-3 z-50 flex max-w-[90vw] items-center gap-2 rounded-full bg-[#1f2328] px-3 py-1.5 text-[11px] text-white shadow-lg">
      <span className="font-semibold text-amber-300">Dev mode</span>
      <span className="hidden text-white/75 sm:inline">
        hover a number · vault{" "}
        <span className="font-mono" title={vault ?? undefined}>
          {vault ? `${vault.slice(0, 4)}…${vault.slice(-4)}` : "none"}
        </span>
      </span>
      <button type="button" onClick={() => setDevMode(false)} className="rounded-full bg-white/15 px-2 py-0.5 hover:bg-white/25">
        Turn off
      </button>
    </div>
  );
}
