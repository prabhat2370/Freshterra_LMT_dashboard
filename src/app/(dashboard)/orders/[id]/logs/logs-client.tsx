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
          // VISUAL-QA (fix C): a CONTINUOUS vertical timeline rail runs down the
          // left gutter (outside the cards) connecting every row dot, like the
          // design. The rail is a single absolutely-positioned line behind the
          // per-row dots; rows sit in a left-padded column so the cards clear it.
          <ol role="list" className="relative mx-auto max-w-[1080px] pl-6">
            {/* Continuous rail: spans from the first dot to the last (inset so it
                stops at the dot centers, not the list edges). */}
            <span
              aria-hidden="true"
              className="absolute left-[3px] top-5 bottom-5 w-px bg-grey-200"
            />
            {logs.map((entry) => (
              <EventLogRow key={entry.id} entry={entry} />
            ))}
          </ol>
        )}
      </main>
    </>
  );
}

// ─── EventLogRow (§3 BUILD, §5.8) ────────────────────────────────────────────
/**
 * One timeline row: a filled green dot sitting on the CONTINUOUS gutter rail
 * (the rail itself is owned by the <ol> — fix C) and a grey rounded content card
 * (grey-50 fill, no border — fix C). Card content (exact per §5.8):
 *   • Top line: "Order {id}" (body-2-bold) + right-aligned timestamp group
 *     (Clock icon + timestamp <time>, caption, text-grey).
 *   • Second line (left): Person icon + actor; "Rider:" + riderName; optional
 *     "Reason:" + reason.
 *   • Second line (right): StatusBadge.
 */
function EventLogRow({ entry }: { entry: LogEntry }) {
  // VISUAL-QA (fix C): emphasize the "soft" Logs status badges (At Risk / Delayed)
  // as SOLID amber/honey fills per the design's all-solid badge treatment in these
  // rows — via the additive StatusBadge `emphasis` prop, leaving the central
  // STATUS_MAP soft treatment used elsewhere (e.g. Order details) unchanged.
  const SOFT_LOG_STATUSES = ["At Risk", "Delayed"] as const;
  const emphasis = (SOFT_LOG_STATUSES as readonly string[]).includes(entry.status)
    ? ("solid" as const)
    : undefined;

  return (
    <li className="relative flex pb-5 last:pb-0">
      {/* Per-row dot, sitting ON the continuous gutter rail (rendered by the <ol>).
          Positioned in the left padding column so cards clear it. */}
      <span
        aria-hidden="true"
        className="absolute -left-6 top-4 size-2 rounded-full bg-brand-500 ring-2 ring-grey-100"
      />

      {/* VISUAL-QA (LG-01 / LG-02 / LG-03): grey-100 (#f3f4f6) card surface, fill
          only NO border, radius 6 (rounded-md, was radius-panel 12), tighter
          padding (p-3) to resolve the 76px row height (was 89px). */}
      <div className="min-w-0 flex-1 rounded-md bg-grey-100 p-3">
        {/* Top line: order id + timestamp. */}
        <div className="flex items-start justify-between gap-3">
          {/* VISUAL-QA (LG-04): order id is Manrope Medium (500), 16/20, ink #131927
              (was Bold 16/24 near-black). */}
          <p className="min-w-0 truncate text-base font-medium leading-5 text-ink">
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
          {/* VISUAL-QA (LG-05): actor/value text is #000000 (labels stay grey). */}
          <p className="min-w-0 text-xs text-black">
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
            <StatusBadge status={entry.status} emphasis={emphasis} />
          </div>
        </div>
      </div>
    </li>
  );
}
