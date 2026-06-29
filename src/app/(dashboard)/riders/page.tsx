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

import {
  fetchRiderRoster,
  fetchRiderRosterMetrics,
  fetchStoreList,
} from "@/lib/services";
import type { FilterSelectOption } from "./roster-filters";
import { parseRiderSearchParams, type RawSearchParams } from "./url-state";
import { RidersClient } from "./riders-client";

interface RidersPageProps {
  // Next.js 16 App Router: searchParams is a Promise.
  searchParams: Promise<RawSearchParams>;
}

export default async function RidersPage({ searchParams }: RidersPageProps) {
  const filters = parseRiderSearchParams(await searchParams);

  const [roster, metrics, stores] = await Promise.all([
    fetchRiderRoster(filters).catch(() => null),
    fetchRiderRosterMetrics().catch(() => null),
    fetchStoreList().catch(() => []),
  ]);

  const warehouseOptions: FilterSelectOption[] = stores.map((s) => ({
    label: s.name,
    value: s.store_id,
  }));

  return (
    <RidersClient
      filters={filters}
      metrics={metrics}
      rows={roster?.rows ?? []}
      totalCount={roster?.totalCount ?? 0}
      warehouseOptions={warehouseOptions}
      loadFailed={roster === null}
    />
  );
}
