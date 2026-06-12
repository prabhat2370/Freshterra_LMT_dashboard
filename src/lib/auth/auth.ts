"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Auth service — login / logout + a reactive useSession() hook.
//
//   • login()  → POST /api/v1/auth/lm/login { email, password, deviceId }
//                 envelope data { accessToken, refreshToken, expiresInSec, rider }
//                 → setSession() (decodes role + storeIds from the JWT).
//   • logout() → POST /api/v1/auth/logout, then clearSession("manual").
//   • Token refresh on 401 is handled transparently by the API client.
//
// login() maps every failure mode to a user-facing message (section B):
// invalid credentials, disabled/locked account, rate-limit (429), server error
// (5xx), and network/timeout. After a successful token it also rejects accounts
// without a dashboard staff role (B-13).
//
// In mock mode (USE_MOCK) login accepts any non-empty credentials and mints a
// local fake-JWT session so role/store gating works with no backend.
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import { API_BASE_URL, USE_MOCK, ApiError } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getDeviceId } from "./device";
import {
  loadSession,
  reloadSession,
  setSession,
  clearSession,
  getAccessToken,
  getRefreshToken,
  AUTH_CHANGE_EVENT,
  type Session,
} from "./session";
const LOGIN_TIMEOUT_MS = 15_000;

/** fetch() that aborts after `ms` so a hung connection surfaces as a timeout (B-17). */
async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Map an auth failure (code/status) to a clear message (B-12, B-14, B-15, B-16). */
function authErrorMessage(code: string, status: number, backendMsg?: string): string {
  switch (code) {
    case "AUTH_ACCOUNT_DISABLED":
      return "This account has been disabled. Please contact your administrator.";
    case "AUTH_ACCOUNT_LOCKED":
      return "This account is locked. Try again later or contact your administrator.";
  }
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status >= 500) return "Something went wrong on our end. Please try again.";
  if (status === 401 || code === "AUTH_INVALID_CREDENTIALS") {
    return backendMsg || "Incorrect email or password.";
  }
  return backendMsg || "Sign in failed. Please try again.";
}

export async function login(email: string, password: string): Promise<Session> {
  let res: Response;
  try {
    res = await fetchWithTimeout(
      `${API_BASE_URL}${ENDPOINTS.authLogin}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // B-19: getDeviceId() always returns a value, so this never blocks login.
        body: JSON.stringify({ email, password, deviceId: getDeviceId() }),
      },
      LOGIN_TIMEOUT_MS,
    );
  } catch (e) {
    // B-17: abort (timeout) vs. offline/DNS — both are transport failures.
    const timedOut = e instanceof DOMException && e.name === "AbortError";
    throw new ApiError(
      "NETWORK",
      0,
      timedOut
        ? "The request timed out. Please try again."
        : "Unable to connect. Please check your connection and try again.",
    );
  }

  const env = await res.json().catch(() => null);
  const data = env?.success ? env.data : null;
  if (!res.ok || !data?.accessToken) {
    const err = env?.error ?? {};
    const code = err.code ?? "AUTH_FAILED";
    const status = err.statusCode ?? res.status;
    throw new ApiError(code, status, authErrorMessage(code, status, err.message));
  }

  return setSession(data.accessToken, data.refreshToken);
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  if (!USE_MOCK && refreshToken) {
    const token = getAccessToken();
    try {
      await fetch(`${API_BASE_URL}${ENDPOINTS.authLogout}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      /* best-effort; clear locally regardless */
    }
  }
  clearSession("manual");
}

/** Reactive current session — re-renders on login/logout (and cross-tab changes). */
export function useSession(): Session | null {
  const [session, setSessionState] = React.useState<Session | null>(() => loadSession());
  React.useEffect(() => {
    const sync = () => setSessionState(loadSession());
    // Cross-tab (storage) signal: drop the stale cache, then re-read cookies.
    const onStorage = () => setSessionState(reloadSession());
    sync();
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return session;
}
