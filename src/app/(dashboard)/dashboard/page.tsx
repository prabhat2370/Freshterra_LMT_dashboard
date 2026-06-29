// ─────────────────────────────────────────────────────────────────────────────
// Express Hub (Deliveries) — spec §5.1, screen 1.
//
// SERVER component (full URL-driven SSR): reads searchParams → OrderFilters +
// rider tab, fetches all board data server-side (orders, metrics, shift riders,
// store list, rider options, auto-assign state), and hands it to the client
// <DashboardView> which renders the UI and navigates (router.push) on every
// filter/tab/pagination/store change. Mutations refresh via router.refresh().
//
// Store scope: the board-selected store (?storeId=) is threaded into the
// store-scoped fetches (orders/metrics/riders/auto-assign). Empty → session
// default (unscoped orders; session store for riders/metrics).
// ─────────────────────────────────────────────────────────────────────────────

import {
  fetchMetrics,
  fetchOrders,
  fetchShiftRiders,
  fetchStoreList,
  fetchRiderOptions,
  fetchAutoAssignEnabled,
} from "@/lib/services";
import { parseDashboardSearchParams, type RawSearchParams } from "./url-state";
import { DashboardView } from "./dashboard-view";

interface DashboardPageProps {
  // Next.js 16 App Router: searchParams is a Promise.
  searchParams: Promise<RawSearchParams>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { filters, riderTab } = parseDashboardSearchParams(await searchParams);
  const storeId = filters.storeId || undefined;

  // All fetches degrade to null/empty so a down backend / expired session renders
  // an empty board instead of throwing in the server component.
  const [ordersData, metrics, ridersData, storeList, riderOptions, autoAssignEnabled] =
    await Promise.all([
      fetchOrders(filters).catch(() => null),
      fetchMetrics(storeId).catch(() => null),
      fetchShiftRiders(riderTab, storeId).catch(() => null),
      fetchStoreList().catch(() => []),
      fetchRiderOptions().catch(() => []),
      fetchAutoAssignEnabled(storeId).catch(() => false),
    ]);

  return (
    <DashboardView
      filters={filters}
      riderTab={riderTab}
      ordersData={ordersData}
      metrics={metrics}
      ridersData={ridersData}
      storeList={storeList}
      riderOptions={riderOptions}
      autoAssignEnabled={autoAssignEnabled}
    />
  );
}
