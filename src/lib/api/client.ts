// ─────────────────────────────────────────────────────────────────────────────
// API client — the single place that talks to the backend.
//
// HOW TO GO LIVE (no component changes needed):
//   1. Set NEXT_PUBLIC_API_BASE_URL to your backend origin, e.g.
//        NEXT_PUBLIC_API_BASE_URL=https://api.freshterra.com
//   2. Set NEXT_PUBLIC_USE_MOCK=false  (or just leave it unset once a base URL
//      is configured — mock auto-disables when a base URL is present).
//   3. Make sure each endpoint in ENDPOINTS returns the typed shape documented in
//      src/types/dashboard.ts. That's it — every page already reads through the
//      service layer (src/lib/services.ts), which calls this client.
//
// While NEXT_PUBLIC_USE_MOCK is "true" (the default when no base URL is set) the
// service layer returns local mock data and this client is never hit, so the UI
// runs with zero backend.
// ─────────────────────────────────────────────────────────────────────────────

/** Backend origin. Empty string = same-origin (Next.js route handlers / proxy). */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

/**
 * When true, the service layer serves local mock data instead of calling the
 * network. Defaults to true until a real base URL is configured, so the app runs
 * out-of-the-box. Force it either way with NEXT_PUBLIC_USE_MOCK ("true"/"false").
 */
export const USE_MOCK =
  process.env.NEXT_PUBLIC_USE_MOCK === "true" ||
  (process.env.NEXT_PUBLIC_USE_MOCK !== "false" && API_BASE_URL === "");

/** Error thrown for non-2xx responses; carries the HTTP status for callers. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * Typed fetch wrapper. Prefixes API_BASE_URL, sends/receives JSON, throws
 * ApiError on non-2xx, and returns the parsed body (or undefined for 204).
 */
export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    // Default to JSON; callers can override via init.headers.
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    // TODO(api): add credentials/auth headers here once auth lands, e.g.
    //   credentials: "include",  or  Authorization: `Bearer ${token}`.
    cache: "no-store",
    ...init,
  });

  if (!res.ok) {
    throw new ApiError(res.status, `${res.status} ${res.statusText} — ${path}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Build a `?a=1&b=2` query string, skipping empty/undefined/null values. */
export function buildQuery(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}
