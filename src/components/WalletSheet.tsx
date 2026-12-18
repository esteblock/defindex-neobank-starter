"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { connectWallet, listWallets, walletErrorMessage } from "@/lib/wallet-kit";
import { Sheet } from "@/components/ui/Sheet";
import { Notice, Skeleton } from "@/components/ui/primitives";

/**
 * Pick a Stellar wallet (Freighter, xBull, Albedo, Lobstr, Hana and the rest) and read its
 * address. Nothing is signed.
 */
export function WalletSheet({
  open,
  onClose,
  onAddress,
}: {
  open: boolean;
  onClose: () => void;
  onAddress: (address: string) => void;
}) {
  const wallets = useQuery({ queryKey: ["wallet-modules"], queryFn: listWallets, enabled: open, staleTime: 0, retry: false });
  const [connecting, setConnecting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sorted = [...(wallets.data ?? [])].sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable));

  async function pick(id: string, name: string, available: boolean, url: string) {
    setError(null);
    if (!available) {
      window.open(url, "_blank", "noopener");
      return;
    }
    setConnecting(id);
    try {
      const address = await connectWallet(id);
      onAddress(address);
      onClose();
    } catch (err) {
      setError(walletErrorMessage(err, `Could not connect to ${name}`));
    } finally {
      setConnecting(null);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Connect a wallet">
      <p className="mb-4 text-sm text-muted">
        The page reads your wallet&apos;s address to show its savings. It never asks you to sign.
      </p>
      {wallets.isPending ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : wallets.isError ? (
        <Notice>Could not load the wallet list: {walletErrorMessage(wallets.error, "unknown error")}</Notice>
      ) : (
        <ul className="flex flex-col gap-2">
          {sorted.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => void pick(w.id, w.name, w.isAvailable, w.url)}
                disabled={connecting !== null}
                className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line px-4 text-left transition hover:bg-sunken focus-visible:outline-2 focus-visible:outline-ink disabled:cursor-wait ${
                  w.isAvailable ? "" : "opacity-60"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- icons come from the kit as data URLs */}
                <img src={w.icon} alt="" className="h-8 w-8 rounded-lg" />
                <span className="flex-1 text-[15px] font-medium text-ink">
                  {connecting === w.id ? `Connecting to ${w.name}...` : w.name}
                </span>
                <span className="text-xs text-muted">{w.isAvailable ? "" : "Install"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <div className="mt-3">
          <Notice>{error}</Notice>
        </div>
      ) : null}
    </Sheet>
  );
}
