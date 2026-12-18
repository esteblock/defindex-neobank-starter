"use client";

import { VaultForm } from "@/components/AddressForms";

/**
 * Shown when the URL has no vault and the deployment set no default. It asks for a vault
 * address and nothing else: no vault is suggested, listed or prefilled.
 */
export function StartScreen({
  rawVault,
  vaultError,
  onVault,
}: {
  rawVault: string | null;
  vaultError: string | null;
  onVault: (vault: string) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-10 pb-16 sm:pt-16">
      <h1 className="font-display text-[34px] leading-[1.08] font-bold text-ink sm:text-[40px]">
        See a savings account on any DeFindex vault.
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        Enter a vault address. Then add a user address or connect a wallet to see that user&apos;s balance,
        earnings and history, followed by everything the DeFindex API returns about both.
      </p>
      <div className="mt-8 rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <VaultForm key={rawVault ?? ""} initial={rawVault ?? ""} initialError={vaultError} onSubmit={onVault} />
        <p className="mt-4 text-[13px] leading-relaxed text-muted">
          The address goes in the link (<code className="font-mono text-[12px]">?vault=C...</code>), so you can share
          exactly what you are looking at.
        </p>
      </div>
    </div>
  );
}
