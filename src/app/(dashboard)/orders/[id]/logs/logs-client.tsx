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
import { Clock, CircleUser } from "lucide-react";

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
        // Fixed 48px header to match the Deliveries board exactly. min-h-0 clears the
        // detail bar's 93px floor; h-[48px] + py-0 pins the height (title-only header,
        // so the content fits the 48px bar with room to spare).
        className="min-h-0 h-[48px] py-0"
        title="Order Logs"
        backHref={`/orders/${encodeURIComponent(orderId)}`}
        // ?logout=1 marks this as a logout boundary so /signin clears the session
        // (vs. bouncing an already-authenticated visitor straight to /dashboard).
        onLogout={() => router.push("/signin?logout=1")}
      />

      {/* Scrollable body (the layout's main column is overflow-hidden). */}
      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 py-4">
        {/* §5.8: a single card-less vertical list of EventLogRow items.
            Ordered list for a11y (CONSTRAINTS). */}
        {logs.length === 0 ? (
          <p className="text-sm text-text-secondary">No events logged for this order yet.</p>
        ) : (
          <div className="rounded-xl bg-white p-4">
            <ol role="list" className="flex flex-col">
              {logs.map((entry) => (
                <EventLogRow key={entry.id} entry={entry} />
              ))}
            </ol>
          </div>
        )}
      </main>
    </>
  );
}

/**
 * Saleor global IDs are base64-encoded strings like "VXNlcjozMw--" (User:3w).
 * Saleor uses "--" as base64 padding instead of "==". Attempt to decode and
 * return a role label; fall back to the raw value if it isn't a known pattern.
 */
function sanitizeActor(actor: string): string {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actor)) {
    return "System";
  }
  try {
    const decoded = atob(actor.replace(/--$/, "==").replace(/-$/, "="));
    if (decoded.startsWith("User:"))       return "User";
    if (decoded.startsWith("Dispatcher:")) return "Dispatcher";
    if (decoded.startsWith("Rider:"))      return "Rider";
  } catch { /* not base64 — fall through */ }
  return actor;
}

// ─── EventLogRow (§3 BUILD, §5.8) ────────────────────────────────────────────
function EventLogRow({ entry }: { entry: LogEntry }) {
  // VISUAL-QA (fix C): emphasize the "soft" Logs status badges (At Risk / Delayed)
  // as SOLID amber/honey fills per the design's all-solid badge treatment in these
  // rows — via the additive StatusBadge `emphasis` prop, leaving the central
  // STATUS_MAP soft treatment used elsewhere (e.g. Order details) unchanged.
  const SOFT_LOG_STATUSES = ["At Risk", "Delayed"] as const;
  const emphasis = (SOFT_LOG_STATUSES as readonly string[]).includes(entry.status)
    ? ("solid" as const)
    : undefined;

  const actorLabel = sanitizeActor(entry.actor);

  return (
    <li className="flex gap-4">
      {/* 60×94px left gutter (Figma: fixed 60px wide, hug 94px, gap 4px).
          Dot at top-4 + connecting line fill remaining height. */}
      <div className="flex w-[60px] shrink-0 flex-col items-center gap-1 pl-4 pt-4">
        <span
          aria-hidden="true"
          className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-grey-100"
        >
          <span className="size-2 rounded-full bg-brand-500" />
        </span>
        <span aria-hidden="true" className="w-px flex-1 bg-grey-200" />
      </div>

      <div className="min-w-0 flex-1">
        {/* Top container: 76px content area */}
        <div className="flex h-[76px] flex-col justify-center rounded-md bg-grey-100 px-3">
          {/* Top line: order id + timestamp. */}
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate text-base font-medium leading-5 text-ink">
              Order {entry.orderId}
            </p>
            <span className="flex shrink-0 items-center gap-1 text-xs text-text-grey">
              <Clock className="h-[14px] w-[14px] shrink-0" aria-hidden="true" />
              <time>{entry.timestamp}</time>
            </span>
          </div>

          {/* Second line: actor + rider (+ optional reason) on the left, badge right. */}
          <div className="mt-2 flex items-start justify-between gap-3">
            <p className="min-w-0 text-xs text-black">
              <span className="inline-flex items-center gap-1 align-middle font-normal leading-[140%] text-black">
                <CircleUser className="h-4 w-4 shrink-0 text-text-grey" aria-hidden="true" />
                {actorLabel}
              </span>
              <span className="mx-2 text-text-grey" aria-hidden="true">·</span>
              <span>
                <span className="font-normal leading-[140%] text-text-grey">Rider:</span>{" "}
                <span className="font-bold leading-4 text-black">{entry.riderName}</span>
              </span>
              {entry.reason && (
                <>
                  <span className="mx-2 text-text-grey" aria-hidden="true">·</span>
                  <span>
                    <span className="font-normal leading-[140%] text-text-grey">Reason:</span>{" "}
                    <span className="font-bold leading-4 text-black">{entry.reason}</span>
                  </span>
                </>
              )}
            </p>
            <div className="shrink-0">
              <StatusBadge status={entry.status} emphasis={emphasis} className="w-[108px]" />
            </div>
          </div>
        </div>

        {/* Bottom spacer: 18px */}
        <div className="h-[18px]" />
      </div>
    </li>
  );
}
