"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

interface AutoRefreshProps {
  intervalMs?: number;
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
