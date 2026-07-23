
import { apiLog } from "@/lib/logger";
import { ACCESS_KEY } from "@/lib/auth/session";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

const STAGING_DEFAULT = "https://api.stage.freshterra.in";

// Fail loud on the server: never let a PROD deploy quietly serve staging data
// because API_PROXY_TARGET was missing at runtime.
if (
  typeof window === "undefined" &&
  process.env.NEXT_PUBLIC_APP_ENV === "PROD" &&
  !process.env.API_PROXY_TARGET
) {
  throw new Error(
    "[client] API_PROXY_TARGET is required when NEXT_PUBLIC_APP_ENV=PROD — " +
      "refusing to fall back to the staging backend.",
  );
}

const SERVER_API_ORIGIN = process.env.API_PROXY_TARGET ?? STAGING_DEFAULT;

export const USE_MOCK = false;

function baseUrl(): string {
  return typeof window === "undefined" ? SERVER_API_ORIGIN : API_BASE_URL;
}

async function getRequestToken(): Promise<string | null> {
  // The client never calls the API directly — all fetches run server-side (in
  // server components / actions) and the access token lives in an httpOnly
  // cookie the browser's JS cannot read. Only the server attaches the Bearer.
  if (typeof window !== "undefined") return null;
  try {
    const { cookies } = await import("next/headers");
    return (await cookies()).get(ACCESS_KEY)?.value ?? null;
  } catch {
    return null;
  }
}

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

export async function fetchBlob(path: string): Promise<Blob> {
  const started = Date.now();
  apiLog.request("GET", path);
  const res = await rawFetch(path);
  if (!res.ok) {
    apiLog.error("GET", path, Date.now() - started, `HTTP ${res.status}`);
    throw new ApiError("EXPORT_FAILED", res.status, `Export failed (${res.status}).`);
  }
  apiLog.success("GET", path, res.status, Date.now() - started);
  return res.blob();
}

// NOTE: Silent token refresh is not performed here. The refresh token is an
// httpOnly cookie readable only server-side, and Next.js forbids setting cookies
// during a server-component render, so a rotated token cannot be persisted mid
// request. On a 401 the request surfaces the error and the client-side AuthGate
// (which watches the session cookie's exp) redirects to /signin. Reintroducing
// silent refresh requires a dedicated route handler — tracked as a follow-up.

async function unwrap<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);

  if (body && typeof body === "object" && "success" in body) {
    if (body.success) return body.data as T;
    const err = body.error ?? {};
    const code = err.code ?? "UNKNOWN";
    const message =
      code === "INSUFFICIENT_SCOPE"
        ? "You don't have permission to perform this action."
        : err.message ?? `${res.status} ${res.statusText}`;
    throw new ApiError(code, err.statusCode ?? res.status, message);
  }
  if (!res.ok) throw new ApiError(`HTTP_${res.status}`, res.status, res.statusText);
  return body as T;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method ?? "GET";
  const started = Date.now();
  apiLog.request(method, path, init?.body);

  let res: Response;
  try {
    res = await rawFetch(path, init);
  } catch (e) {
    apiLog.error(method, path, Date.now() - started, e);
    throw new ApiError("NETWORK", 0, "Unable to connect. Please check your connection and try again.");
  }
  try {
    const data = await unwrap<T>(res);
    apiLog.success(method, path, res.status, Date.now() - started);
    return data;
  } catch (e) {
    apiLog.error(method, path, Date.now() - started, e);
    throw e;
  }
}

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
