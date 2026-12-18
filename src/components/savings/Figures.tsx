"use client";

import type { AssetFormat } from "@/lib/amount";

/** Float (whole units) to an exact-looking digit string with `decimals` places, truncated. */
function digits(value: number, decimals: number): { sign: string; whole: string; frac: string } {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const fixed = abs.toFixed(decimals + 2); // extra digits, then truncate (never round up)
  const [w, f = ""] = fixed.split(".");
  return {
    sign,
    whole: Number(w).toLocaleString("en-US"),
    frac: f.slice(0, decimals),
  };
}

/**
 * The hero balance: whole units large, cents a step smaller, the remaining decimals small
 * and muted, so the digits that tick read as motion, not as noise.
 */
export function BigBalance({ value, asset, label }: { value: number; asset: AssetFormat; label?: string }) {
  const { sign, whole, frac } = digits(value, asset.decimals);
  const cents = frac.slice(0, 2);
  const extra = frac.slice(2);
  return (
    <span className="tabular font-display inline-flex items-baseline font-bold text-ink" aria-label={label}>
      <span className="text-[44px] leading-none sm:text-[52px]">
        {sign}
        {asset.prefix}
        {whole}
      </span>
      <span className="text-[28px] leading-none sm:text-[32px]">.{cents}</span>
      {extra ? <span className="ml-0.5 text-[17px] leading-none font-semibold text-muted sm:text-[19px]">{extra}</span> : null}
      {!asset.prefix && asset.symbol ? (
        <span className="ml-2 text-base leading-none font-medium text-muted">{asset.symbol}</span>
      ) : null}
    </span>
  );
}

/** "+$22.9173338": an amount with every decimal of the asset, cents in ink, the rest muted. */
export function FineAmount({ value, asset, signed = true }: { value: number; asset: AssetFormat; signed?: boolean }) {
  const { sign, whole, frac } = digits(value, asset.decimals);
  const plus = signed && !sign && value > 0 ? "+" : "";
  return (
    <span className="tabular">
      {sign || plus}
      {asset.prefix}
      {whole}.{frac.slice(0, 2)}
      <span className="text-muted">{frac.slice(2)}</span>
      {!asset.prefix && asset.symbol ? ` ${asset.symbol}` : ""}
    </span>
  );
}
