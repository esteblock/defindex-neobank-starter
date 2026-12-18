"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * A small "i" button with a short explanation. Shows on hover, keyboard focus and tap; closes on
 * Escape, blur or a tap elsewhere.
 * The explanation is positioned against the nearest positioned ancestor, so put it inside a
 * `relative` row to keep it on screen on a phone.
 */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return (
    <span ref={ref} className="group/info inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-line text-[11px] font-semibold text-muted hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
      >
        i
      </button>
      <span
        id={id}
        role="tooltip"
        className={`absolute top-full left-0 z-20 mt-2 w-[min(18rem,100%)] rounded-xl bg-ink px-3 py-2 text-[12.5px] leading-snug font-normal text-white shadow-lg ${
          open ? "block" : "hidden"
        }`}
      >
        {children}
      </span>
    </span>
  );
}
