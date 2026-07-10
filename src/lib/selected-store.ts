
export const SELECTED_STORE_KEY = "ft_lm_store";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export function setSelectedStore(storeId: string): void {
  if (typeof document === "undefined" || !storeId) return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${SELECTED_STORE_KEY}=${encodeURIComponent(storeId)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

export function readSelectedStore(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${SELECTED_STORE_KEY}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}
