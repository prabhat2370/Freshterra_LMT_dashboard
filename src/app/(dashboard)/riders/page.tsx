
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
  searchParams: Promise<RawSearchParams>;
}

export default async function RidersPage({ searchParams }: RidersPageProps) {
  const filters = parseRiderSearchParams(await searchParams);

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
