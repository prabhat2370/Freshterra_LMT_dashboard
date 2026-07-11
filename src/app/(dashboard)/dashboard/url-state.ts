
import type { OrderFilters, OrderTab, RiderShiftTab } from "@/types/dashboard";
import { DEFAULT_FILTERS } from "@/types/dashboard";

const ORDER_TABS: OrderTab[] = ["Packing", "To Assign", "In Progress", "Done", "Return", "All"];
const RIDER_TABS: RiderShiftTab[] = ["Available", "Assigned", "In Route", "Returning"];
const PAGE_SIZES = [20, 50, 100];

/** Next filters when the Status dropdown changes. The tab and state are AND-ed
 *  server-side, and tabs are themselves state-sets (e.g. Done is DELIVERED-only,
 *  Return is RTO/RETURN_RECEIVED), so a status outside the current tab returned
 *  nothing. A status is a GLOBAL lifecycle filter → force tab="All" so it always
 *  finds matches; clearing the status leaves the current tab as-is. */
export function applyStatusFilter(filters: OrderFilters, status: string): OrderFilters {
  // "RTO Complete" is not a filterable state on its own (RTO_COMPLETE /
  // RETURN_RECEIVED aren't in the API `state` enum). It denotes the completed-
  // return set = RTO + RETURN_RECEIVED, which the Returns tab already returns —
  // so route it to the Return tab (no `state` sent; see orderQueryParams).
  if (status === "RTO Complete") {
    return { ...filters, tab: "Return", status, page: 1 };
  }
  return {
    ...filters,
    status,
    tab: status ? "All" : filters.tab,
    page: 1,
  };
}

/** Next filters when a Tab is clicked. Tabs and the Status dropdown are the two
 *  lifecycle-filter modes and are mutually exclusive — picking a tab clears any
 *  active status so the tab isn't further intersected down to an empty board. */
export function applyTabFilter(filters: OrderFilters, tab: OrderTab): OrderFilters {
  return { ...filters, tab, status: "", page: 1 };
}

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
