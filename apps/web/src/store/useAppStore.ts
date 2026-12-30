"use client";

import { create } from "zustand";
import { AuthUser, clearStoredAuth, getStoredUser, setStoredAuth } from "@/lib/api";
import type { Locale } from "@/lib/i18n";

interface AppState {
  user: AuthUser | null;
  hydrated: boolean;
  locale: Locale;
  reducedMotion: boolean;
  hydrate: () => void;
  setSession: (access: string, refresh: string, user: AuthUser) => void;
  logoutLocal: () => void;
  setLocale: (loc: Locale) => void;
  toggleReducedMotion: () => void;
}

let listenerBound = false;

export const useAppStore = create<AppState>((set) => ({
  user: null,
  hydrated: false,
  locale: "vi",
  reducedMotion: false,
  hydrate: () => {
    const u = getStoredUser();
    const savedLoc = (typeof window !== "undefined" ? localStorage.getItem("ctai_locale") : null) as Locale | null;
    const savedRm = typeof window !== "undefined" ? localStorage.getItem("ctai_reduced_motion") : null;
    const prefersRm =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (typeof window !== "undefined" && !listenerBound) {
      listenerBound = true;
      window.addEventListener("ctai:auth-expired", () => {
        clearStoredAuth();
        set({ user: null });
      });
    }
    set({
      user: u,
      hydrated: true,
      locale: savedLoc === "en" ? "en" : "vi",
      reducedMotion: savedRm !== null ? savedRm === "true" : Boolean(prefersRm),
    });
  },
  setSession: (access, refresh, user) => {
    setStoredAuth(access, refresh, user);
    const savedLoc = typeof window !== "undefined" ? localStorage.getItem("ctai_locale") : null;
    set({
      user,
      locale: savedLoc ? (savedLoc === "en" ? "en" : "vi") : user.preferred_locale === "en" ? "en" : "vi",
    });
  },
  logoutLocal: () => {
    clearStoredAuth();
    set({ user: null });
  },
  setLocale: (loc) => {
    if (typeof window !== "undefined") localStorage.setItem("ctai_locale", loc);
    set({ locale: loc });
  },
  toggleReducedMotion: () =>
    set((s) => {
      const next = !s.reducedMotion;
      if (typeof window !== "undefined") localStorage.setItem("ctai_reduced_motion", String(next));
      return { reducedMotion: next };
    }),
}));
