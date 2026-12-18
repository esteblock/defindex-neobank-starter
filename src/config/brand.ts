/**
 * Public settings, inlined in the browser bundle at build time. Each one is optional.
 *
 * NEXT_PUBLIC_* values are inlined only when read literally (`process.env.NEXT_PUBLIC_X`),
 * so every variable is read explicitly below. Nothing here is secret.
 */

import { isContractAddress } from "@/lib/strkey";

const HEX = /^#[0-9a-fA-F]{6}$/;

function str(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  return v ? v : fallback;
}

const defaultVault = process.env.NEXT_PUBLIC_VAULT_ADDRESS?.trim().toUpperCase() ?? "";
const accent = process.env.NEXT_PUBLIC_ACCENT_COLOR?.trim() ?? "";

/** Dark text on a light accent, white on a dark one (WCAG relative luminance). */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.4 ? "#13202F" : "#FFFFFF";
}

const accentColor = HEX.test(accent) ? accent : "#0B5D57";

export const brand = {
  /** Shown in the header and the browser tab. */
  name: str(process.env.NEXT_PUBLIC_APP_NAME, "Savings"),
  /** Buttons, the selected bar, links. Any #RRGGBB; the default is a deep teal. */
  accent: accentColor,
  /** Text on the accent. */
  accentInk: inkOn(accentColor),
} as const;

/**
 * The vault shown when the URL has no `?vault=`. Empty means the start screen asks for
 * one. Set by whoever deploys the app; never hardcoded here.
 */
export const defaultVaultAddress: string | null = isContractAddress(defaultVault) ? defaultVault : null;

/** This app reads mainnet only; the proxy sends network=mainnet on every call. */
export const explorerBase = "https://stellar.expert/explorer/public";
