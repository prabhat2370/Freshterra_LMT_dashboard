// ─────────────────────────────────────────────────────────────────────────────
// Order details — spec §5.2 (`188:4078`), screen #2, complexity M.
// DEV C deliverable. Boundary: src/app/(dashboard)/orders/** ONLY.
//
// Server component: validates the route param (decodeURIComponent → canonical
// MOCK_ORDERS lookup → notFound() on unknown — HARD requirement, order ids
// contain '#' so the route segment is percent-encoded e.g. /orders/%2312456).
//
// Shell contract: Dev A's (dashboard)/layout.tsx provides the SIDEBAR + MAIN
// column only (§5.2 expanded sidebar + online-rider slot live there). This page
// therefore renders ONLY its own <TopBar variant="detail"> (back → /dashboard,
// title = order id, badges = monitoring + status StatusBadges) + the body, per
// the layout contract. We do NOT edit the layout and do NOT render a second
// sidebar/shell.
//
// Tokens only (§4). Reuses shared primitives (TopBar, StatusBadge, ui/Card,
// ui/Button). No cross-boundary imports into riders/** (Dev B) — the Reassign
// drawer is theirs; see the gap-comment on the Reassign trigger below.
// ─────────────────────────────────────────────────────────────────────────────

import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { OrderActions } from "./order-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MOCK_ORDERS } from "@/lib/dashboard-mock";
import type { Order } from "@/types/dashboard";

// Order ids may contain '#'/spaces → the route segment is encoded. Decode and
// validate against the canonical mock; unknown → notFound() (spec HARD req).
// Mirrors the fetch* service pattern (§6) so swapping mock→GET /api/orders/:id
// later is a one-line body change.
async function fetchOrderById(id: string): Promise<Order | null> {
  // TODO(api): const res = await fetch(`/api/orders/${encodeURIComponent(id)}`);
  //            return res.ok ? res.json() : null;
  return MOCK_ORDERS.find((o) => o.id === id) ?? null;
}

// Next.js 16 App Router: dynamic route params are a Promise.
interface OrderDetailsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailsPage({ params }: OrderDetailsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const order = await fetchOrderById(id);
  if (!order) notFound();

  // §5.2 TopBar meta: "Fresh Mart · Slot: 2:30-3:30 PM". Slot/merchant are not in
  // the canonical Order type (§6) → GAP (OQ-9 taxonomy / data shape). We derive a
  // best-effort slot line from the order time; the "Fresh Mart" merchant is a
  // fixed design string (no field in the type).
  // gap-comment(OQ): merchant + delivery slot fields absent from Order — confirm
  // data source with Architect; rendered from a static label + orderTime for now.
  const merchant = "Fresh Mart";

  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <>
      {/* §5.2 TopBar (detail variant) — back → /dashboard, title = order id,
          badges = monitoring + status. Sidebar/main shell come from the layout. */}
      <TopBar
        variant="detail"
        backHref="/dashboard" // §5.2 back-arrow → Express Hub (layout contract)
        title={`DN ${order.id}`} // §5.2 "DN #12456"
        badges={
          <>
            {/* §5.2: monitoring badge (At Risk amber) + status badge (Out for
                Delivery blue). Both text-visible (a11y, CONSTRAINTS). */}
            <StatusBadge status={order.monitoringStatus} />
            <StatusBadge status={order.status} />
            <span className="ml-1 truncate text-sm text-text-secondary">
              {merchant} · Slot: {order.orderTime}
            </span>
          </>
        }
      />

      {/* Scrollable body region (the layout's main column is overflow-hidden). */}
      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 p-6">
        {/* Two-column body (§5.2). Single-column stack below the design's 1440px
            desktop target (OQ-8 responsive undesigned → graceful stack). */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        {/* ── LEFT COLUMN ─────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          {/* Customer Details (§5.2: Name / Number / Location grid).
              Number is not on the canonical Order type (§6) → GAP, omitted; we
              render Name + Location from available fields. */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-base font-bold text-foreground">
              Customer Details
            </h2>
            <InfoGrid
              fields={[
                { label: "Name", value: order.customerName },
                // gap-comment(OQ): customer "Number" absent from Order type (§6).
                { label: "Location", value: order.fullAddress },
              ]}
            />
          </Card>

          {/* Assigned Rider (§5.2: Name / Number). Null → Unassigned (§5.1 copy). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-base font-bold text-foreground">
              Assigned Rider
            </h2>
            {order.rider ? (
              <InfoGrid
                fields={[
                  { label: "Name", value: order.rider.name },
                  { label: "Number", value: order.rider.phone },
                ]}
              />
            ) : (
              <p className="text-sm text-text-secondary">Unassigned</p>
            )}
          </Card>

          {/* Order Items (§5.2: rows w/ thumbnail + name + Qty + ₹price; footer
              Total Weight / Total Qty / Total Amount).
              GAP: canonical OrderItem (§6) has only { name, qty } — no per-item
              price, image, or weight. We render name + Qty as a simple list (the
              design's thumbnail/price columns have no backing data → omitted,
              gap-commented). Footer shows Total Qty + Total Amount (orderValue);
              Total Weight has no field → omitted. */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-base font-bold text-foreground">
              Order Items ({order.items.length})
            </h2>
            <ul className="divide-y divide-grey-200" role="list">
              {order.items.map((item, i) => (
                <li
                  key={`${item.name}-${i}`}
                  className="flex items-center justify-between py-3"
                >
                  {/* gap-comment(§6/OQ): no item thumbnail or price in data. */}
                  <span className="min-w-0 truncate text-sm font-medium text-foreground">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-sm text-text-secondary">
                    Qty {item.qty}
                  </span>
                </li>
              ))}
            </ul>
            {/* Totals footer */}
            <div className="mt-4 flex items-center justify-between border-t border-grey-200 pt-4 text-sm">
              {/* gap-comment(§6): Total Weight has no backing field → omitted. */}
              <span className="text-text-secondary">Total Qty</span>
              <span className="font-bold text-foreground">{totalQty}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-text-secondary">Total Amount</span>
              <span className="font-bold text-foreground">
                ₹{order.orderValue.toLocaleString("en-IN")}
              </span>
            </div>
          </Card>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          {/* DelayBanner (§5.2, amber). Shown only when monitoring is not "On
              Time" (delay-banner shown/hidden is a §5.2 state).
              GAP: exact "+18 min" delay magnitude / "Expected delivery 3:03 PM"
              are not computable from the canonical Order type (§6 has only `eta`
              display string, no current-delay field) → we surface `eta` and a
              generic delay line, gap-commented. */}
          {order.monitoringStatus !== "On Time" && (
            <div
              role="status"
              // VISUAL-QA (OD-03 / OD-11): white bg, full 1px border + 4px left
              // accent in honey #e39b08, headline text honey (was amber-50 tint /
              // amber-200 border / 1px / dark headline).
              className="flex gap-3 rounded-[length:var(--radius-panel)] border border-honey border-l-4 bg-background p-4"
            >
              <AlertTriangle
                className="h-5 w-5 shrink-0 text-honey"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-honey">
                  {/* gap-comment(§6): delay minutes not in data; copy generalized
                      from the §5.2 design string "Order is +18 min behind schedule". */}
                  Order is behind schedule
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  Expected delivery {order.eta} ·{" "}
                  {order.monitoringStatus === "Breach"
                    ? "SLA breached"
                    : "at risk of delay"}
                </p>
              </div>
            </div>
          )}

          {/* Actions card (§5.2 + §5.3) — client island wiring the
              Assign/Reassign trigger to Dev B's ReassignRiderDrawer
              (post-merge supervisor wiring). */}
          <OrderActions
            orderId={order.id}
            riderName={order.rider?.name ?? null}
          />

          {/* Order Timeline (§5.2: vertical dots, filled = done, last hollow =
              future). Rendered as an ORDERED LIST (a11y / CONSTRAINTS). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">
                Order Timeline
              </h2>
              {/* "Detail Log →" link (§5.2 → navigates to Logs screen #4,
                  §5.10 route /orders/[id]/logs). Id is ENCODED (house rule —
                  order ids contain '#'). Visual identical to the prior no-op
                  span. */}
              <Link
                href={`/orders/${encodeURIComponent(order.id)}/logs`}
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-500"
              >
                Detail Log
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <OrderTimeline order={order} />
          </Card>
          </div>
        </div>
      </main>
    </>
  );
}

// ─── Local composites (Order-details only; not shared primitives) ────────────

/** InfoFieldGrid (§3, used by §5.2): small grey label over bold value. */
function InfoGrid({
  fields,
}: {
  fields: { label: string; value: string }[];
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {fields.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-normal text-text-grey">{label}</dt>
          <dd className="mt-1 break-words text-sm font-bold text-foreground">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * OrderTimeline (§3 OrderTimeline composite, §5.2): vertical dot connector.
 * Filled green dots for recorded events; a trailing hollow dot represents the
 * "Expected Delivery" future step (§5.2). Ordered list for a11y.
 */
function OrderTimeline({ order }: { order: Order }) {
  return (
    <ol className="relative" role="list">
      {order.timeline.map((evt, i) => {
        const isLast = i === order.timeline.length - 1;
        return (
          <li key={`${evt.event}-${i}`} className="flex gap-3 pb-5 last:pb-0">
            {/* Rail: filled dot + connector */}
            <div className="flex flex-col items-center">
              <span
                className="mt-0.5 size-3 shrink-0 rounded-full bg-brand-500"
                aria-hidden="true"
              />
              {!isLast && (
                <span
                  className="mt-1 w-px flex-1 bg-grey-200"
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0 -mt-0.5">
              <p className="text-sm font-medium text-foreground">{evt.event}</p>
              <p className="text-xs text-text-grey">{evt.time}</p>
            </div>
          </li>
        );
      })}

      {/* Trailing future step (§5.2 "Expected Delivery [hollow]"). Uses the
          order's eta display string. Hollow dot = not yet reached. */}
      <li className="flex gap-3">
        <div className="flex flex-col items-center">
          <span
            className="mt-0.5 size-3 shrink-0 rounded-full border-2 border-grey-200 bg-background"
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 -mt-0.5">
          <p className="text-sm font-medium text-text-secondary">
            Expected Delivery
          </p>
          <p className="text-xs text-text-grey">{order.eta}</p>
        </div>
      </li>
    </ol>
  );
}
