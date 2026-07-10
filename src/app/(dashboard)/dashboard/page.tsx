
import { redirect } from "next/navigation";
import {
  fetchMetrics,
  fetchOrders,
  fetchShiftRiders,
  fetchStoreList,
  fetchRiderOptions,
  fetchAutoAssignEnabled,
  getDefaultStoreId,
} from "@/lib/services";
import { parseDashboardSearchParams, buildDashboardQuery, type RawSearchParams } from "./url-state";
import { DashboardView } from "./dashboard-view";

interface DashboardPageProps {
  searchParams: Promise<RawSearchParams>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { filters, riderTab } = parseDashboardSearchParams(await searchParams);

  if (!filters.storeId) {
    const defaultStore = await getDefaultStoreId();
    if (defaultStore) {
      redirect(`/dashboard?${buildDashboardQuery({ ...filters, storeId: defaultStore }, riderTab)}`);
    }
  }

  const storeId = filters.storeId || undefined;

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
