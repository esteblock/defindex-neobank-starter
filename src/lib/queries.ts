"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { pickHeadlineApy, type HeadlineApy } from "@/lib/headline-apy";
import { useNow } from "@/lib/use-now";
import { ApiError, appFetch, dfGet } from "@/lib/client-api";
import { assetFormat, type AssetFormat } from "@/lib/amount";
import type {
  AccountEvents,
  AccountPerformance,
  ActiveUsers,
  Depositors,
  FeeHistory,
  FeeStatus,
  VaultApy,
  VaultBalance,
  VaultHistory,
  VaultInfo,
  VaultRisk,
} from "@/lib/defindex/types";

/**
 * One hook per endpoint, keyed by vault (and user), so a broken block points at one call.
 * Vault-level data stays fresh for minutes (the server caches it for a minute too); the
 * balance refetches every minute to re-anchor the live tick.
 */

const MINUTE = 60_000;

export function useAppConfig() {
  return useQuery({
    queryKey: ["app-config"],
    queryFn: () => appFetch<{ apiKeyConfigured: boolean }>("/api/config"),
    staleTime: Infinity,
  });
}

export function useVaultInfo(vault: string | null) {
  return useQuery({
    queryKey: ["vault", vault],
    queryFn: () => dfGet<VaultInfo>(`/vault/${vault}`),
    enabled: Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

/** The vault's first asset as a money format; null until vault info loads. */
export function useAsset(vault: string | null): AssetFormat | null {
  const info = useVaultInfo(vault);
  if (!info.data) return null;
  return assetFormat(info.data.assets?.[0]?.symbol ?? "");
}

export function useVaultApy(vault: string | null) {
  return useQuery({
    queryKey: ["vault-apy", vault],
    queryFn: () => dfGet<VaultApy>(`/vault/${vault}/apy`),
    enabled: Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

export function useVaultBalance(vault: string | null, user: string | null) {
  return useQuery({
    queryKey: ["vault-balance", vault, user],
    queryFn: () => dfGet<VaultBalance>(`/vault/${vault}/balance`, { from: user ?? undefined }),
    enabled: Boolean(vault && user),
    staleTime: 30_000,
    refetchInterval: MINUTE,
  });
}

/**
 * The user's performance with daily points and their events, or null when the user has no
 * position in the vault (the API answers 404 "has no transactions in vault").
 * The page fetches every daily point once and cuts and groups it client-side
 * (src/lib/aggregate.ts).
 */
export function useAccount(vault: string | null, user: string | null) {
  return useQuery({
    queryKey: ["account", vault, user],
    queryFn: async (): Promise<AccountPerformance | null> => {
      try {
        return await dfGet<AccountPerformance>(`/account/${user}/vault/${vault}`, {
          interval: "daily",
          includeEvents: "true",
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 404 && err.code !== "ROUTE_NOT_ALLOWED") return null;
        throw err;
      }
    },
    enabled: Boolean(vault && user),
    staleTime: MINUTE,
  });
}

export type EventType = "deposit" | "withdraw" | "transfer_in" | "transfer_out";

export function useAccountEvents(
  vault: string | null,
  user: string | null,
  page: { limit: number; offset: number; eventType: EventType | null },
  enabled = true,
) {
  return useQuery({
    queryKey: ["account-events", vault, user, page.limit, page.offset, page.eventType],
    queryFn: () =>
      dfGet<AccountEvents>(`/account/${user}/vault/${vault}/events`, {
        limit: String(page.limit),
        offset: String(page.offset),
        eventType: page.eventType ?? undefined,
      }),
    enabled: enabled && Boolean(vault && user),
    staleTime: MINUTE,
    placeholderData: (prev) => prev,
  });
}

export function useVaultHistory(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["vault-history", vault],
    queryFn: () => dfGet<VaultHistory>(`/vault/${vault}/history`, { period: "all", interval: "daily" }),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

export function useFeeHistory(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["fee-history", vault],
    queryFn: () => dfGet<FeeHistory>(`/vault/${vault}/fees/history`, { period: "90d", interval: "daily" }),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

export function useFeeStatus(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["fee-status", vault],
    queryFn: () => dfGet<FeeStatus>(`/vault/${vault}/fees/status`),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

export function useVaultRisk(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["vault-risk", vault],
    queryFn: () => dfGet<VaultRisk>(`/vault/${vault}/risk`),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

export function useActiveUsers(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["active-users", vault],
    queryFn: () => dfGet<ActiveUsers>(`/vault/${vault}/active-users`, { period: "90d", interval: "daily" }),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

/** Top holders by balance (addresses blanked by the proxy) plus vault-wide aggregates. */
export function useDepositorsTop(vault: string | null, enabled = true) {
  return useQuery({
    queryKey: ["depositors-top", vault],
    queryFn: () =>
      dfGet<Depositors>(`/vault/${vault}/depositors`, { limit: "100", sortBy: "balance", sortOrder: "desc" }),
    enabled: enabled && Boolean(vault),
    staleTime: 5 * MINUTE,
  });
}

/**
 * The balance distribution, from the API's own rule: with `minBalance=X`, holders below X
 * count as inactive. One call per threshold with limit=1 reads only the aggregates.
 */
export function useDepositorThresholds(vault: string | null, minBalances: string[], enabled = true) {
  return useQueries({
    queries: minBalances.map((minBalance) => ({
      queryKey: ["depositors-below", vault, minBalance],
      queryFn: () => dfGet<Depositors>(`/vault/${vault}/depositors`, { limit: "1", minBalance }),
      enabled: enabled && Boolean(vault),
      staleTime: 5 * MINUTE,
    })),
  });
}

export interface HorizonBalance {
  funded: boolean;
  /** Stroops of the vault's asset in the wallet, or null when there is no trustline. */
  stroops: string | null;
}

/**
 * The wallet's own balance of the vault's asset, from Stellar Horizon (the DeFindex API has
 * no wallet balance endpoint). Works for G accounts and classic assets (the asset name is
 * "CODE:ISSUER" or "native"); null otherwise.
 */
export function useWalletBalance(user: string | null, assetName: string | null) {
  const classic = assetName === "native" || /^[A-Za-z0-9]{1,12}:G[A-Z2-7]{55}$/.test(assetName ?? "");
  return useQuery({
    queryKey: ["horizon-balance", user, assetName],
    queryFn: async (): Promise<HorizonBalance> => {
      const res = await fetch(`https://horizon.stellar.org/accounts/${user}`, { cache: "no-store" });
      if (res.status === 404) return { funded: false, stroops: null };
      if (!res.ok) throw new ApiError(`Horizon answered ${res.status}`, res.status, `HTTP_${res.status}`, null);
      const body = (await res.json()) as {
        balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[];
      };
      const [code, issuer] = (assetName ?? "").split(":");
      const line = body.balances.find((b) =>
        assetName === "native" ? b.asset_type === "native" : b.asset_code === code && b.asset_issuer === issuer,
      );
      if (!line) return { funded: true, stroops: null };
      const [whole, frac = ""] = line.balance.split(".");
      return { funded: true, stroops: (BigInt(whole) * BigInt(10_000_000) + BigInt((frac + "0000000").slice(0, 7))).toString() };
    },
    enabled: Boolean(user && user.startsWith("G") && classic),
    staleTime: MINUTE,
  });
}

/**
 * The APY the savings screen shows, ticks and projects with (`src/lib/headline-apy.ts`): the
 * 7-day APY from `/history`, or `/apy` when that is missing. Pending until `/history` settles, so
 * the headline never flips from one source to the other.
 */
export function useHeadlineApy(vault: string | null): HeadlineApy & { isPending: boolean } {
  const history = useVaultHistory(vault);
  const api = useVaultApy(vault);
  const now = useNow();
  const picked = pickHeadlineApy(history.data, api.data, now);
  const isPending = history.isPending || (picked.source !== "7d" && api.isPending);
  return { ...picked, isPending };
}
