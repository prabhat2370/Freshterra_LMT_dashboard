
import type { OrderFilters, OrderTab, RiderShiftTab } from "@/types/dashboard";
import { DEFAULT_FILTERS } from "@/types/dashboard";

const ORDER_TABS: OrderTab[] = ["Packing", "To Assign", "In Progress", "Done", "Return", "All"];
const RIDER_TABS: RiderShiftTab[] = ["Available", "Assigned", "In Route", "Returning"];
const PAGE_SIZES = [20, 50, 100];

export type RawSearchParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export function parseDashboardSearchParams(
  sp: RawSearchParams,
): { filters: OrderFilters; riderTab: RiderShiftTab } {
  const tabRaw = one(sp.tab) as OrderTab;
  const riderRaw = one(sp.riderTab) as RiderShiftTab;
  const pageNum = parseInt(one(sp.page), 10);
  const sizeNum = parseInt(one(sp.pageSize), 10);

  return {
    filters: {
      tab:            ORDER_TABS.includes(tabRaw) ? tabRaw : DEFAULT_FILTERS.tab,
      orderId:        one(sp.orderId),
      orderDate:      one(sp.orderDate),
      address:        one(sp.address),
      etaDate:        one(sp.etaDate),
      rider:          one(sp.rider),
      status:         one(sp.status),
      orderClass:     one(sp.orderClass),
      paymentSearch:  one(sp.paymentSearch),
      timelineStatus: one(sp.timelineStatus),
      storeId:        one(sp.storeId),
      page:           Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
      pageSize:       PAGE_SIZES.includes(sizeNum) ? sizeNum : 20,
    },
    riderTab: RIDER_TABS.includes(riderRaw) ? riderRaw : "Available",
  };
}

export function buildDashboardQuery(filters: OrderFilters, riderTab: RiderShiftTab): string {
  const p = new URLSearchParams();
  if (filters.tab !== DEFAULT_FILTERS.tab) p.set("tab", filters.tab);
  if (filters.orderId)        p.set("orderId", filters.orderId);
  if (filters.orderDate)      p.set("orderDate", filters.orderDate);
  if (filters.address)        p.set("address", filters.address);
  if (filters.etaDate)        p.set("etaDate", filters.etaDate);
  if (filters.rider)          p.set("rider", filters.rider);
  if (filters.status)         p.set("status", filters.status);
  if (filters.orderClass)     p.set("orderClass", filters.orderClass);
  if (filters.paymentSearch)  p.set("paymentSearch", filters.paymentSearch);
  if (filters.timelineStatus) p.set("timelineStatus", filters.timelineStatus);
  if (filters.storeId)        p.set("storeId", filters.storeId);
  if (filters.page !== 1)     p.set("page", String(filters.page));
  if (filters.pageSize !== 20) p.set("pageSize", String(filters.pageSize));
  if (riderTab !== "Available") p.set("riderTab", riderTab);
  return p.toString();
}
