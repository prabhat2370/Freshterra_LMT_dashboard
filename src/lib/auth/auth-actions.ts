"use server";


import { cookies } from "next/headers";
import { apiRequest, ApiError } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ACCESS_KEY, REFRESH_KEY } from "@/lib/auth/session";
import type { ActionResult } from "@/types/dashboard";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
// Secure over HTTPS (prod/staging run NODE_ENV=production); left off for local
// http dev. httpOnly stays false because the client reads these cookies for
// role/storeIds/token — see note in session.ts; making them httpOnly requires
// moving all token use server-side first.
const COOKIE_OPTS = {
  path: "/",
  maxAge: COOKIE_MAX_AGE,
  sameSite: "lax",
  httpOnly: false,
  secure: process.env.NODE_ENV === "production",
} as const;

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
  c.set(ACCESS_KEY, data.accessToken, COOKIE_OPTS);
  c.set(REFRESH_KEY, data.refreshToken, COOKIE_OPTS);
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
  return { ok: true, data: undefined };
}
