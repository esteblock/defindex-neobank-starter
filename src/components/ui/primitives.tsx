import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ApiError } from "@/lib/client-api";
import { DevHint, type DevInfo } from "@/components/ui/DevHint";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>{children}</section>;
}

export function SectionTitle({ children, hint, dev }: { children: ReactNode; hint?: ReactNode; dev?: DevInfo }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <DevHint info={dev}>
        <h2 className="font-display text-base font-semibold text-ink">{children}</h2>
      </DevHint>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles: Record<ButtonVariant, string> = {
    primary: "bg-primary text-primary-ink hover:opacity-90",
    secondary: "bg-primary-soft text-ink hover:brightness-95",
    ghost: "bg-transparent text-ink hover:bg-sunken",
  };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${styles[variant]} ${className}`}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton inline-block ${className}`} />;
}

export function WarnIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0" fill="none">
      <path d="M10 2.5 18 17H2L10 2.5Z" fill="var(--brand-danger)" />
      <path d="M10 8v4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="14.4" r="1" fill="#fff" />
    </svg>
  );
}

/** Errors: ink text on a 12% danger wash, always with the icon (never colour alone). */
export function Notice({ children, tone = "danger" }: { children: ReactNode; tone?: "danger" | "info" }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className="flex gap-2 rounded-xl px-3 py-2.5 text-sm text-ink"
      style={{
        background:
          tone === "danger"
            ? "color-mix(in srgb, var(--brand-danger) 12%, transparent)"
            : "var(--brand-sunken)",
      }}
    >
      {tone === "danger" ? <WarnIcon /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ErrorNote({ error, what }: { error: unknown; what: string }) {
  if (!error) return null;
  if (error instanceof ApiError && error.code === "API_KEY_NOT_CONFIGURED") {
    return <Notice>Cannot load {what}: this deployment has no DeFindex API key.</Notice>;
  }
  // A plain sentence first; the raw API message stays behind "Details".
  const busy = error instanceof ApiError && (error.status === 429 || error.status >= 500);
  const detail =
    error instanceof ApiError
      ? `${error.message} (HTTP ${error.status})`
      : error instanceof Error
        ? error.message
        : "Unknown error";
  return (
    <Notice>
      {busy
        ? `Could not load ${what} right now. Try again in a moment.`
        : `Could not load ${what}.`}
      <details className="mt-1 text-xs text-muted">
        <summary className="cursor-pointer">Details</summary>
        <span className="break-all">{detail}</span>
      </details>
    </Notice>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  dev,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "positive";
  dev?: DevInfo;
}) {
  return (
    <DevHint info={dev} block className="min-w-0">
      <div className="min-w-0">
        <div className="text-xs text-muted">{label}</div>
        <div className={`tabular mt-0.5 truncate text-[17px] font-medium ${tone === "positive" ? "text-positive" : "text-ink"}`}>
          {value}
        </div>
        {sub ? <div className="text-xs text-muted">{sub}</div> : null}
      </div>
    </DevHint>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex w-full justify-between gap-1">
      {options.map((o) => {
        const active = o === value;
        return (
          <button
            key={o}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(o)}
            className={`min-h-9 flex-1 rounded-lg px-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-ink ${
              active ? "bg-sunken text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}
