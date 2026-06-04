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

import { MOCK_ORDERS, fetchOrderLogs } from "@/lib/dashboard-mock";
import type { Order } from "@/types/dashboard";
import { LogsClient } from "./logs-client";

// Order ids may contain '#' → the route segment is encoded. Decode and validate
// against the canonical mock; unknown → notFound() (spec HARD req, mirrors the
// order page's fetchOrderById). Service-function shape so swapping
// mock → GET /api/orders/:id is a one-line body change (§6).
async function fetchOrderById(id: string): Promise<Order | null> {
  // TODO(api): const res = await fetch(`/api/orders/${encodeURIComponent(id)}`);
  //            return res.ok ? res.json() : null;
  return MOCK_ORDERS.find((o) => o.id === id) ?? null;
}

// Next.js 16 App Router: dynamic route params are a Promise.
interface OrderLogsPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderLogsPage({ params }: OrderLogsPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);

  const order = await fetchOrderById(id);
  if (!order) notFound();

  // §5.8 data: LogEntry[] via the canonical service accessor (matches the type
  // 1:1, no gap — see §5.8 "Data fields vs LogEntry — MATCHES").
  const logs = await fetchOrderLogs(order.id);

  return <LogsClient orderId={order.id} logs={logs} />;
}
