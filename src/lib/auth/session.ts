// ─────────────────────────────────────────────────────────────────────────────
// Session store — holds the LM access/refresh tokens and the identity decoded
// from the access-token JWT (role from `scope`, `storeIds`, expiry).
//
// Tokens are kept in COOKIES (+ an in-memory cache on the client) so that BOTH
// the client API layer AND server components can read them. Cookies are written
// here on the client (document.cookie); server components read them via
// next/headers in src/lib/api/client.ts. They are intentionally NOT httpOnly —
// the client-side fetch layer + useSession need to read them, so they carry the
// same exposure as the previous localStorage approach, no worse, but are now
// readable during SSR.
// ─────────────────────────────────────────────────────────────────────────────

/** Staff roles carried in the JWT `scope` claim (doc §2). */
export type StaffRole =
  | "lm_dispatcher"
  | "lm_store_manager"
  | "lm_ops_admin"
  | "support_viewer"
  | "operations_manager";

/** The roles that may use this dashboard (B-13: anything else has no access). */
const STAFF_ROLES: readonly StaffRole[] = [
  "lm_dispatcher",
  "lm_store_manager",
  "lm_ops_admin",
  "support_viewer",
  "operations_manager",
];

export function isStaffRole(role: unknown): role is StaffRole {
  return typeof role === "string" && (STAFF_ROLES as readonly string[]).includes(role);
}

export interface Session {
  accessToken:  string;
  refreshToken: string;
  expiresAt:    number;        // ms epoch (0 if unknown)
  role:         StaffRole | null;
  storeIds:     string[];      // may contain "*" (all stores)
  userId:       string | null;
}

export const ACCESS_KEY = "ft_lm_access";
export const REFRESH_KEY = "ft_lm_refresh";

// 7 days — outlives the access token (1h) so a returning user can still refresh.
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

/** Read a cookie value on the client (returns null during SSR / if absent). */
function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** Write a cookie on the client (no-op during SSR — server components can't set). */
function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

/** Delete a cookie on the client. */
function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

// Auth-change broadcast — setSession/clearSession dispatch this so useSession()
// and the route guard react to login, logout, refresh, AND forced session-end
// from the API client (a failed token refresh), in this tab and across tabs.
export const AUTH_CHANGE_EVENT = "ft-auth-change";

/** Why the session ended — lets the sign-in screen show the right message (C-24). */
export type SessionEndReason = "manual" | "expired";
let lastEndReason: SessionEndReason | null = null;

/** The reason the session most recently ended (cleared once read). */
export function takeSessionEndReason(): SessionEndReason | null {
  const r = lastEndReason;
  lastEndReason = null;
  return r;
}

/** localStorage key used purely as a cross-tab signal (NOT token storage). */
const AUTH_PING_KEY = "ft_auth_ping";

function emitAuthChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  // Cookies don't fire the `storage` event, so bump a localStorage key to wake
  // other tabs. Their storage listener calls reloadSession() to re-read cookies.
  try {
    window.localStorage.setItem(AUTH_PING_KEY, String(Date.now()));
  } catch {
    /* storage unavailable — same-tab AUTH_CHANGE_EVENT still fires */
  }
}

let cached: Session | null = null;

/** Drop the in-memory cache and re-read from cookies (use on cross-tab signal). */
export function reloadSession(): Session | null {
  cached = null;
  return loadSession();
}

/** Decode a JWT payload (no verification — display/claims only). */
function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Decode the `storeIds` claim from an access-token JWT (no verification — claims
 * only). Pure + environment-agnostic, so BOTH the client session store and the
 * server-side store resolver (services.ts, reads the cookie via next/headers)
 * decode scope the same way. May contain "*" (all stores).
 */
export function storeIdsFromToken(accessToken: string): string[] {
  const c = decodeJwt(accessToken);
  const storeIds = (c.storeIds ?? c.store_ids ?? []) as unknown;
  return Array.isArray(storeIds) ? (storeIds as string[]) : [];
}

function buildSession(accessToken: string, refreshToken: string): Session {
  const c = decodeJwt(accessToken);
  const scope = (c.scope ?? c.roles) as unknown;
  const role = Array.isArray(scope) ? (scope[0] as StaffRole) : (scope as StaffRole | undefined);
  const storeIds = (c.storeIds ?? c.store_ids ?? []) as string[];
  return {
    accessToken,
    refreshToken,
    expiresAt: typeof c.exp === "number" ? c.exp * 1000 : 0,
    role: role ?? null,
    storeIds: Array.isArray(storeIds) ? storeIds : [],
    userId: (c.sub as string) ?? (c.userId as string) ?? null,
  };
}

/**
 * Current session (client: memory cache → cookies). On the SERVER this returns
 * null — server components read the token directly from cookies via next/headers
 * in the API client; they don't go through this client-side store (and a
 * module-level cache must never hold a token across server requests).
 */
export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  if (cached) return cached;
  const at = readCookie(ACCESS_KEY);
  const rt = readCookie(REFRESH_KEY);
  if (!at || !rt) return null;
  cached = buildSession(at, rt);
  return cached;
}

/** Persist a new session after login or refresh (writes cookies on the client). */
export function setSession(accessToken: string, refreshToken: string): Session {
  cached = buildSession(accessToken, refreshToken);
  lastEndReason = null; // a fresh session supersedes any prior end-reason
  writeCookie(ACCESS_KEY, accessToken);
  writeCookie(REFRESH_KEY, refreshToken);
  emitAuthChange();
  return cached;
}

/**
 * Wipe the session (logout / failed refresh). `reason` lets callers distinguish
 * a deliberate logout from an expiry so the sign-in screen can message it (C-24,
 * C-26). The device id (device.ts) is intentionally NOT cleared — it must stay
 * stable across logins on this browser.
 */
export function clearSession(reason: SessionEndReason = "manual"): void {
  lastEndReason = reason;
  cached = null;
  deleteCookie(ACCESS_KEY);
  deleteCookie(REFRESH_KEY);
  emitAuthChange();
}

export function getAccessToken(): string | null {
  return loadSession()?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return loadSession()?.refreshToken ?? null;
}

export function isAuthenticated(): boolean {
  return loadSession() != null;
}

/**
 * True if the access token is at/near expiry (C-22, C-28). A 30s leeway absorbs
 * client/server clock skew so we refresh just before the token actually lapses.
 * Returns false when expiry is unknown (expiresAt = 0) — we can't assert expiry.
 */
export function isSessionExpired(leewayMs = 30_000): boolean {
  const s = loadSession();
  if (!s || s.expiresAt === 0) return false;
  return Date.now() >= s.expiresAt - leewayMs;
}

/** True if the given store is within the session's scope ("*" = all stores). */
export function canAccessStore(storeId: string): boolean {
  const s = loadSession();
  if (!s) return false;
  return s.role === "lm_ops_admin" || s.storeIds.includes("*") || s.storeIds.includes(storeId);
}
