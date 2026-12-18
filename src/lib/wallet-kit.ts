"use client";

import type { ISupportedWallet } from "@creit-tech/stellar-wallets-kit/types";

/**
 * Stellar Wallets Kit, loaded lazily in the browser only (it touches `window` and pulls
 * every wallet module). The page only asks a wallet for its address, to fill `?user=`; it
 * never asks it to sign anything. Our own picker lists the kit's modules instead of the
 * kit's built-in modal.
 */

type Kit = (typeof import("@creit-tech/stellar-wallets-kit/sdk"))["StellarWalletsKit"];

let kitPromise: Promise<Kit> | null = null;

function loadKit(): Promise<Kit> {
  if (!kitPromise) {
    kitPromise = (async () => {
      const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
        import("@creit-tech/stellar-wallets-kit/sdk"),
        import("@creit-tech/stellar-wallets-kit/modules/utils"),
        import("@creit-tech/stellar-wallets-kit/types"),
      ]);
      StellarWalletsKit.init({
        modules: defaultModules(),
        network: Networks.PUBLIC,
      });
      return StellarWalletsKit;
    })();
    kitPromise.catch(() => {
      kitPromise = null;
    });
  }
  return kitPromise;
}

/** The kit rejects with plain `{ code, message }` objects, not Error instances. */
export function walletErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  const message = (err as { message?: unknown })?.message;
  return typeof message === "string" && message !== "" ? message : fallback;
}

/** Wallet modules with their availability, probed on every call (extensions can appear mid-session). */
export async function listWallets(): Promise<ISupportedWallet[]> {
  const kit = await loadKit();
  return kit.refreshSupportedWallets();
}

export async function connectWallet(walletId: string): Promise<string> {
  const kit = await loadKit();
  kit.setWallet(walletId);
  const { address } = await kit.selectedModule.getAddress();
  // Mirror the kit's own auth flow so its persistence keeps getAddress() working.
  const { activeAddress } = await import("@creit-tech/stellar-wallets-kit/state");
  activeAddress.value = address;
  return address;
}

export async function disconnectWallet(): Promise<void> {
  if (!kitPromise) return;
  try {
    const kit = await kitPromise;
    await kit.disconnect();
  } catch {
    // nothing to clean up
  }
}
