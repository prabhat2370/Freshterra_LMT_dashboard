// ─────────────────────────────────────────────────────────────────────────────
// API client — the single place that talks to the consumer-bff.
//
// Handles the four transport rules from the API doc (§1):
//   • Base URL  — client: empty → relative /api/v1/* → Next.js proxy (no CORS).
//                 server: API_PROXY_TARGET → absolute BFF origin (server-to-server).
//   • Envelope  — every response is { success, data, error }; we return `data`
//                 on success and throw ApiError(error.code, …) on failure.
//   • Auth      — attaches `Authorization: Bearer <accessToken>` from the session.
//   • Refresh   — on 401, transparently POST /auth/refresh once, then retry.
// ─────────────────────────────────────────────────────────────────────────────

import { ENDPOINTS } from "./endpoints";
import {
  getAccessToken,
  getRefreshToken,
  setSession,
  clearSession,
  isSessionExpired,
  ACCESS_KEY,
} from "@/lib/auth/session";

// Client-side: empty string → relative /api/v1/* paths → Next.js proxy (no CORS).
// Server-side: absolute BFF origin (server-to-server, CORS doesn't apply).
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

const SERVER_API_ORIGIN =
  process.env.API_PROXY_TARGET ?? "https://api.stage.freshterra.in";

// Mock data has been removed from the app — the dashboard runs live-only against
// the BFF. This constant is kept (hardwired false) so the few call sites that
// still reference it (auth.ts, auth-gate.tsx) compile unchanged.
export const USE_MOCK = false;

/** Base URL: client → relative (proxy); server → absolute BFF origin. */
function baseUrl(): string {
  return typeof window === "undefined" ? SERVER_API_ORIGIN : API_BASE_URL;
}

async function getRequestToken(): Promise<string | null> {
  if (typeof window === "undefined") {
    try {
      const { cookies } = await import("next/headers");
      return (await cookies()).get(ACCESS_KEY)?.value ?? null;
    } catch {
      return null;
    }
  }
  return getAccessToken();
}

/** Error thrown on a non-success envelope; `code` is the stable string to branch on (§7). */
export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

/** Low-level fetch with Bearer header attached (token resolved per environment). */
async function rawFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await getRequestToken();
  return fetch(`${baseUrl()}${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
}

/**
 * Fetch a non-JSON response (CSV export, B8) with the Bearer header attached.
 * No envelope unwrap and no 401-refresh (CSV isn't the `{success,data}` shape) —
 * the caller handles a non-OK status. Returns the body as a Blob.
 */
export async function fetchBlob(path: string): Promise<Blob> {
  const res = await rawFetch(path);
  if (!res.ok) {
    throw new ApiError("EXPORT_FAILED", res.status, `Export failed (${res.status}).`);
  }
  return res.blob();
}

// Single-flight refresh: concurrent 401s share one refresh call.
let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}${ENDPOINTS.authRefresh}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      const env = await res.json().catch(() => null);
      const data = env?.success ? env.data : null;
      if (!res.ok || !data?.accessToken) {
        // Refresh rejected → the session is over. Mark it 'expired' so the guard
        // can route to /signin with the right message (C-24).
        clearSession("expired");
        return false;
      }
      setSession(data.accessToken, data.refreshToken ?? refreshToken);
      return true;
    } catch {
      clearSession("expired");
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/** Unwrap the { success, data, error } envelope (or a bare body as fallback). */
async function unwrap<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);

  if (body && typeof body === "object" && "success" in body) {
    if (body.success) return body.data as T;
    const err = body.error ?? {};
    const code = err.code ?? "UNKNOWN";
    // C5/PRD: give a permission denial a consistent user-facing message. Action
    // handlers surface ApiError.message via toast.error(e.message), so this is
    // the copy the user sees on a rejected CTA. Background reads that tolerate a
    // 403 (e.g. tier2 breaches for a dispatcher) catch the error and stay silent.
    const message =
      code === "INSUFFICIENT_SCOPE"
        ? "You don't have permission to perform this action."
        : err.message ?? `${res.status} ${res.statusText}`;
    throw new ApiError(code, err.statusCode ?? res.status, message);
  }
  // Non-enveloped response (shouldn't happen on the BFF, but stay safe).
  if (!res.ok) throw new ApiError(`HTTP_${res.status}`, res.status, res.statusText);
  return body as T;
}

/**
 * Typed request. Attaches Bearer, parses the envelope, and on a 401 refreshes
 * once and retries before giving up. Proactively refreshes a known-expired token
 * before the call (C-22), and normalises transport failures (offline / DNS /
 * timeout) into a stable ApiError("NETWORK") instead of a raw TypeError (B-17).
 */
export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  // C-22: if the token is already past (near) expiry, refresh before firing so
  // we don't waste a guaranteed-401 round trip.
  if (isSessionExpired() && getRefreshToken()) {
    await refreshSession();
  }
  let res: Response;
  try {
    res = await rawFetch(path, init);
    if (res.status === 401 && getRefreshToken()) {
      const ok = await refreshSession();
      if (ok) res = await rawFetch(path, init);
    }
  } catch {
    throw new ApiError("NETWORK", 0, "Unable to connect. Please check your connection and try again.");
  }
  return unwrap<T>(res);
}

/** Build a `?a=1&b=2` query string, skipping empty/undefined/null values.
 *  Array values become REPEATED params (`?k=a&k=b`) — the form the riders
 *  endpoint accepts for multi-value filters like status (CSV is not parsed). */
export function buildQuery(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const v of value) {
        if (v !== undefined && v !== null && v !== "") sp.append(key, String(v));
      }
    } else {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}
