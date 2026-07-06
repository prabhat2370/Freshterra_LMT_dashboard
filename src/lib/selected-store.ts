// ─────────────────────────────────────────────────────────────────────────────
// Selected-store cookie — the "shared board-selected store" the navbar store
// switcher writes on every page (Deliveries / Riders / Settings). Each page uses
// a DIFFERENT URL param for the store (?storeId= vs ?warehouse=) and the sidebar
// links are plain (/dashboard, /riders, …), so without a shared persisted value an
// all-stores admin's selection is lost on navigation and every page falls back to
// the first store. This cookie carries the last explicit selection across pages;
// getDefaultStoreId() (services.ts) prefers it when the URL has no store param.
//
// Not httpOnly — same exposure as the auth cookies (readable during SSR + client).
// ─────────────────────────────────────────────────────────────────────────────

export const SELECTED_STORE_KEY = "ft_lm_store";

// 7 days — matches the auth cookies so the selection survives a returning session.
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

/** Persist the user's selected store (client only; no-op during SSR). */
export function setSelectedStore(storeId: string): void {
  if (typeof document === "undefined" || !storeId) return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${SELECTED_STORE_KEY}=${encodeURIComponent(storeId)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

/** Read the selected store on the client (null during SSR / if absent). */
export function readSelectedStore(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${SELECTED_STORE_KEY}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}
