// ─────────────────────────────────────────────────────────────────────────────
// Logs — spec §5.8 (`577:27437`), screen #4, complexity M.
// DEV E deliverable. Boundary: src/app/(dashboard)/orders/[id]/logs/** ONLY
// (+ one wiring edit in orders/[id]/page.tsx — the "Detail Log →" link).
//
// Per-order event log: the "Detail Log →" target from Order details (§5.2).
//
// Server component: validates the route param exactly like the sibling order
// page (decodeURIComponent → canonical MOCK_ORDERS lookup → notFound() on an
// unknown id — order ids contain '#' so the segment is percent-encoded, e.g.
// /orders/%2312456/logs). Then fetches the order's logs and hands them to the
// client view.
//
// Shell contract (§5.8 / layout): Dev A's (dashboard)/layout.tsx provides the
// SIDEBAR + MAIN column only. This page renders ONLY its own
// <TopBar variant="detail"> (back → /orders/[id] — the screen you came from,
// id ENCODED per house rule) + the timeline body. We do NOT render a second
// sidebar/shell and do NOT edit the layout.
//
// Tokens only (§4). Reuses shared primitives (TopBar, StatusBadge). The TopBar
// carries a logout handler (§5.8: right side = Arrow-Exit only), so the header +
// list render from a small client view (logs-client.tsx); the validation/fetch
// stays here in the server page.
// ─────────────────────────────────────────────────────────────────────────────

import { notFound } from "next/navigation";

import { fetchOrderById, fetchOrderLogs } from "@/lib/services";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { LogsClient } from "./logs-client";

// Next.js 16 App Router: dynamic route params are a Promise.
interface OrderLogsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderLogsPage({ params }: OrderLogsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);

  const order = await fetchOrderById(id);
  if (!order) notFound();

  // §5.8 data: LogEntry[] via the canonical service accessor. The logs endpoint
  // (and the back-link to the detail route) key on the SHIPMENT id, not the
  // display order code — `id` is already the shipment id from the route.
  const shipmentId = order.shipmentId ?? id;
  const logs = await fetchOrderLogs(shipmentId);

  return (
    <>
      {/* FRES-812: 2-min background poll — keeps the order event timeline current. */}
      <AutoRefresh />
      <LogsClient orderId={shipmentId} logs={logs} />
    </>
  );
}
