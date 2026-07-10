// ─────────────────────────────────────────────────────────────────────────────
// Centralized, env-gated API logger.
//
// Logging is ON only when NEXT_PUBLIC_APP_ENV === "DEV". In a PROD build the
// var is inlined at build time, so LOG_ENABLED is a constant `false` and every
// guarded call below is dead code (zero runtime cost, nothing printed).
//
// Every log is wrapped in its own try/catch: a fault in logging (bad body,
// circular ref, console override) must NEVER break or slow a real API call.
//
// NEXT_PUBLIC_ → available BOTH in the browser console (client component calls)
// and the server/dev-server terminal (SSR calls), since apiRequest runs in both.
// ─────────────────────────────────────────────────────────────────────────────

const LOG_ENABLED = process.env.NEXT_PUBLIC_APP_ENV === "DEV";

// server (SSR / terminal) vs client (browser console) — helps locate the log.
const ctx = (): string => (typeof window === "undefined" ? "server" : "client");

// Keys whose values are redacted before a request body is logged — passwords,
// OTPs, and any token/secret. Bodies are logged (per request), but secrets are
// never printed even in DEV.
const SENSITIVE_KEY = /pass|otp|token|secret|authorization/i;

/** Parse + redact a request body for safe logging. Never throws. */
function safeBody(body?: BodyInit | null): unknown {
  if (body == null) return undefined;
  // Only JSON string bodies are introspected; other BodyInit types (FormData,
  // Blob, streams) are reported by kind rather than dumped.
  if (typeof body !== "string") return `«${(body as object).constructor?.name ?? "non-string body"}»`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body.length > 500 ? body.slice(0, 500) + "…" : body; // non-JSON string
  }
  try {
    return JSON.parse(
      JSON.stringify(parsed, (key, value) => (SENSITIVE_KEY.test(key) ? "«redacted»" : value)),
    );
  } catch {
    return "«unserializable body»";
  }
}

export const apiLog = {
  /** True when API logging is active (DEV). Exposed for callers that want to guard extra work. */
  enabled: LOG_ENABLED,

  /** Log an outgoing request: method, path, (redacted) body. */
  request(method: string, path: string, body?: BodyInit | null): void {
    if (!LOG_ENABLED) return;
    try {
      const b = safeBody(body);
      console.log(`[API →] ${method} ${path} (${ctx()})`, b === undefined ? "" : b);
    } catch {
      /* logging must never break a request */
    }
  },

  /** Log a successful response: HTTP status + round-trip duration. */
  success(method: string, path: string, status: number, ms: number): void {
    if (!LOG_ENABLED) return;
    try {
      console.log(`[API ✓] ${method} ${path} → ${status} in ${ms}ms`);
    } catch {
      /* noop */
    }
  },

  /** Log a failed request (network error or non-success envelope) + duration.
   *  Uses console.log (NOT console.error): Next.js's dev error overlay intercepts
   *  console.error — including server-side ones it pipes to the browser — and pops
   *  full-screen. These API errors are HANDLED by callers (caught / redirect on
   *  401), so surfacing them as an overlay is noise. Log a concise summary
   *  (code/status/message) rather than the raw Error so no stack-trace dump. */
  error(method: string, path: string, ms: number, err: unknown): void {
    if (!LOG_ENABLED) return;
    try {
      const e = err as { code?: string; status?: number; message?: string } | null;
      const summary =
        e && (e.code || e.status)
          ? `${e.code ?? "ERROR"} (${e.status ?? "?"}): ${e.message ?? ""}`.trim()
          : String((e && e.message) ?? err);
      console.log(`[API ✗] ${method} ${path} failed in ${ms}ms — ${summary}`);
    } catch {
      /* noop */
    }
  },
};
