"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Auth client hook — reactive useSession().
//
// Sign in / sign out now run SERVER-side (src/lib/auth/auth-actions.ts:
// loginAction / logoutAction) — the credentials/logout POSTs happen on the server
// and the token cookies are written there. This module keeps only the client-side
// reactive session hook, which re-reads the (client-readable) token cookies on
// login/logout/refresh and on cross-tab changes. Token refresh on 401 is handled
// transparently by the API client.
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import {
  loadSession,
  reloadSession,
  AUTH_CHANGE_EVENT,
  type Session,
} from "./session";

/** Reactive current session — re-renders on login/logout (and cross-tab changes). */
export function useSession(): Session | null {
  const [session, setSessionState] = React.useState<Session | null>(() => loadSession());
  React.useEffect(() => {
    const sync = () => setSessionState(loadSession());
    // Cross-tab (storage) signal: drop the stale cache, then re-read cookies.
    const onStorage = () => setSessionState(reloadSession());
    sync();
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return session;
}
