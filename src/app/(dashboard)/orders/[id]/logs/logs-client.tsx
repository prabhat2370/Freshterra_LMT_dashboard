"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Logs — client view (spec §5.8). DEV E.
//
// Renders the detail TopBar (with a logout handler — §5.8 right side is the
// Arrow-Exit icon only, no location/settings) and the vertical event-log
// timeline. Kept as a client component ONLY because TopBar's onLogout needs a
// handler (router.push); the order-id validation + fetch stay in the server
// page (page.tsx).
//
// EventLogRow is a screen-local composite (§3 BUILD verdict: "Logs"). The left
// rail (green dot + connector) reuses the §5.2 OrderTimeline rail pattern.
// Status pill → shared StatusBadge (all five LogStatus values are in its map).
//
// a11y (CONSTRAINTS): the log is an ORDERED LIST (<ol>); each timestamp is a
// <time> element.
//
// Tokens only (§4) — no raw hex, no arbitrary [Npx].
// ─────────────────────────────────────────────────────────────────────────────

import { useRouter } from "next/navigation";
import { Clock, User } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import type { LogEntry } from "@/types/dashboard";

export interface LogsClientProps {
  /** Canonical order id (already validated server-side). Used for the back link. */
  orderId: string;
  /** Event log entries (§5.8), pre-fetched on the server. */
  logs: LogEntry[];
}

export function LogsClient({ orderId, logs }: LogsClientProps) {
  const router = useRouter();

  return (
    <>
      {/* §5.8 TopBar (detail variant): back-arrow + "Logs" title + logout icon.
          Back → the order you came from; id is ENCODED (house rule — order ids
          contain '#'). No location selector / settings icon on this frame. */}
      <TopBar
        variant="detail"
        title="Logs"
        backHref={`/orders/${encodeURIComponent(orderId)}`}
        // Matches the built Express Hub logout target (/sign-in); no real auth
        // (OQ-10 — mock-only). Wired per §5.8 "onLogout wired".
        onLogout={() => router.push("/signin")}
      />

      {/* Scrollable body (the layout's main column is overflow-hidden). */}
      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 p-6">
        {/* §5.8: a single card-less vertical list of EventLogRow items.
            Ordered list for a11y (CONSTRAINTS). */}
        {logs.length === 0 ? (
          // Empty state is NOT in the design (§5.8 shows a static populated list,
          // no empty/loading/filter affordance). Minimal token-styled fallback so
          // an order with no events doesn't render a blank page.
          // gap-comment(§5.8): empty/loading states undesigned (OQ-5).
          <p className="text-sm text-text-secondary">No events logged for this order yet.</p>
        ) : (
          <ol role="list" className="mx-auto max-w-[1080px]">
            {logs.map((entry, i) => (
              <EventLogRow
                key={entry.id}
                entry={entry}
                isLast={i === logs.length - 1}
              />
            ))}
          </ol>
        )}
      </main>
    </>
  );
}

// ─── EventLogRow (§3 BUILD, §5.8) ────────────────────────────────────────────
/**
 * One timeline row: left rail (filled green dot + connector, §5.2 pattern) and a
 * grey rounded content card. Card content (exact per §5.8):
 *   • Top line: "Order {id}" (body-2-bold) + right-aligned timestamp group
 *     (Clock icon + timestamp <time>, caption, text-grey).
 *   • Second line (left): Person icon + actor; "Rider:" + riderName; optional
 *     "Reason:" + reason.
 *   • Second line (right): StatusBadge.
 */
function EventLogRow({ entry, isLast }: { entry: LogEntry; isLast: boolean }) {
  return (
    <li className="flex gap-3 pb-5 last:pb-0">
      {/* Left rail: filled green dot + connector (§5.8 / reused §5.2 pattern). */}
      <div className="flex flex-col items-center pt-4" aria-hidden="true">
        <span className="size-2 shrink-0 rounded-full bg-brand-500" />
        {!isLast && <span className="mt-1 w-px flex-1 bg-grey-200" />}
      </div>

      {/* Grey rounded content card. */}
      <div className="min-w-0 flex-1 rounded-[length:var(--radius-panel)] border border-grey-200 bg-grey-50 p-4">
        {/* Top line: order id + timestamp. */}
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-base font-bold text-foreground">
            Order {entry.orderId}
          </p>
          <span className="flex shrink-0 items-center gap-1 text-xs text-text-grey">
            <Clock className="h-[14px] w-[14px] shrink-0" aria-hidden="true" />
            {/* timestamp is a single combined string in LogEntry
                ("June 10th, 2026 · 2:30 PM") — the §5.8 split clock/date/time is
                presentational; render the stored value in a <time> (a11y). */}
            <time>{entry.timestamp}</time>
          </span>
        </div>

        {/* Second line: actor + rider (+ optional reason) on the left, badge right. */}
        <div className="mt-2 flex items-start justify-between gap-3">
          <p className="min-w-0 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-1 align-middle">
              <User className="h-[14px] w-[14px] shrink-0 text-text-grey" aria-hidden="true" />
              {entry.actor}
            </span>
            <span className="mx-2 text-text-grey" aria-hidden="true">
              ·
            </span>
            <span>
              <span className="text-text-grey">Rider:</span> {entry.riderName}
            </span>
            {entry.reason && (
              <>
                <span className="mx-2 text-text-grey" aria-hidden="true">
                  ·
                </span>
                <span>
                  <span className="text-text-grey">Reason:</span> {entry.reason}
                </span>
              </>
            )}
          </p>

          <div className="shrink-0">
            <StatusBadge status={entry.status} />
          </div>
        </div>
      </div>
    </li>
  );
}
