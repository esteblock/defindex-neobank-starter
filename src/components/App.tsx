"use client";

import Link from "next/link";
import { useState } from "react";
import { brand } from "@/config/brand";
import { useView } from "@/lib/use-view";
import { useAppConfig, useAsset, useVaultInfo } from "@/lib/queries";
import { shortAddress } from "@/lib/amount";
import { ApiError } from "@/lib/client-api";
import { setDevMode, useDevMode } from "@/lib/dev-mode";
import { disconnectWallet } from "@/lib/wallet-kit";
import { DevBadge } from "@/components/ui/DevHint";
import { ErrorNote, Notice, Skeleton } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/Sheet";
import { UserForm, VaultForm } from "@/components/AddressForms";
import { StartScreen } from "@/components/StartScreen";
import { SavingsCard } from "@/components/savings/SavingsCard";
import { HowItsBuilt } from "@/components/HowItsBuilt";
import { Showcase } from "@/components/showcase/Showcase";

function vaultTitle(name: string | undefined): string {
  return (name ?? "").replace(/^DeFindex-Vault-/, "").trim() || "Vault";
}

function Mark() {
  return (
    <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-primary-ink">
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
        <rect x="3" y="11" width="3" height="6" rx="1" opacity=".6" />
        <rect x="8.5" y="8" width="3" height="9" rx="1" opacity=".8" />
        <rect x="14" y="4" width="3" height="13" rx="1" />
      </svg>
    </span>
  );
}

/** Vault and user, each with a way to change it. Everything here is also in the URL. */
function ContextBar({
  vault,
  user,
  onVault,
  onUser,
}: {
  vault: string;
  user: string | null;
  onVault: (v: string | null) => void;
  onUser: (u: string | null) => void;
}) {
  const info = useVaultInfo(vault);
  const [editing, setEditing] = useState<"vault" | "user" | null>(null);
  const chip =
    "flex min-h-10 min-w-0 items-center gap-2 rounded-full border border-line bg-surface py-1 pr-1.5 pl-3.5 text-[13px]";
  const action =
    "rounded-full px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-ink";
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-2 px-4">
      <div className={chip}>
        <span className="text-muted">Vault</span>
        <span className="min-w-0 truncate font-medium text-ink">{info.data ? vaultTitle(info.data.name) : "…"}</span>
        <span className="font-mono text-[11.5px] text-muted" title={vault}>
          {shortAddress(vault)}
        </span>
        <button type="button" className={action} onClick={() => setEditing("vault")}>
          Change
        </button>
      </div>
      <div className={chip}>
        <span className="text-muted">User</span>
        {user ? (
          <>
            <span className="font-mono text-[12px] text-ink" title={user}>
              {shortAddress(user, 5)}
            </span>
            <button type="button" className={action} onClick={() => setEditing("user")}>
              Change
            </button>
            <button
              type="button"
              className={action}
              aria-label="Remove user"
              onClick={() => {
                void disconnectWallet();
                onUser(null);
              }}
            >
              Clear
            </button>
          </>
        ) : (
          <button type="button" className={action} onClick={() => setEditing("user")}>
            Add
          </button>
        )}
      </div>
      <Sheet open={editing === "vault"} onClose={() => setEditing(null)} title="Change vault">
        <VaultForm
          initial=""
          submitLabel="Open vault"
          onSubmit={(v) => {
            setEditing(null);
            onVault(v);
          }}
        />
        <p className="mt-3 text-[13px] text-muted">The user stays selected, so you can compare the same address across vaults.</p>
      </Sheet>
      <Sheet open={editing === "user"} onClose={() => setEditing(null)} title={user ? "Change user" : "Add a user"}>
        <UserForm
          vault={vault}
          onSubmit={(u) => {
            setEditing(null);
            onUser(u);
          }}
        />
      </Sheet>
    </div>
  );
}

function VaultPage({
  vault,
  user,
  rawUser,
  userError,
  onUser,
}: {
  vault: string;
  user: string | null;
  rawUser: string | null;
  userError: string | null;
  onUser: (u: string | null) => void;
}) {
  const info = useVaultInfo(vault);
  const asset = useAsset(vault);
  if (info.isError) {
    const notVault = info.error instanceof ApiError && (info.error.status === 400 || info.error.status === 404);
    return (
      <div className="mx-auto w-full max-w-md px-4 pt-8">
        {notVault ? (
          <Notice>
            <strong className="font-semibold">This address is not a DeFindex vault on mainnet.</strong> The API could not read
            it as one. Check the address, or use Change above to enter another.
            <details className="mt-1 text-xs text-muted">
              <summary className="cursor-pointer">Details</summary>
              <span className="break-all">{info.error.message}</span>
            </details>
          </Notice>
        ) : (
          <ErrorNote error={info.error} what="this vault" />
        )}
      </div>
    );
  }
  return (
    <>
      <div className="mx-auto w-full max-w-[460px] px-4">
        <div className="rounded-[32px] border border-line bg-surface p-5 shadow-[0_1px_0_rgba(19,32,47,0.04),0_24px_48px_-32px_rgba(19,32,47,0.25)] sm:p-6">
          {asset && info.data ? (
            <SavingsCard
              vault={vault}
              vaultName={vaultTitle(info.data.name)}
              user={user}
              rawUser={rawUser}
              userError={userError}
              asset={asset}
              onUser={(u) => onUser(u)}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-12 w-60" />
              <Skeleton className="h-[188px] w-full rounded-2xl" />
            </div>
          )}
        </div>
      </div>
      <div className="mt-14 flex flex-col gap-14 pb-10">
        <HowItsBuilt />
        {asset ? <Showcase vault={vault} user={user} asset={asset} /> : null}
      </div>
    </>
  );
}

export function App() {
  const view = useView();
  const config = useAppConfig();
  const dev = useDevMode();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-4 pb-3">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-ink">
          <Mark />
          <span className="font-display text-[17px] font-semibold text-ink">{brand.name}</span>
        </Link>
        <span className="text-[12px] text-muted">Mainnet</span>
      </header>

      {config.data && !config.data.apiKeyConfigured ? (
        <div className="mx-auto mb-3 w-full max-w-5xl px-4">
          <Notice>
            <strong className="font-semibold">No API key.</strong> Set <code className="text-xs">DEFINDEX_API_KEY</code> on the
            server and restart or redeploy. Nothing can load until then.
          </Notice>
        </div>
      ) : null}

      <main className="flex-1">
        {view.vault ? (
          <>
            <div className="mb-5">
              <ContextBar
                vault={view.vault}
                user={view.user}
                onVault={(v) => view.setView({ vault: v })}
                onUser={(u) => view.setView({ user: u })}
              />
            </div>
            <VaultPage
              key={view.vault}
              vault={view.vault}
              user={view.user}
              rawUser={view.rawUser}
              userError={view.userError}
              onUser={(u) => view.setView({ user: u })}
            />
          </>
        ) : (
          <StartScreen
            key={view.rawVault ?? ""}
            rawVault={view.rawVault}
            vaultError={view.vaultError}
            onVault={(v) => view.setView({ vault: v })}
          />
        )}
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 pt-6 pb-8 text-[12px] text-muted">
        <span>
          Built on the{" "}
          <a href="https://docs.defindex.io" className="underline underline-offset-2 hover:text-ink">
            DeFindex API
          </a>
          . Yields vary and are not guaranteed.
        </span>
        <button type="button" onClick={() => setDevMode(!dev)} className={dev ? "text-ink" : "hover:text-ink"}>
          {dev ? "Dev mode on" : "Dev mode"}
        </button>
      </footer>
      <DevBadge vault={view.vault} />
    </div>
  );
}
