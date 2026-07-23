
export type StaffRole =
  | "lm_dispatcher"
  | "lm_store_manager"
  | "lm_ops_admin"
  | "support_viewer"
  | "operations_manager";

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
  expiresAt: number;
  role:      StaffRole | null;
  storeIds:  string[];
  userId:    string | null;
}

export const ACCESS_KEY = "ft_lm_access";
export const REFRESH_KEY = "ft_lm_refresh";
// Non-sensitive mirror of the session (role / storeIds / exp / userId) that
// client code may read for UI gating. Contains NO tokens — the access and
// refresh tokens live in httpOnly cookies the browser's JS cannot read.
export const SESSION_KEY = "ft_lm_session";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export const AUTH_CHANGE_EVENT = "ft-auth-change";

export type SessionEndReason = "manual" | "expired";
let lastEndReason: SessionEndReason | null = null;

export function takeSessionEndReason(): SessionEndReason | null {
  const r = lastEndReason;
  lastEndReason = null;
  return r;
}

const AUTH_PING_KEY = "ft_auth_ping";

function emitAuthChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  try {
    window.localStorage.setItem(AUTH_PING_KEY, String(Date.now()));
  } catch {
  }
}

let cached: Session | null = null;

export function reloadSession(): Session | null {
  cached = null;
  return loadSession();
}

function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function storeIdsFromToken(accessToken: string): string[] {
  const c = decodeJwt(accessToken);
  const storeIds = (c.storeIds ?? c.store_ids ?? []) as unknown;
  return Array.isArray(storeIds) ? (storeIds as string[]) : [];
}

// Server-side helper: derive the non-sensitive public session from the access
// JWT. Called at login to populate the SESSION_KEY cookie.
export function publicSessionFromToken(accessToken: string): Session {
  const c = decodeJwt(accessToken);
  const scope = (c.scope ?? c.roles) as unknown;
  const role = Array.isArray(scope) ? (scope[0] as StaffRole) : (scope as StaffRole | undefined);
  const storeIds = (c.storeIds ?? c.store_ids ?? []) as string[];
  return {
    expiresAt: typeof c.exp === "number" ? c.exp * 1000 : 0,
    role: role ?? null,
    storeIds: Array.isArray(storeIds) ? storeIds : [],
    userId: (c.sub as string) ?? (c.userId as string) ?? null,
  };
}

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  if (cached) return cached;
  const raw = readCookie(SESSION_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Session>;
    cached = {
      expiresAt: typeof s.expiresAt === "number" ? s.expiresAt : 0,
      role: (s.role as StaffRole) ?? null,
      storeIds: Array.isArray(s.storeIds) ? s.storeIds : [],
      userId: s.userId ?? null,
    };
    return cached;
  } catch {
    return null;
  }
}

export function clearSession(reason: SessionEndReason = "manual"): void {
  lastEndReason = reason;
  cached = null;
  // Only the readable mirror can be cleared from JS; the httpOnly token cookies
  // are cleared server-side by logoutAction (or expire on their own).
  deleteCookie(SESSION_KEY);
  emitAuthChange();
}

export function isAuthenticated(): boolean {
  return loadSession() != null;
}

export function isSessionExpired(leewayMs = 30_000): boolean {
  const s = loadSession();
  if (!s || s.expiresAt === 0) return false;
  return Date.now() >= s.expiresAt - leewayMs;
}

export function canAccessStore(storeId: string): boolean {
  const s = loadSession();
  if (!s) return false;
  return s.role === "lm_ops_admin" || s.storeIds.includes("*") || s.storeIds.includes(storeId);
}
