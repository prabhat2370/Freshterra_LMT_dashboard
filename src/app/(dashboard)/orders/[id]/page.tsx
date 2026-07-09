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
import { AlertCircle, ArrowRight, CheckCircle } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { OrderActions } from "./order-actions";
import { ReturnOtp } from "./return-otp";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchOrderById, fetchOrderInvoice } from "@/lib/services";
import type { Order } from "@/types/dashboard";

// Next.js 16 App Router: dynamic route params are a Promise.
interface OrderDetailsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailsPage({ params }: OrderDetailsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const order = await fetchOrderById(id);
  if (!order) notFound();

  // O3 — probe invoice availability SERVER-side; the Actions card reflects it.
  const invoice = await fetchOrderInvoice(order.shipmentId ?? order.id).catch(() => null);

  // §5.2 TopBar meta: "{merchant} · Slot: {deliverySlot}". Both now come from the
  // Order record (backend-driven) — see types/dashboard.ts.
  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);

  // §5.2 header title: "DN <delivery note>". The ERP delivery_note already starts
  // with "DN-" (e.g. "DN-MS-BIG2-6-449869"), so don't prepend another "DN" — that
  // produced the doubled "DN DN-…". Fall back to "DN #<last4>" when no DN exists.
  const dnTitle = order.deliveryNote
    ? (/^dn[-\s]/i.test(order.deliveryNote) ? order.deliveryNote : `DN ${order.deliveryNote}`)
    : `DN #${(order.shipmentId ?? order.id).slice(-4).toUpperCase()}`;

  return (
    <>
      {/* FRES-812: 2-min background poll (order status/timeline stay current).
          Confirm dialogs live in <OrderActions> and keep their state across a refresh. */}
      <AutoRefresh />
      {/* §5.2 TopBar (detail variant) — back → /dashboard, title = order id,
          badges = monitoring + status. Sidebar/main shell come from the layout. */}
      <TopBar
        variant="detail"
        // Compact header to match the Deliveries board (default detail bar is
        // min-h-[93px] py-4) so the top navbar height is consistent across pages.
        className="min-h-[48px] py-2"
        backHref="/dashboard" // §5.2 back-arrow → Express Hub (layout contract)
        title={dnTitle} // §5.2 "DN <note>" — real ERP DN (no doubled "DN"), else "DN #<last4>"
        badges={
          <>
            {/* §5.2: monitoring badge (At Risk amber) + status badge (Out for
                Delivery blue). Both text-visible (a11y, CONSTRAINTS). */}
            <StatusBadge status={order.monitoringStatus} />
            <StatusBadge status={order.status} />
            <span className="flex items-center">
              <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">{order.merchant}</span>
              <span className="px-2 font-[family-name:var(--font-roboto)] text-[12px] font-normal leading-[16px] tracking-[0px] text-[#5C8A94]">•</span>
              <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">Slot: {order.deliverySlot}</span>
            </span>
          </>
        }
      />

      {/* Scrollable body region (the layout's main column is overflow-hidden). */}
      <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 pt-4 pb-6">
        {/* Two-column body (§5.2). Single-column stack below the design's 1440px
            desktop target (OQ-8 responsive undesigned → graceful stack). */}
        {/* Right column is FIXED (371.34px, the banner/Actions/Timeline width);
            the left column flexes and COMPRESSES (minmax(0,1fr)) so the right
            dashboard stays put instead of being pushed off-screen — same model as
            the Deliveries page (fixed Riders panel + compressing Orders). */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_371.34px]">
        {/* ── LEFT COLUMN ─────────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Customer Details (§5.2: Name / Number / Location — 3 cols, 289.22px each, 16px gap). */}
          <Card className="min-h-[113px] rounded-[length:var(--radius-panel)] p-4 pb-8 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Customer Details
            </h2>
            <dl className="flex gap-4">
              {[
                { label: "Name:", value: order.customerName },
                { label: "Number:", value: order.customerPhone },
                {
                  label: "Location:",
                  value: order.fullAddress || "—",
                  // §5.2 + O1: Location links to Google Maps (new tab). When the
                  // backend provides delivery coords, link by lat,lng for a precise
                  // pin; otherwise fall back to an address search. Only linked when
                  // we have either signal.
                  href:
                    order.deliveryLat != null && order.deliveryLng != null
                      ? `https://www.google.com/maps/search/?api=1&query=${order.deliveryLat},${order.deliveryLng}`
                      : order.fullAddress
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.fullAddress)}`
                        : undefined,
                },
              ].map(({ label, value, href }) => (
                <div key={label} className="min-w-0 flex-1">
                  <dt className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">{label}</dt>
                  <dd className="mt-1 break-words text-[12px] font-bold leading-[16px] tracking-[0%] text-black">
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1658D9] underline underline-offset-2 hover:text-[#0D3D9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {value}
                      </a>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          {/* Assigned Rider (§5.2: Name / Number / Generate OTP — 3 cols 226.89px each). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Assigned Rider
            </h2>
            {order.rider ? (
              <div className="flex gap-16">
                {/* Name */}
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">Name:</span>
                  <span className="text-[12px] font-bold leading-[16px] tracking-[0%] text-black">{order.rider.name}</span>
                </div>
                {/* Number */}
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">Number:</span>
                  <span className="text-[12px] font-bold leading-[16px] tracking-[0%] text-black">{order.rider.phone}</span>
                </div>
                {/* O2 — Generate OTP (return shipments only; a forward-delivery
                    OTP goes to the customer and must not be shown to an admin). */}
                <div className="flex shrink-0 flex-col gap-1">
                  <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
                    {order.isReturn ? "Return OTP:" : "Generate OTP:"}
                  </span>
                  <ReturnOtp orderId={order.shipmentId ?? order.id} isReturn={!!order.isReturn} />
                </div>
              </div>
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
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Order Items ({order.items.length})
            </h2>
            <ul role="list">
              {order.items.map((item, i) => (
                <li
                  key={`${item.name}-${i}`}
                  className="flex h-[53px] items-center justify-between border-b border-grey-200 last:border-b-0"
                >
                  {/* Left: product thumbnail (items[].image_url) + name + qty */}
                  <div className="flex items-center gap-3">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-9 w-9 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-9 w-9 shrink-0 rounded-md bg-grey-100" aria-hidden="true" />
                    )}
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-medium leading-[16px] tracking-[0px] text-black">{item.name}</span>
                      <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
                        Qty: {item.qty}{item.weight ? ` · ${item.weight}` : ""}
                      </span>
                    </div>
                  </div>
                  {/* Right: price */}
                  {item.price != null && (
                    <span className="shrink-0 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
                      ₹{item.price}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {/* Totals footer */}
            <div className="mt-3 flex flex-col gap-1 border-t border-grey-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-normal text-text-grey">Total Weight</span>
                <span className="text-[12px] font-normal text-text-grey">{order.totalWeight}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-normal text-text-grey">Total Qty</span>
                <span className="text-[12px] font-normal text-text-grey">{totalQty} items</span>
              </div>
            </div>
            {/* Total Amount row — top border, 16.5px top / 4.5px bottom */}
            <div className="flex items-center justify-between border-t border-grey-200 pb-[4.5px] pt-[16.5px]">
              <span className="text-[14px] font-bold leading-[20px] tracking-[0px] text-black">Total Amount</span>
              <span className="text-[14px] font-bold leading-[20px] tracking-[0px] text-black">
                ₹{order.orderValue.toLocaleString("en-IN")}
              </span>
            </div>
          </Card>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          {/* Monitoring banner (§5.2). Copy/magnitude is fully backend-driven:
              order.delayMinutes drives the "+N min" figures and order.eta the
              expected-delivery time. Colour/state switches on monitoringStatus. */}
          {order.monitoringStatus === "On Time" ? (
            /* ── On Track: green, border-l-4 #107C10 ── */
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-[#107C10] bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 shrink-0 text-[#107C10]" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-[#107C10]">
                  Order is on track
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                Expected delivery: {order.eta} · Current delay: +{order.delayMinutes} min
              </p>
            </div>
          ) : order.monitoringStatus === "At Risk" ? (
            /* ── At Risk: amber, border-l-4 #E39B08 ── */
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-honey bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-honey" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-honey">
                  Order is +{order.delayMinutes} min behind schedule
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                Expected delivery: {order.eta} · Current delay: +{order.delayMinutes} min
              </p>
            </div>
          ) : (
            /* ── Breach: red, border-l-4 #C50F1F ── */
            <div
              role="status"
              className="flex h-[74px] w-[371.34px] flex-col justify-center gap-1 overflow-hidden rounded-[length:var(--radius-panel)] border border-l-4 border-[#C50F1F] bg-background p-4"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-[#C50F1F]" aria-hidden="true" />
                <p className="truncate text-[14px] font-medium leading-[16px] tracking-[0px] text-[#C50F1F]">
                  BREACHED - Customer promise missed
                </p>
              </div>
              <p className="truncate text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
                +{order.delayMinutes} min late (breached)
              </p>
            </div>
          )}

          {/* Actions card (§5.2 + §5.3) — client island wiring the
              Assign/Reassign trigger to Dev B's ReassignRiderDrawer
              (post-merge supervisor wiring). */}
          <OrderActions
            // Assign keys on the last-mile shipment UUID (POST /shipments/:id/assign
            // → "uuid is expected"), NOT the base64 Saleor order id. Mirror the
            // detail/logs links above, which already use shipmentId ?? id.
            orderId={order.shipmentId ?? order.id}
            riderName={order.rider?.name ?? null}
            invoice={invoice}
            storeId={order.storeId}
            contextLabel={order.deliveryNote ?? order.id}
            status={order.status}
          />

          {/* Order Timeline (§5.2: vertical dots, filled = done, last hollow =
              future). Rendered as an ORDERED LIST (a11y / CONSTRAINTS). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Order Timeline
            </h2>
            <OrderTimeline order={order} />
            <div className="mt-4">
              <Button
                asChild
                variant="outline"
                className="h-10 w-full rounded-[6px] border-brand-500 px-4 font-bold text-brand-500 hover:bg-brand-50"
              >
                {/* FRES-796 follow-up: prefetch={false} — the logs route is a
                    server component that fetches the order's log history; prefetch
                    fired that call on every order-detail view even when the user
                    never opened logs. Defer it to the click. */}
                <Link prefetch={false} href={`/orders/${encodeURIComponent(order.shipmentId ?? order.id)}/logs`}>
                  Detail Log
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </Card>
          </div>
        </div>
      </main>
    </>
  );
}

// ─── Local composites (Order-details only; not shared primitives) ────────────

/**
 * OrderTimeline (§3 OrderTimeline composite, §5.2): vertical dot connector.
 * Filled green dots for recorded events; a trailing hollow dot represents the
 * "Expected Delivery" future step (§5.2). Ordered list for a11y.
 */
function OrderTimeline({ order }: { order: Order }) {
  // For a returned (RTO) order the final milestone is "Order Returned", not a
  // future "Expected Delivery" — the order was never delivered.
  const isReturned = order.status === "RTO" || order.status === "RTO Complete";
  // A delivered order has no future step — its "Delivered" event already ends the
  // timeline, so we don't append a hollow "Expected Delivery" after it.
  const isDelivered = order.status === "Delivered";
  return (
    <ol className="relative" role="list">
      {order.timeline.map((evt, i) => {
        return (
          <li key={`${evt.event}-${i}`} className="flex gap-3 pb-4 last:pb-0">
            {/* Dot */}
            <span
              className="mt-1 h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: "#107C10" }}
              aria-hidden="true"
            />
            <div className="min-w-0 -mt-0.5">
              <p className="text-sm font-medium text-foreground">{evt.event}</p>
              <p className="text-xs text-text-grey">{evt.time}</p>
            </div>
          </li>
        );
      })}

      {/* Trailing step (§5.2). In-progress forward orders show the future
          "Expected Delivery" (hollow dot + ETA); a returned (RTO) order shows
          "Order Returned" as the final outcome. A DELIVERED order shows nothing
          extra — "Delivered" is already the last event. */}
      {!isDelivered && (
        <li className="flex gap-3">
          <span
            className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-grey-200 bg-background"
            aria-hidden="true"
          />
          <div className="min-w-0 -mt-0.5">
            <p className="text-sm font-medium text-text-secondary">
              {isReturned ? "Order Returned" : "Expected Delivery"}
            </p>
            {!isReturned && <p className="text-xs text-text-grey">{order.eta}</p>}
          </div>
        </li>
      )}
    </ol>
  );
}
