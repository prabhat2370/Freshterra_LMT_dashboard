
const LOG_ENABLED = process.env.NEXT_PUBLIC_APP_ENV === "DEV";

const ctx = (): string => (typeof window === "undefined" ? "server" : "client");

const SENSITIVE_KEY = /pass|otp|token|secret|authorization/i;

function safeBody(body?: BodyInit | null): unknown {
  if (body == null) return undefined;
  if (typeof body !== "string") return `«${(body as object).constructor?.name ?? "non-string body"}»`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body.length > 500 ? body.slice(0, 500) + "…" : body;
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
  enabled: LOG_ENABLED,

  request(method: string, path: string, body?: BodyInit | null): void {
    if (!LOG_ENABLED) return;
    try {
      const b = safeBody(body);
      console.log(`[API →] ${method} ${path} (${ctx()})`, b === undefined ? "" : b);
    } catch {
    }
  },

  success(method: string, path: string, status: number, ms: number): void {
    if (!LOG_ENABLED) return;
    try {
      console.log(`[API ✓] ${method} ${path} → ${status} in ${ms}ms`);
    } catch {
    }
  },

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
    }
  },
};
