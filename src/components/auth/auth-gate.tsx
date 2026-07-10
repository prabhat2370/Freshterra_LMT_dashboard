"use client";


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
      if (pathname && pathname !== "/signin") params.set("returnTo", pathname);
      const reason = takeSessionEndReason() ?? (isSessionExpired() ? "expired" : null);
      if (reason) params.set("reason", reason);

      const qs = params.toString();
      router.replace(qs ? `/signin?${qs}` : "/signin");
    };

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
