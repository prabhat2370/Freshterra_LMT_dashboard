"use client";

// Error boundary for the (dashboard) segment — catches errors thrown by the
// server-rendered detail pages (rider/order detail, logs) and any uncaught
// client error, so a failed API call degrades to a friendly retry screen
// instead of crashing to Next's error overlay (dev) / a blank 500 (prod).
//
// Renders INSIDE (dashboard)/layout.tsx, so the sidebar stays put.

import * as React from "react";
import { RotateCcw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Surface for debugging; replace with real logging when wired.
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-grey-100 p-8 text-center">
      <div className="max-w-md">
        <h2 className="text-lg font-bold text-ink">Something went wrong</h2>
        <p className="mt-2 text-sm text-text-secondary">
          We couldn’t load this page. The service may be temporarily unavailable.
          Please try again.
        </p>
      </div>
      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-2 rounded-md bg-brand-500 px-4 py-2 text-sm font-medium text-status-fg hover:opacity-90"
      >
        <RotateCcw className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}
