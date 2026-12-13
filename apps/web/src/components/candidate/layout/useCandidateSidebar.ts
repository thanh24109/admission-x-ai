"use client";

import { useEffect } from "react";
import { create } from "zustand";

const STORAGE_KEY = "epu_candidate_sidebar_collapsed";

interface CandidateSidebarState {
  collapsed: boolean;
  hydrated: boolean;
  toggle: () => void;
  hydrate: () => void;
}

/**
 * Collapsed state of the student sidebar on desktop. Every candidate page mounts
 * its own CandidateLayout, so the state lives in a shared store (kept across
 * navigations) and in localStorage (kept across reloads).
 */
export const useCandidateSidebarStore = create<CandidateSidebarState>((set, get) => ({
  collapsed: false,
  hydrated: false,
  toggle: () => {
    const collapsed = !get().collapsed;
    set({ collapsed });
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // storage unavailable: the state still holds for this visit
    }
  },
  hydrate: () => {
    if (get().hydrated) return;
    let collapsed = false;
    try {
      collapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // ignore
    }
    set({ collapsed, hydrated: true });
  },
}));

/** Reads the saved state once after mount (not during render, so SSR markup matches). */
export function useCandidateSidebarCollapsed() {
  const collapsed = useCandidateSidebarStore((s) => s.collapsed);
  const toggle = useCandidateSidebarStore((s) => s.toggle);
  const hydrate = useCandidateSidebarStore((s) => s.hydrate);
  useEffect(() => hydrate(), [hydrate]);
  return { collapsed, toggle };
}
