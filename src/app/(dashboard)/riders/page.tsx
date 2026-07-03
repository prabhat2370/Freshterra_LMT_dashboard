/**
 * Rider management page (spec §5.4).
 *
 * SERVER component (full URL-driven SSR): reads searchParams → RiderRosterFilters,
 * fetches the roster + metrics + store list (for the Warehouse filter/column)
 * server-side, and hands them to the client <RidersClient>, which renders the UI
 * and navigates (router.push) on every filter/pagination change. Per Dev A's
 * contract the (dashboard)/layout provides only the sidebar + main slot; this page
 * renders its own TopBar and screen body (inside RidersClient).
 */

import { redirect } from "next/navigation";
import {
  fetchRiderRoster,
  fetchRiderRosterMetrics,
  fetchStoreList,
  getDefaultStoreId,
} from "@/lib/services";
import { parseRiderSearchParams, buildRiderQuery, type RawSearchParams } from "./url-state";
import { RidersClient } from "./riders-client";

interface RidersPageProps {
  // Next.js 16 App Router: searchParams is a Promise.
  searchParams: Promise<RawSearchParams>;
}

export default async function RidersPage({ searchParams }: RidersPageProps) {
  const filters = parseRiderSearchParams(await searchParams);

  // Full parity with the Deliveries board: the Warehouse filter IS the store filter,
  // selected from the navbar store switcher. Normalize a fresh load with no
  // ?warehouse= to a concrete store so the chip, the roster, the KPIs, and the URL
  // all agree (see backend-gaps #2). Skipped once a store is present (no loop) and
  // when no default resolves (getDefaultStoreId → null).
  if (!filters.warehouse) {
    const defaultStore = await getDefaultStoreId();
    if (defaultStore) {
      redirect(`/riders?${buildRiderQuery({ ...filters, warehouse: defaultStore })}`);
    }
  }

  const [roster, metrics, stores] = await Promise.all([
    fetchRiderRoster(filters).catch(() => null),
    fetchRiderRosterMetrics(filters.warehouse).catch(() => null),
    fetchStoreList().catch(() => []),
  ]);

  return (
    <RidersClient
      filters={filters}
      metrics={metrics}
      rows={roster?.rows ?? []}
      totalCount={roster?.totalCount ?? 0}
      storeList={stores}
      loadFailed={roster === null}
    />
  );
}
