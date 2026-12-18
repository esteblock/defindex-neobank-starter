/**
 * Amounts. The API speaks in the asset's smallest unit (stroops: 7 decimals for every
 * Stellar asset contract) as integer strings. Conversions use string and bigint
 * arithmetic, so large amounts never lose precision; charts use `toNumber`.
 *
 * The asset comes from the vault (GET /vault/{vault} → assets[0]), so formatting takes an
 * `AssetFormat` instead of reading global config: a dollar stablecoin reads "$1,234.56",
 * anything else "1,234.56 XLM".
 */

export interface AssetFormat {
  symbol: string;
  decimals: number;
  /** "$" or "€" for fiat stablecoins, "" to write the symbol after the number. */
  prefix: string;
}

export const DEFAULT_DECIMALS = 7;

export const NO_ASSET: AssetFormat = { symbol: "", decimals: DEFAULT_DECIMALS, prefix: "" };

/** Currency prefix for well-known fiat stablecoin symbols; "" for everything else. */
export function currencyPrefix(symbol: string): string {
  const s = symbol.trim().toUpperCase();
  if (/^(US[DT]|PYUSD|DAI)/.test(s)) return "$";
  if (/^EUR/.test(s)) return "€";
  return "";
}

export function assetFormat(symbol: string | null | undefined, decimals?: number | null): AssetFormat {
  const sym = (symbol ?? "").trim();
  const d = Number.isInteger(decimals) && (decimals as number) >= 0 && (decimals as number) <= 18 ? (decimals as number) : DEFAULT_DECIMALS;
  return { symbol: sym, decimals: d, prefix: currencyPrefix(sym) };
}

export function toBigInt(value: string | number | bigint | null | undefined): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") return Number.isFinite(value) ? BigInt(Math.trunc(value)) : BigInt(0);
  try {
    return BigInt((value ?? "0").trim() || "0");
  } catch {
    return BigInt(0);
  }
}

/** "15006344630" -> "1500.634463" (exact, trailing zeros trimmed). */
export function fromStroops(stroops: string | bigint | number, decimals = DEFAULT_DECIMALS): string {
  let s = toBigInt(stroops).toString();
  const negative = s.startsWith("-");
  if (negative) s = s.slice(1);
  if (decimals === 0) return `${negative ? "-" : ""}${s}`;
  s = s.padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals).replace(/^0+(?=\d)/, "");
  const frac = s.slice(s.length - decimals).replace(/0+$/, "");
  return `${negative && (whole !== "0" || frac) ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

/** Decimal user input -> stroops string; null for anything that is not a positive amount. */
export function toStroops(value: string, decimals = DEFAULT_DECIMALS): string | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (trimmed === "" || trimmed === "." || !/^\d*\.?\d*$/.test(trimmed)) return null;
  const [wholePart, fracPart = ""] = trimmed.split(".");
  const whole = wholePart === "" ? "0" : wholePart;
  const frac = (fracPart + "0".repeat(decimals)).slice(0, decimals);
  const stroops = (whole + frac).replace(/^0+/, "");
  return stroops === "" ? null : stroops;
}

export function toNumber(stroops: string | bigint | number | null | undefined, decimals = DEFAULT_DECIMALS): number {
  if (stroops === null || stroops === undefined) return 0;
  return Number(fromStroops(stroops, decimals));
}

const grouping = new Intl.NumberFormat("en-US");

function group(digits: string): string {
  return digits.length > 15 ? digits : grouping.format(BigInt(digits || "0"));
}

/**
 * Money split for big displays: { sign: "-", whole: "1,500", fraction: "6344630" }.
 * `fractionDigits` pads or cuts the fraction (cutting truncates, never rounds up).
 */
export function splitMoney(stroops: string | bigint | number | null | undefined, decimals: number, fractionDigits: number) {
  const exact = fromStroops(stroops ?? "0", decimals);
  const negative = exact.startsWith("-");
  const [whole, frac = ""] = (negative ? exact.slice(1) : exact).split(".");
  return {
    sign: negative ? "-" : "",
    whole: group(whole),
    fraction: (frac + "0".repeat(fractionDigits)).slice(0, fractionDigits),
  };
}

function wrap(asset: AssetFormat, sign: string, body: string): string {
  if (asset.prefix) return `${sign}${asset.prefix}${body}`;
  return `${sign}${body}${asset.symbol ? ` ${asset.symbol}` : ""}`;
}

/** "$1,500.63", "-$3.10", "+$0.12" (signed), or "1,500.63 XLM". */
export function formatMoney(
  stroops: string | bigint | number | null | undefined,
  asset: AssetFormat,
  opts: { fractionDigits?: number; signed?: boolean } = {},
): string {
  const v = toBigInt(stroops);
  const { sign, whole, fraction } = splitMoney(v, asset.decimals, opts.fractionDigits ?? 2);
  const body = `${whole}${fraction ? `.${fraction}` : ""}`;
  const plus = opts.signed && sign === "" && v > BigInt(0) ? "+" : "";
  return wrap(asset, sign || plus, body);
}

/**
 * Two decimals, and "<$0.01" for a non-zero amount that two decimals would show as zero.
 */
export function formatAmount(
  stroops: string | bigint | number | null | undefined,
  asset: AssetFormat,
  signed = false,
): string {
  const v = toBigInt(stroops);
  const cent = BigInt(10) ** BigInt(Math.max(0, asset.decimals - 2));
  const abs = v < BigInt(0) ? -v : v;
  if (abs > BigInt(0) && abs < cent) {
    const sign = v < BigInt(0) ? "-" : signed ? "+" : "";
    return asset.prefix ? `${sign}<${asset.prefix}0.01` : `${sign}<0.01${asset.symbol ? ` ${asset.symbol}` : ""}`;
  }
  return formatMoney(v, asset, { fractionDigits: 2, signed });
}

/** Whole units (a float, for charts) as money with two decimals. */
export function money(v: number, asset: AssetFormat): string {
  const abs = Math.abs(v);
  if (abs > 0 && abs < 0.005) {
    const sign = v < 0 ? "-" : "";
    return asset.prefix ? `${sign}<${asset.prefix}0.01` : `${sign}<0.01${asset.symbol ? ` ${asset.symbol}` : ""}`;
  }
  const body = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return wrap(asset, v < 0 ? "-" : "", body);
}

/** Short axis label: "$1.2M", "$350", "0.5 XLM". */
export function moneyAxis(v: number, asset: AssetFormat): string {
  const abs = Math.abs(v);
  const body =
    abs === 0
      ? "0"
      : abs >= 1000
        ? formatNumberCompact(abs)
        : abs >= 10
          ? abs.toFixed(0)
          : abs.toLocaleString("en-US", { maximumSignificantDigits: 2 });
  return asset.prefix ? `${v < 0 ? "-" : ""}${asset.prefix}${body}` : `${v < 0 ? "-" : ""}${body}`;
}

export function formatNumberCompact(n: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n);
}

export function formatCount(n: number | string | null | undefined): string {
  const v = typeof n === "string" ? Number(n) : n;
  return v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toLocaleString("en-US");
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "n/a";
  return `${value.toFixed(digits)}%`;
}

export function shortAddress(address: string, chars = 4): string {
  return address.length > chars * 2 + 1 ? `${address.slice(0, chars)}…${address.slice(-chars)}` : address;
}
