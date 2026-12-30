import { cn } from "./utils";

const ENV_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const ENV_WS = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/api/v1/ws";

/**
 * Dynamically adapts localhost API/WS URLs to the current browser host IP when
 * accessed over a local LAN / 5G smartphone hotspot (e.g. http://192.168.x.x:3000).
 */
export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1" && ENV_API.includes("localhost")) {
      return ENV_API.replace("localhost", host);
    }
  }
  return ENV_API;
}

export function getWsBase(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1" && ENV_WS.includes("localhost")) {
      return ENV_WS.replace("localhost", host);
    }
  }
  return ENV_WS;
}

export const API_BASE = ENV_API;
export const WS_BASE = ENV_WS;

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  is_super_admin: boolean;
  preferred_locale: "vi" | "en";
  mfa_enabled: boolean;
  roles: string[];
  permissions: string[];
  organization_ids: string[];
}

const ACCESS_KEY = "ctai_access_token";
const REFRESH_KEY = "ctai_refresh_token";
const USER_KEY = "ctai_user";

export function getStoredTokens() {
  if (typeof window === "undefined") return { access: null, refresh: null };
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredAuth(access: string, refresh: string, user: AuthUser) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Single-flight mutex prevents parallel 401 calls from triggering backend refresh-token replay revocation
let refreshInFlight: Promise<string | null> | null = null;

async function refreshTokens(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const { refresh } = getStoredTokens();
      if (!refresh) return null;
      const res = await fetch(`${getApiBase()}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) {
        clearStoredAuth();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("ctai:auth-expired"));
        }
        return null;
      }
      const data = await res.json();
      setStoredAuth(data.access_token, data.refresh_token, data.user);
      return data.access_token as string;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const { access } = getStoredTokens();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (access && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${access}`);
  }

  const res = await fetch(`${getApiBase()}${path}`, { ...options, headers });

  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    const newAccess = await refreshTokens();
    if (newAccess) {
      const retryHeaders = new Headers(options.headers || {});
      retryHeaders.set("Authorization", `Bearer ${newAccess}`);
      return apiFetch<T>(path, { ...options, headers: retryHeaders }, false);
    }
  }

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || err.message || msg;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, msg);
  }

  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export { cn };
