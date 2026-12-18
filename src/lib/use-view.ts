"use client";

import { useSearchParams } from "next/navigation";
import { defaultVaultAddress } from "@/config/brand";
import { parseViewState, withViewParams, type ViewState } from "@/lib/url-state";

/**
 * The vault and user from the URL (`/?vault=C...&user=G...`), plus a setter that writes them
 * back, so every view can be shared by link. Uses the native history API, which Next keeps
 * in sync with useSearchParams without a server round trip.
 */
export function useView(): ViewState & {
  setView: (changes: { vault?: string | null; user?: string | null }) => void;
} {
  const params = useSearchParams();
  const state = parseViewState(params, defaultVaultAddress);
  const setView = (changes: { vault?: string | null; user?: string | null }) => {
    const next = withViewParams(window.location.search, changes);
    window.history.pushState(null, "", `${window.location.pathname}${next}`);
    window.scrollTo({ top: 0 });
  };
  return { ...state, setView };
}
