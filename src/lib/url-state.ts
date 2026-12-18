/**
 * The page's state lives in the URL: `/?vault=C...&user=G...`. Pure functions, so the rules
 * are tested without a browser.
 *
 * - `vault` is a Soroban contract address. Without it, the deployer's
 *   NEXT_PUBLIC_VAULT_ADDRESS (if any) is used. A bad `vault` is an error, never silently
 *   replaced by the default.
 * - `user` is the account to show: a G account or a C smart wallet.
 * - Both are trimmed and upper-cased before checking (StrKeys are upper-case base32).
 */

import { isAccountAddress, isContractAddress, isUserAddress } from "./strkey";

export interface ViewState {
  /** The vault to show, or null. */
  vault: string | null;
  /** Where the vault came from. */
  vaultFrom: "url" | "default" | null;
  /** The user to show, or null. */
  user: string | null;
  /** What was in the URL, for the error message and the input. */
  rawVault: string | null;
  rawUser: string | null;
  vaultError: string | null;
  userError: string | null;
}

interface ParamReader {
  get(name: string): string | null;
}

function normalize(value: string | null): string | null {
  if (value === null) return null;
  const v = value.trim().toUpperCase();
  return v === "" ? null : v;
}

/** Why `value` is not a vault address, or null when it is one. */
export function vaultAddressError(value: string): string | null {
  const v = value.trim().toUpperCase();
  if (isContractAddress(v)) return null;
  if (isAccountAddress(v)) {
    return "That is an account address (it starts with G). A vault address is a contract and starts with C.";
  }
  if (!v.startsWith("C")) return "A vault address starts with C.";
  if (v.length !== 56) return `A vault address has 56 characters; this one has ${v.length}.`;
  return "This is not a valid contract address: the checksum does not match. Check for a typo.";
}

/** Why `value` is not a user address, or null when it is one. */
export function userAddressError(value: string, vault?: string | null): string | null {
  const v = value.trim().toUpperCase();
  if (vault && v === vault) return "That is the vault itself. Enter the address of someone who deposited in it.";
  if (isUserAddress(v)) return null;
  if (!v.startsWith("G") && !v.startsWith("C")) {
    return "A user address starts with G (an account) or C (a smart wallet).";
  }
  if (v.length !== 56) return `A user address has 56 characters; this one has ${v.length}.`;
  return "This is not a valid Stellar address: the checksum does not match. Check for a typo.";
}

/** Reads `vault` and `user` from the query string, falling back to the default vault. */
export function parseViewState(params: ParamReader, defaultVault: string | null): ViewState {
  const rawVault = normalize(params.get("vault"));
  const rawUser = normalize(params.get("user"));

  let vault: string | null = null;
  let vaultFrom: ViewState["vaultFrom"] = null;
  let vaultError: string | null = null;
  if (rawVault !== null) {
    vaultError = vaultAddressError(rawVault);
    if (!vaultError) {
      vault = rawVault;
      vaultFrom = "url";
    }
  } else if (defaultVault && isContractAddress(defaultVault)) {
    vault = defaultVault;
    vaultFrom = "default";
  }

  let user: string | null = null;
  let userError: string | null = null;
  if (rawUser !== null) {
    userError = userAddressError(rawUser, vault);
    if (!userError) user = rawUser;
  }

  return { vault, vaultFrom, user, rawVault, rawUser, vaultError, userError };
}

/**
 * The query string after changing `vault` and/or `user` (null removes the parameter),
 * keeping every other parameter (`dev`, ...). Returns "" or "?a=b".
 */
export function withViewParams(
  current: string | URLSearchParams,
  changes: { vault?: string | null; user?: string | null },
): string {
  const next = new URLSearchParams(current);
  for (const key of ["vault", "user"] as const) {
    if (!(key in changes)) continue;
    const value = changes[key];
    if (value) next.set(key, value.trim().toUpperCase());
    else next.delete(key);
  }
  const s = next.toString();
  return s ? `?${s}` : "";
}
