"use client";

// AuthGate — the client-side route guard for the (dashboard) shell (E-34).
//
// Active only in LIVE mode (a real API base URL is configured). In mock mode the
// app stays open with no forced login, preserving the local dev/demo flow.
//
// Responsibilities:
//   • E-34: redirect to /signin when there is no session (or it has expired).
//   • E-36: carry the attempted path as ?returnTo= so the user lands back there
//           after signing in.
//   • E-37 / C-24: re-check on auth-change + storage events, so a logout (this
//           tab or another) or a failed token refresh in the API client kicks
//           the user out immediately — and a back-button into a cached page
//           re-runs the check on mount.
//
// The token lives in localStorage (client-only), so this guard is a client
// component rather than middleware — Next middleware can't read it.

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { USE_MOCK } from "@/lib/api/client";
import {
  isAuthenticated,
  isSessionExpired,
  takeSessionEndReason,
  reloadSession,
  AUTH_CHANGE_EVENT,
} from "@/lib/auth/session";

export function AuthGate() {
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (USE_MOCK) return;

    const check = () => {
      if (isAuthenticated() && !isSessionExpired()) return;

      const params = new URLSearchParams();
      // E-36: only round-trip a real in-app path (never /signin itself).
      if (pathname && pathname !== "/signin") params.set("returnTo", pathname);
      // C-24: prefer the explicit end-reason; an expired-but-not-yet-cleared
      // token still reads as a session expiry to the user.
      const reason = takeSessionEndReason() ?? (isSessionExpired() ? "expired" : null);
      if (reason) params.set("reason", reason);

      const qs = params.toString();
      router.replace(qs ? `/signin?${qs}` : "/signin");
    };

    // Cross-tab (storage) signal: re-read cookies (drop stale cache) before check.
    const onStorage = () => { reloadSession(); check(); };

    check();
    window.addEventListener(AUTH_CHANGE_EVENT, check);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, check);
      window.removeEventListener("storage", onStorage);
    };
  }, [router, pathname]);

  return null;
}

export default AuthGate;
