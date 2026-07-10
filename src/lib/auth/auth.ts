"use client";


import * as React from "react";
import {
  loadSession,
  reloadSession,
  AUTH_CHANGE_EVENT,
  type Session,
} from "./session";

export function useSession(): Session | null {
  const [session, setSessionState] = React.useState<Session | null>(() => loadSession());
  React.useEffect(() => {
    const sync = () => setSessionState(loadSession());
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
