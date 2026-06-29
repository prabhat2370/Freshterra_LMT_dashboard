"use server";

// ─────────────────────────────────────────────────────────────────────────────
// Auth Server Actions — login / logout run on the SERVER.
//
// The credentials POST (/auth/lm/login) and the logout POST happen server-side
// (not in the browser Network tab). The email/password are entered client-side
// and passed in; the access/refresh tokens are written to cookies here via
// next/headers.
//
// NOTE: the token cookies are deliberately NOT httpOnly — the client auth layer
// (Bearer header, AuthGate, role/storeIds decode, useSession) reads them, exactly
// as before. This action moves the network call server-side; it is not an httpOnly
// hardening (that would require rewiring the whole client auth model).
// ─────────────────────────────────────────────────────────────────────────────

import { cookies } from "next/headers";
import { apiRequest, ApiError } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ACCESS_KEY, REFRESH_KEY } from "@/lib/auth/session";
import type { ActionResult } from "@/types/dashboard";

// Mirror session.ts: 7 days (outlives the 1h access token so refresh still works).
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
// `secure` is intentionally omitted so the cookie works on http staging too
// (matches the client writeCookie, which only adds Secure on https).
const COOKIE_OPTS = { path: "/", maxAge: COOKIE_MAX_AGE, sameSite: "lax", httpOnly: false } as const;

interface LoginData { accessToken: string; refreshToken: string }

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

/**
 * Sign in server-side: POST /auth/lm/login, then write the token cookies. The
 * deviceId is generated client-side (device.ts) and passed in. Returns a
 * structured result — the client reloads its session from the cookie + redirects.
 */
export async function loginAction(
  email: string,
  password: string,
  deviceId: string,
): Promise<ActionResult> {
  let data: LoginData;
  try {
    data = await apiRequest<LoginData>(ENDPOINTS.authLogin, {
      method: "POST",
      body: JSON.stringify({ email, password, deviceId }),
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return { ok: false, code: e.code, status: e.status, message: authErrorMessage(e.code, e.status, e.message) };
    }
    return { ok: false, code: "NETWORK", status: 0, message: "Unable to connect. Please check your connection and try again." };
  }
  if (!data?.accessToken) {
    return { ok: false, code: "AUTH_FAILED", status: 0, message: "Sign in failed. Please try again." };
  }
  const c = await cookies();
  c.set(ACCESS_KEY, data.accessToken, COOKIE_OPTS);
  c.set(REFRESH_KEY, data.refreshToken, COOKIE_OPTS);
  return { ok: true, data: undefined };
}

/**
 * Sign out server-side: best-effort POST /auth/logout (Bearer + refresh read from
 * the cookie), then clear the token cookies. Always succeeds locally.
 */
export async function logoutAction(): Promise<ActionResult> {
  const c = await cookies();
  const refreshToken = c.get(REFRESH_KEY)?.value;
  if (refreshToken) {
    try {
      await apiRequest(ENDPOINTS.authLogout, {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      /* best-effort — clear locally regardless */
    }
  }
  c.delete(ACCESS_KEY);
  c.delete(REFRESH_KEY);
  return { ok: true, data: undefined };
}
