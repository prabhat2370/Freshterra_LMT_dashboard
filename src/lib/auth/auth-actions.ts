"use server";


import { cookies } from "next/headers";
import { apiRequest, ApiError } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ACCESS_KEY, REFRESH_KEY, SESSION_KEY, publicSessionFromToken } from "@/lib/auth/session";
import type { ActionResult } from "@/types/dashboard";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SECURE = process.env.NODE_ENV === "production";
// Access + refresh tokens: httpOnly so browser JS can never read them (XSS
// token-theft defence). Only the server attaches them via next/headers.
const TOKEN_OPTS = {
  path: "/",
  maxAge: COOKIE_MAX_AGE,
  sameSite: "lax",
  httpOnly: true,
  secure: SECURE,
} as const;
// Non-sensitive session mirror (role/storeIds/exp/userId, NO tokens) that the
// client reads for UI gating — see SESSION_KEY note in session.ts.
const SESSION_OPTS = { ...TOKEN_OPTS, httpOnly: false } as const;

interface LoginData { accessToken: string; refreshToken: string }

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
  c.set(ACCESS_KEY, data.accessToken, TOKEN_OPTS);
  c.set(REFRESH_KEY, data.refreshToken, TOKEN_OPTS);
  c.set(SESSION_KEY, JSON.stringify(publicSessionFromToken(data.accessToken)), SESSION_OPTS);
  return { ok: true, data: undefined };
}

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
    }
  }
  c.delete(ACCESS_KEY);
  c.delete(REFRESH_KEY);
  c.delete(SESSION_KEY);
  return { ok: true, data: undefined };
}
