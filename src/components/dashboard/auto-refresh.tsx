"use client";

// ─────────────────────────────────────────────────────────────────────────────
// <AutoRefresh> — drop-in 2-minute background poll for a page (FRES-812 rollout).
//
// Calls router.refresh() on an interval, which re-runs the current route's server
// component with the SAME URL — re-fetching its data and reconciling it into the
// tree without a full reload (filters, scroll, open drawers/dialogs and local
// input state are preserved, since React keeps client component state across a
// refresh). This is the same mechanism the mutation handlers already use.
//
// Renders nothing. Drop it anywhere on a page (server or client component):
//   <AutoRefresh />                      // default 2 min
//   <AutoRefresh paused={isDirty} />     // skip ticks while the user has unsaved edits
//
// A tick is skipped when:
//   • the browser tab is backgrounded (no point polling an unseen tab),
//   • a navigation/refresh is already in flight (isPending), or
//   • `paused` is true (caller-controlled — e.g. an open, dirty form).
// Refs hold the latest guard values so the timer isn't reset on every render.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

interface AutoRefreshProps {
  /** Poll interval in ms. Defaults to 2 minutes. */
  intervalMs?: number;
  /** When true, ticks are skipped (e.g. user has unsaved edits open). */
  paused?: boolean;
}

export function AutoRefresh({ intervalMs = 120_000, paused = false }: AutoRefreshProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const skipRef = useRef(false);
  useEffect(() => {
    skipRef.current = isPending || paused;
  }, [isPending, paused]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (skipRef.current) return;
      startTransition(() => router.refresh());
    }, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
