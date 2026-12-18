"use client";

import { useSyncExternalStore } from "react";

/**
 * Dev mode: every number on screen gets a dashed outline, and hovering or tapping it shows
 * the endpoint it comes from and how the app computes it. Off by default. `?dev=1` on any
 * page turns it on, `?dev=0` turns it off; the choice is kept in localStorage so it
 * survives navigation and reloads.
 */
const KEY = "wl_dev";
const listeners = new Set<() => void>();
let on: boolean | null = null;

function read(): boolean {
  if (on !== null) return on;
  if (typeof window === "undefined") return false;
  const q = new URLSearchParams(window.location.search).get("dev");
  try {
    if (q === "1") window.localStorage.setItem(KEY, "1");
    if (q === "0") window.localStorage.removeItem(KEY);
    on = window.localStorage.getItem(KEY) === "1";
  } catch {
    on = q === "1";
  }
  return on;
}

export function setDevMode(value: boolean) {
  on = value;
  try {
    if (value) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    // storage blocked: dev mode lasts for this visit only
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDevMode(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
