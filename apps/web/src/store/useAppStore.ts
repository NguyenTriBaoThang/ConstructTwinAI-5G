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

export const useAppStore = create<AppState>((set) => ({
  user: null,
  hydrated: false,
  locale: "vi",
  reducedMotion: false,
  hydrate: () => {
    const u = getStoredUser();
    const savedLoc = (typeof window !== "undefined" ? localStorage.getItem("ctai_locale") : null) as Locale | null;
    set({ user: u, hydrated: true, locale: savedLoc === "en" ? "en" : "vi" });
  },
  setSession: (access, refresh, user) => {
    setStoredAuth(access, refresh, user);
    set({ user, locale: user.preferred_locale === "en" ? "en" : "vi" });
  },
  logoutLocal: () => {
    clearStoredAuth();
    set({ user: null });
  },
  setLocale: (loc) => {
    if (typeof window !== "undefined") localStorage.setItem("ctai_locale", loc);
    set({ locale: loc });
  },
  toggleReducedMotion: () => set((s) => ({ reducedMotion: !s.reducedMotion })),
}));
