"use client";

import { useId, useState } from "react";
import { userAddressError, vaultAddressError } from "@/lib/url-state";
import { Button } from "@/components/ui/primitives";
import { WalletSheet } from "@/components/WalletSheet";

const inputClass =
  "tabular min-h-12 w-full rounded-2xl border bg-surface px-4 font-mono text-[13px] text-ink placeholder:font-sans placeholder:text-sm placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink";

function FieldError({ id, children }: { id: string; children: string | null }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-[13px] text-danger">
      {children}
    </p>
  );
}

/** A vault address field. Shows why an address is wrong as soon as it has 56 characters. */
export function VaultForm({
  initial = "",
  initialError = null,
  onSubmit,
  submitLabel = "Open vault",
}: {
  initial?: string;
  initialError?: string | null;
  onSubmit: (vault: string) => void;
  submitLabel?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(Boolean(initialError));
  const v = value.trim();
  const error = v === "" ? null : vaultAddressError(v);
  const shown = touched || v.length >= 56 ? error : null;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (v && !error) onSubmit(v.toUpperCase());
      }}
    >
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        Vault address
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => setTouched(v !== "")}
        placeholder="C... (56 characters)"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={Boolean(shown)}
        aria-describedby={shown ? `${id}-err` : undefined}
        className={`${inputClass} ${shown ? "border-danger" : "border-line"}`}
      />
      <FieldError id={`${id}-err`}>{shown}</FieldError>
      <Button type="submit" className="mt-3 w-full" disabled={v === "" || Boolean(error)}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** A user address field plus "Connect a wallet", which fills it from the wallet. */
export function UserForm({
  vault,
  initial = "",
  initialError = null,
  onSubmit,
  submitLabel = "Show savings",
  compact = false,
}: {
  vault: string | null;
  initial?: string;
  initialError?: string | null;
  onSubmit: (user: string) => void;
  submitLabel?: string;
  compact?: boolean;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(Boolean(initialError));
  const [walletOpen, setWalletOpen] = useState(false);
  const v = value.trim();
  const error = v === "" ? null : userAddressError(v, vault);
  const shown = touched || v.length >= 56 ? error : null;
  return (
    <>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (v && !error) onSubmit(v.toUpperCase());
        }}
      >
        <label htmlFor={id} className={compact ? "sr-only" : "mb-1.5 block text-sm font-medium text-ink"}>
          User address
        </label>
        <input
          id={id}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={() => setTouched(v !== "")}
          placeholder="G... or C... (56 characters)"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={Boolean(shown)}
          aria-describedby={shown ? `${id}-err` : undefined}
          className={`${inputClass} ${shown ? "border-danger" : "border-line"}`}
        />
        <FieldError id={`${id}-err`}>{shown}</FieldError>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button type="submit" className="flex-1" disabled={v === "" || Boolean(error)}>
            {submitLabel}
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => setWalletOpen(true)}>
            Connect a wallet
          </Button>
        </div>
      </form>
      <WalletSheet open={walletOpen} onClose={() => setWalletOpen(false)} onAddress={(a) => onSubmit(a)} />
    </>
  );
}
