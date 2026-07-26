
import { redirect } from "next/navigation";
import { apiRequest, buildQuery, ApiError, fetchBlob } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  adaptShipment,
  adaptShipmentsPage,
  adaptShipmentsSummary,
  adaptRidersPage,
  adaptAvailableRider,
  adaptShipmentLogs,
  adaptShipmentDetail,
  adaptRiderStats,
  adaptRiderShipment,
  adaptPresenceCounts,
  adaptPresenceRider,
  adaptSupportContext,
  adaptRiderAsDetail,
  adaptAttendance,
  applyConfigVersions,
  adaptTransitionInfo,
  adaptMaskedCall,
  adaptSyncFailure,
  adaptRiderEvent,
  adaptStoreAttendanceRow,
  adaptConfigVersion,
  adaptStoreCapacity,
  adaptReasonCode,
  adaptPromiseEvent,
  adaptDispatchAuditRow,
  adaptOverrideFrequencyRow,
  adaptFailedDeliveryRow,
  adaptSuspensionEvent,
  ORDER_TAB_API,
  ORDER_STATUS_TO_API,
  SETTINGS_CONFIG_KEYS,
  type RawShipment,
  type RawShipmentsPage,
  type RawShipmentsSummary,
  type RawRider,
  type RawRidersPage,
  type RawAvailableRider,
  type RawShipmentLogs,
  type RawShipmentDetail,
  type RawStoreSummary,
  type RawRiderStats,
  type RawRiderShipments,
  type RawPresencePage,
  type RawSupportContext,
  type RawAttendance,
  type RawConfigVersion,
  type RawTransitionInfo,
  type RawMaskedCall,
  type RawSyncFailuresPage,
  type RawRiderEventsPage,
  type RawStoreAttendancePage,
  type RawStoreCapacity,
  type RawReasonCode,
  type RawPromiseEvent,
  type RawPromiseEventsPage,
  type RawDispatchAuditRow,
  type RawOverrideFrequencyRow,
  type RawFailedDeliveryRow,
  type RawSuspensionHistoryPage,
  type RawStoreList,
  type RawStoreListItem,
  storeAddress,
} from "@/lib/api/adapters";
import { loadSession, storeIdsFromToken, publicSessionFromToken, ACCESS_KEY } from "@/lib/auth/session";
import { SELECTED_STORE_KEY, readSelectedStore } from "@/lib/selected-store";
import { DEFAULT_DISPATCH_SETTINGS } from "@/types/dashboard";
import type {
  DashboardMetrics,
  OrdersResponse,
  RidersResponse,
  RosterResponse,
  RiderTabCounts,
  Order,
  OrderFilters,
  RiderShiftTab,
  RiderRosterFilters,
  RiderRosterMetrics,
  RiderDetail,
  EligibleRider,
  AttendanceDraft,
  LogEntry,
  DispatchSettings,
  OrderTransitionInfo,
  MaskedCall,
  SyncFailure,
  RiderEvent,
  StoreAttendanceRow,
  StoreCapacity,
  ConfigVersion,
  ReasonCode,
  PromiseEvent,
  DispatchAuditRow,
  OverrideFrequencyRow,
  FailedDeliveryRow,
  SuspensionEvent,
} from "@/types/dashboard";


export async function fetchMetrics(storeIdOverride?: string): Promise<DashboardMetrics> {
  const storeId = storeIdOverride || (await sessionStoreId());
  const shipTotal = async (tab: string) =>
    (await apiRequest<RawShipmentsPage>(
      `${ENDPOINTS.shipments}${buildQuery({ tab, store_id: storeId || undefined, page: 1, page_size: 1 })}`,
    )).total ?? 0;

  // "Orders at Risk" and "Breaches" must reconcile with the Timelines column in
  // the order table, so we classify every live shipment with the SAME adapter
  // the table uses (adaptShipmentsPage → monitoringStatus) rather than counting
  // the tier1/tier2 breach-event feeds. Those feeds are append-until-dismissed
  // snapshots that don't recompute when an order's SLA status moves on, so they
  // drift out of step with the table (FRES-1048). We page through all shipments
  // because there is no server-side SLA-bucket aggregate. `total` from page 1 is
  // reused as the "all" order count for the completion %.
  const slaCounts = async () => {
    const PAGE_SIZE = 200;
    let atRisk = 0;
    let breached = 0;
    let total = 0;
    let page = 1;
    for (;;) {
      const raw = await apiRequest<RawShipmentsPage>(
        `${ENDPOINTS.shipments}${buildQuery({ tab: "all", store_id: storeId || undefined, page, page_size: PAGE_SIZE })}`,
      );
      total = raw.total ?? total;
      const orders = adaptShipmentsPage(raw).orders;
      for (const o of orders) {
        if (!o.monitoringKnown) continue;
        if (o.monitoringStatus === "At Risk") atRisk++;
        else if (o.monitoringStatus === "Breach") breached++;
      }
      if (orders.length < PAGE_SIZE || page * PAGE_SIZE >= total) break;
      page++;
    }
    return { atRisk, breached, total };
  };

  const [summary, sla, doneOrders, presence] = await Promise.all([
    storeId
      ? apiRequest<RawStoreSummary>(ENDPOINTS.storeSummary(storeId)).catch(() => null)
      : Promise.resolve(null),
    slaCounts().catch(() => ({ atRisk: 0, breached: 0, total: 0 })),
    shipTotal("done").catch(() => 0),
    storeId
      ? apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId)).catch(() => null)
      : Promise.resolve(null),
  ]);

  const s = summary?.shipments ?? undefined;
  const c = presence?.counts ?? {};
  const derivedCompletion = sla.total > 0 ? Math.round((doneOrders / sla.total) * 100) : 0;

  const onShift =
    (c.available ?? 0) + (c.assigned ?? 0) + (c.out_for_delivery ?? 0) + (c.returning ?? 0);

  return {
    ordersToday:    s?.created ?? 0,
    completionPct:  s?.completion_rate != null ? Math.round(s.completion_rate * 100) : derivedCompletion,
    ordersAtRisk:   sla.atRisk,
    breaches:       sla.breached,
    activeRiders:   onShift,
    idleRiders:     c.available ?? 0,
    inactiveRiders: (c.other ?? 0) + (c.location_issue ?? 0),
  };
}

function orderQueryParams(filters: OrderFilters): Record<string, unknown> {
  const day = filters.orderDate || undefined;
  return {
    tab:              ORDER_TAB_API[filters.tab] ?? "all",
    q:                filters.orderId,
    delivery_address: filters.address,
    rider_id:         filters.rider,
    // Only send `state` for statuses that map to a real API enum value. An
    // unmapped status (e.g. "RTO Complete", which is driven by tab=returns
    // instead) sends NO state — never a literal that the API would 422 on.
    state:            ORDER_STATUS_TO_API[filters.status] ?? undefined,
    dispatch_class:   filters.orderClass ? filters.orderClass.toUpperCase() : undefined,
    payment_mode:     filters.paymentSearch ? filters.paymentSearch.toUpperCase() : undefined,
    sla_status:       ORDER_SLA_TO_API[filters.timelineStatus] ?? undefined,
    store_id:         filters.storeId || undefined,
    date_from:        day,
    date_to:          day,
  };
}

const ORDER_SLA_TO_API: Record<string, string> = {
  "On Track": "ON_TIME",
  "On Time":  "ON_TIME",
  "At Risk":  "AT_RISK",
  "Delayed":  "BREACHED",
  "Breach":   "BREACHED",
};

const EMPTY_TAB_COUNTS = { packing: 0, toAssign: 0, inProgress: 0, done: 0, return: 0, all: 0 };

export async function fetchOrders(filters: OrderFilters): Promise<OrdersResponse> {
  const storeId = filters.storeId || (await sessionStoreIds()).find((s) => s !== "*");

  // "RTO Complete" = completed returns only (RETURN_RECEIVED / RTO_COMPLETE),
  // excluding in-progress RTO. Those states aren't in the API `state=` enum and
  // tab=returns bundles RTO + RETURN_RECEIVED, so fetch the (small) returns set
  // and keep only the rows whose mapped status is "RTO Complete", then paginate
  // client-side. (A backend `state=RETURN_RECEIVED` filter would remove this.)
  if (filters.status === "RTO Complete") {
    const [raw, summary] = await Promise.all([
      apiRequest<RawShipmentsPage>(
        `${ENDPOINTS.shipments}${buildQuery({ tab: "returns", store_id: storeId || undefined, page: 1, page_size: 200 })}`,
      ).catch(() => null),
      apiRequest<RawShipmentsSummary>(
        `${ENDPOINTS.shipmentsSummary}${buildQuery({ store_id: storeId })}`,
      ).catch(() => null),
    ]);
    const completed = raw
      ? adaptShipmentsPage(raw).orders.filter((o) => o.status === "RTO Complete")
      : [];
    const start = (filters.page - 1) * filters.pageSize;
    return {
      orders: completed.slice(start, start + filters.pageSize),
      totalCount: completed.length,
      tabCounts: summary ? adaptShipmentsSummary(summary) : EMPTY_TAB_COUNTS,
    };
  }

  const baseParams = orderQueryParams(filters);

  const [raw, summary] = await Promise.all([
    apiRequest<RawShipmentsPage>(
      `${ENDPOINTS.shipments}${buildQuery({
        ...baseParams,
        page:      filters.page,
        page_size: filters.pageSize,
      })}`,
    ).catch(() => null),
    apiRequest<RawShipmentsSummary>(
      `${ENDPOINTS.shipmentsSummary}${buildQuery({ store_id: storeId })}`,
    ).catch(() => null),
  ]);

  const result: OrdersResponse = raw
    ? adaptShipmentsPage(raw)
    : { orders: [], totalCount: 0, tabCounts: EMPTY_TAB_COUNTS };
  return {
    ...result,
    tabCounts: summary ? adaptShipmentsSummary(summary) : result.tabCounts,
  };
}

export async function exportOrdersCsv(filters: OrderFilters): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.shipments}${buildQuery({
    ...orderQueryParams(filters),
    format: "csv",
  })}`);
}

async function sessionStoreIds(): Promise<string[]> {
  if (typeof window === "undefined") {
    try {
      const { cookies } = await import("next/headers");
      const token = (await cookies()).get(ACCESS_KEY)?.value;
      return token ? storeIdsFromToken(token) : [];
    } catch {
      return [];
    }
  }
  return loadSession()?.storeIds ?? [];
}

async function sessionRole(): Promise<string | null> {
  if (typeof window === "undefined") {
    try {
      const { cookies } = await import("next/headers");
      const token = (await cookies()).get(ACCESS_KEY)?.value;
      return token ? publicSessionFromToken(token).role : null;
    } catch {
      return null;
    }
  }
  return loadSession()?.role ?? null;
}

async function sessionStoreId(): Promise<string | null> {
  const ids = await sessionStoreIds();
  return ids.find((id) => id !== "*") ?? null;
}

async function selectedStoreCookie(): Promise<string | null> {
  if (typeof window === "undefined") {
    try {
      const { cookies } = await import("next/headers");
      return (await cookies()).get(SELECTED_STORE_KEY)?.value ?? null;
    } catch {
      return null;
    }
  }
  return readSelectedStore();
}

async function requireStoreId(): Promise<string> {
  const storeId = await sessionStoreId();
  if (!storeId) {
    throw new ApiError("NO_STORE_CONTEXT", 0, "No store in your session.");
  }
  return storeId;
}

async function resolveStoreId(): Promise<string> {
  const stores = await fetchStoreList();
  const sessionStore = await sessionStoreId();
  if (sessionStore && stores.some((s) => s.store_id === sessionStore)) return sessionStore;
  const fallback = stores.find((s) => s.active)?.store_id ?? stores[0]?.store_id;
  if (!fallback) {
    throw new ApiError("NO_STORE_CONTEXT", 0, "No store available to save settings.");
  }
  return fallback;
}

export async function getDefaultStoreId(): Promise<string | null> {
  const stores = await fetchStoreList();
  const selected = await selectedStoreCookie();
  if (selected && stores.some((s) => s.store_id === selected)) return selected;
  // Only honor the token's store if it actually exists in the store list — a
  // stale/renamed token storeId must not become an invalid store context.
  const sessionStore = await sessionStoreId();
  if (sessionStore && stores.some((s) => s.store_id === sessionStore)) return sessionStore;
  return stores.find((s) => s.active)?.store_id ?? stores[0]?.store_id ?? null;
}

export async function fetchShiftRiders(status: RiderShiftTab, storeIdOverride?: string): Promise<RidersResponse> {
  const storeId = storeIdOverride || (await sessionStoreId());
  if (!storeId) {
    return {
      riders: [], totalCount: 0,
      tabCounts: { available: 0, assigned: 0, inRoute: 0, returning: 0, onBreak: 0 },
      sections: { available: [], assigned: [], inRoute: [], returning: [], onBreak: [] },
    };
  }

  const presenceRaw = await apiRequest<RawPresencePage>(
    ENDPOINTS.storePresence(storeId),
  ).catch(() => null);

  const availableRiders = (presenceRaw?.sections?.available        ?? []).map(adaptPresenceRider);
  const assignedRiders  = (presenceRaw?.sections?.assigned         ?? []).map(adaptPresenceRider);
  const inRouteRiders   = (presenceRaw?.sections?.out_for_delivery ?? []).map(adaptPresenceRider);
  const returningRiders = (presenceRaw?.sections?.returning        ?? []).map(adaptPresenceRider);
  const onBreakRiders   = (presenceRaw?.sections?.on_break         ?? []).map(adaptPresenceRider);

  const tabRiders =
    status === "Assigned"  ? assignedRiders :
    status === "In Route"  ? inRouteRiders :
    status === "Returning" ? returningRiders :
    status === "On Break"  ? onBreakRiders :
    availableRiders;

  return {
    riders:     tabRiders,
    totalCount: tabRiders.length,
    tabCounts: {
      available: availableRiders.length,
      assigned:  assignedRiders.length,
      inRoute:   inRouteRiders.length,
      returning: returningRiders.length,
      onBreak:   onBreakRiders.length,
    },
    sections: { available: availableRiders, assigned: assignedRiders, inRoute: inRouteRiders, returning: returningRiders, onBreak: onBreakRiders },
  };
}

export async function fetchAutoAssignEnabled(storeIdOverride?: string): Promise<boolean> {
  const storeId = storeIdOverride || (await sessionStoreId());
  if (!storeId) return false;
  try {
    const p = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
    return p.capacity?.auto_allocation_enabled ?? false;
  } catch {
    return false;
  }
}

export async function setAutoAssignEnabled(enabled: boolean, storeIdOverride?: string): Promise<{ ok: true }> {
  const storeId = storeIdOverride || (await requireStoreId());
  await apiRequest<unknown>(ENDPOINTS.autoAllocation(storeId), {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
  return { ok: true };
}

export async function fetchRiderShiftCounts(): Promise<RiderTabCounts> {
  const storeId = await sessionStoreId();
  if (!storeId) return { available: 0, assigned: 0, inRoute: 0, returning: 0, onBreak: 0 };
  try {
    const raw = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
    return adaptPresenceCounts(raw);
  } catch {
    return { available: 0, assigned: 0, inRoute: 0, returning: 0, onBreak: 0 };
  }
}

// A scoped store the user is authorized for but which `/rider/stores` omits:
// synthesize a minimal item from its id so the switcher still offers it (the
// store_id doubles as a human label; data may just be empty when selected).
function synthesizeStore(store_id: string): RawStoreListItem {
  return {
    store_id,
    name: store_id,
    address_line: null,
    city: null,
    state: null,
    pincode: null,
    lat: null,
    lng: null,
    active: true,
    distance_km: null,
  };
}

export async function fetchStoreList(): Promise<RawStoreListItem[]> {
  let items: RawStoreListItem[] = [];
  try {
    items = (await apiRequest<RawStoreList>(ENDPOINTS.storeList)).items ?? [];
  } catch {
    items = [];
  }
  // `/rider/stores` returns every store to everyone, so the store list must be
  // scoped to what the user may see. A full-access ops admin, a "*" scope, or
  // no scope claim => all stores; otherwise the token's assigned store(s).
  // ops_admin is checked by ROLE (consistent with canAccessStore) because such
  // a token can still carry explicit storeIds that would otherwise over-scope it.
  if ((await sessionRole()) === "lm_ops_admin") return items;
  const allowed = await sessionStoreIds();
  if (allowed.length === 0 || allowed.includes("*")) return items;
  // Build one entry PER assigned store (not a filter of /rider/stores) so a
  // scoped store the rider endpoint omits — e.g. an empty store — still appears
  // in the switcher. Prefer real metadata; fall back to a synthesized item.
  const byId = new Map(items.map((s) => [s.store_id, s]));
  return allowed
    .filter((id) => id !== "*")
    .map((id) => byId.get(id) ?? synthesizeStore(id));
}

export async function fetchCurrentStoreAddress(): Promise<string> {
  const storeId = await sessionStoreId();
  if (!storeId) return "";
  try {
    const raw = await apiRequest<RawStoreList>(ENDPOINTS.storeList);
    const match = (raw.items ?? []).find((s) => s.store_id === storeId);
    return match ? storeAddress(match) : storeId;
  } catch {
    return storeId;
  }
}

export async function fetchRiderOptions(): Promise<{ id: string; name: string }[]> {
  try {
    const raw = await apiRequest<RawRidersPage>(
      `${ENDPOINTS.riders}${buildQuery({ page: 1, page_size: 200 })}`,
    );
    return (raw.items ?? [])
      .filter((r) => (r.full_name ?? "").trim() !== "")
      .map((r) => ({ id: r.id, name: r.full_name!.trim() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}


function redirectOnAuthError(e: unknown): void {
  if (e instanceof ApiError && e.status === 401) {
    redirect("/signin?reason=expired");
  }
}

export async function fetchOrderById(id: string): Promise<Order | null> {
  try {
    const raw = await apiRequest<RawShipmentDetail>(ENDPOINTS.shipmentById(id));
    const order = adaptShipmentDetail(raw);
    if (order.rider && order.rider.name === order.rider.id) {
      try {
        const ctx = await apiRequest<RawSupportContext>(
          ENDPOINTS.riderSupportContext(order.rider.id),
        );
        const r = ctx.rider;
        if (r) {
          order.rider = {
            id:    order.rider.id,
            name:  r.fullName?.trim() || order.rider.id,
            phone: r.phone ?? "",
          };
        }
      } catch {  }
    }
    if (!order.merchant && raw.store_id) {
      try {
        const stores = await apiRequest<RawStoreList>(ENDPOINTS.storeList);
        const match = (stores.items ?? []).find((s) => s.store_id === raw.store_id);
        if (match?.name) order.merchant = match.name;
      } catch {  }
    }
    return order;
  } catch (e) {
    redirectOnAuthError(e);
    if (e instanceof ApiError && (e.code === "NOT_FOUND" || e.code === "SHIPMENT_NOT_FOUND" || e.status === 404)) {
      return null;
    }
    throw e;
  }
}

export interface OrderInvoice {
  invoiceUrl: string | null;
  status: string;
  number: string | null;
}
export async function fetchOrderInvoice(id: string): Promise<OrderInvoice> {
  const raw = await apiRequest<{ invoice_url?: string | null; status?: string; number?: string | null }>(
    ENDPOINTS.shipmentInvoice(id),
  );
  return {
    invoiceUrl: raw.invoice_url ?? null,
    status:     raw.status ?? "UNAVAILABLE",
    number:     raw.number ?? null,
  };
}

export async function generateReturnOtp(id: string): Promise<string> {
  const raw = await apiRequest<{ otp?: string }>(ENDPOINTS.shipmentReturnOtp(id), {
    method: "POST",
    body: JSON.stringify({}),
  });
  return raw.otp ?? "";
}

export async function fetchOrderLogs(orderId: string): Promise<LogEntry[]> {
  const raw = await apiRequest<RawShipmentLogs>(ENDPOINTS.shipmentLogs(orderId));

  let resolvedRiderName: string | undefined;
  if (raw.rider_id) {
    try {
      const ctx = await apiRequest<RawSupportContext>(ENDPOINTS.riderSupportContext(raw.rider_id));
      const name = ctx.rider?.fullName?.trim();
      if (name) resolvedRiderName = name;
    } catch {  }

    if (!resolvedRiderName && raw.store_id) {
      try {
        const roster = await apiRequest<{ items: Array<{ id: string; full_name?: string | null }> }>(
          `${ENDPOINTS.riders}?store_id=${encodeURIComponent(raw.store_id)}&pageSize=200`,
        );
        const match = roster.items?.find((r) => r.id === raw.rider_id);
        const name = match?.full_name?.trim();
        if (name) resolvedRiderName = name;
      } catch {  }
    }
  }

  return adaptShipmentLogs(raw, resolvedRiderName);
}

export async function reassignOrderRider(
  orderId: string,
  riderId: string,
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.shipmentAssign(orderId), {
    method: "POST",
    body: JSON.stringify({ rider_id: riderId }),
  });
  return { ok: true };
}

export async function overrideOrderRider(
  orderId: string,
  riderId: string,
  reasonCode: string,
  reasonComment?: string,
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.shipmentOverride(orderId), {
    method: "POST",
    body: JSON.stringify({
      rider_id: riderId,
      reason_code: reasonCode,
      ...(reasonComment ? { reason_comment: reasonComment } : {}),
    }),
  });
  return { ok: true };
}

export async function fetchAllowedTransitions(orderId: string): Promise<OrderTransitionInfo> {
  const raw = await apiRequest<RawTransitionInfo>(ENDPOINTS.shipmentTransition(orderId));
  return adaptTransitionInfo(raw);
}

export async function transitionOrder(
  orderId: string,
  toState: string,
  reason?: string,
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.shipmentTransition(orderId), {
    method: "POST",
    body: JSON.stringify({ to_state: toState, ...(reason ? { reason } : {}) }),
  });
  return { ok: true };
}

export async function addDeliveryNote(orderId: string, note: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.shipmentDeliveryNote(orderId), {
    method: "POST",
    body: JSON.stringify({ note }),
  });
  return { ok: true };
}

export async function fetchMaskedCalls(orderId: string): Promise<MaskedCall[]> {
  const raw = await apiRequest<RawMaskedCall[]>(ENDPOINTS.maskedCalls(orderId));
  return (raw ?? []).map(adaptMaskedCall);
}

export async function fetchDispatchQueue(storeId: string): Promise<Order[]> {
  const raw = await apiRequest<RawShipment[] | { items?: RawShipment[] }>(
    ENDPOINTS.dispatchQueue(storeId),
  );
  const items = Array.isArray(raw) ? raw : raw.items ?? [];
  return items.map(adaptShipment);
}


export async function fetchSyncFailures(): Promise<SyncFailure[]> {
  const raw = await apiRequest<RawSyncFailuresPage>(ENDPOINTS.syncFailures);
  return (raw.items ?? []).map(adaptSyncFailure);
}

export async function retrySyncFailure(orderId: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.syncFailureRetry(orderId), { method: "POST" });
  return { ok: true };
}

export async function dismissBreach(
  tier: "tier1" | "tier2",
  eventId: string,
  note?: string,
): Promise<{ ok: true }> {
  const path =
    tier === "tier1"
      ? ENDPOINTS.breachTier1Dismiss(eventId)
      : ENDPOINTS.breachTier2Dismiss(eventId);
  await apiRequest<unknown>(path, {
    method: "POST",
    body: JSON.stringify(note ? { note } : {}),
  });
  return { ok: true };
}


export async function fetchEligibleRiders(storeId?: string): Promise<EligibleRider[]> {
  const raw = await apiRequest<unknown>(
    `${ENDPOINTS.ridersAvailable}${buildQuery({ storeId })}`,
  );
  const list: RawAvailableRider[] = Array.isArray(raw)
    ? (raw as RawAvailableRider[])
    : (((raw as { items?: RawAvailableRider[]; riders?: RawAvailableRider[]; data?: RawAvailableRider[] } | null)?.items
        ?? (raw as { riders?: RawAvailableRider[] } | null)?.riders
        ?? (raw as { data?: RawAvailableRider[] } | null)?.data
        ?? []));
  // `/riders/available` is the authoritative eligibility source: the backend
  // now includes in-store "batchers" (a rider holding one pre-departure
  // ASSIGNED/PICKED shipment) and has already applied every assign gate. We must
  // NOT re-exclude riders with active_shipments > 0 — that filter is exactly
  // what hid an in-store rider with one shipment from the assign modal
  // (FRES-1024). Keep only the in-store guard.
  const eligible = list.filter((r) => {
    const status = (r.status ?? "").toUpperCase();
    return status === "AVAILABLE_IN_STORE" || status.endsWith("IN_STORE");
  });
  return eligible
    .map(adaptAvailableRider)
    .sort((a, b) => b.idleSinceMinutes - a.idleSinceMinutes);
}

export async function fetchRiderRosterMetrics(storeIdOverride?: string): Promise<RiderRosterMetrics> {
  const storeId = storeIdOverride || undefined;
  const count = async (q: Record<string, unknown>) =>
    (await apiRequest<RawRidersPage>(`${ENDPOINTS.riders}${buildQuery({ store_id: storeId, ...q })}`)).total ?? 0;
  const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [total, onboarded, pending, roster] = await Promise.all([
    count({ page: 1, pageSize: 1 }).catch(() => 0),
    count({ kyc_status: "APPROVED", page: 1, pageSize: 1 }).catch(() => 0),
    count({ kyc_status: "PENDING", page: 1, pageSize: 1 }).catch(() => 0),
    apiRequest<RawRidersPage>(
      `${ENDPOINTS.riders}${buildQuery({ store_id: storeId, page: 1, pageSize: ROSTER_BUCKET_FETCH_SIZE })}`,
    ).catch(() => null),
  ]);

  const rows = roster ? adaptRidersPage(roster).rows : [];
  const active = rows.filter((r) => r.currentStatus === "Active").length;
  // "Present Today" = present at any point today: currently on shift (status is
  // not "Not Present") OR last seen today. Derived from the roster's live status
  // + last-present day — the same signals the roster table's Current Status and
  // "Last Present On Date" filter use — so the KPI reconciles with the table.
  // (The old `present_on` attendance-session count diverged: active riders with
  // no recorded punch session showed 0 — FRES-1051.)
  const presentToday = rows.filter(
    (r) => r.currentStatus !== "Not Present" || r.lastPresentDay === todayIST,
  ).length;

  return { totalRiders: total, onboarded, pending, presentToday, active };
}

function rosterSearchTerm(filters: RiderRosterFilters): string {
  return filters.rider || filters.phone || "";
}

const KYC_FILTER_TO_API: Record<string, string> = {
  Verified: "APPROVED",
  Pending:  "PENDING",
  Rejected: "REJECTED",
};

function toApiDate(value: string): string {
  const s = (value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}

const ROSTER_BUCKET_FETCH_SIZE = 200;

export async function fetchRiderRoster(filters: RiderRosterFilters): Promise<RosterResponse> {
  const baseQuery = {
    store_id:   filters.warehouse,
    kyc_status: KYC_FILTER_TO_API[filters.onboarding] ?? "",
    q:          rosterSearchTerm(filters),
  };
  const lastDay = toApiDate(filters.lastDate);

  if (filters.status || lastDay) {
    const raw = await apiRequest<RawRidersPage>(
      `${ENDPOINTS.riders}${buildQuery({ ...baseQuery, page: 1, pageSize: ROSTER_BUCKET_FETCH_SIZE })}`,
    );
    let rows = adaptRidersPage(raw).rows;
    if (filters.status) rows = rows.filter((r) => r.currentStatus === filters.status);
    if (lastDay)        rows = rows.filter((r) => r.lastPresentDay === lastDay);
    const start = (filters.page - 1) * filters.pageSize;
    return {
      rows:       rows.slice(start, start + filters.pageSize),
      totalCount: rows.length,
    };
  }

  const raw = await apiRequest<RawRidersPage>(
    `${ENDPOINTS.riders}${buildQuery({
      ...baseQuery,
      page:     filters.page,
      pageSize: filters.pageSize,
    })}`,
  );
  return adaptRidersPage(raw);
}

export async function exportRidersCsv(filters: RiderRosterFilters): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riders}${buildQuery({
    store_id:   filters.warehouse,
    kyc_status: KYC_FILTER_TO_API[filters.onboarding] ?? "",
    q:          rosterSearchTerm(filters),
    format:     "csv",
  })}`);
}

export async function exportRiderShipmentsCsv(riderId: string, from?: string, to?: string): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riderShipments(riderId)}${buildQuery({ format: "csv", from, to })}`);
}

export async function exportRiderAttendanceCsv(riderId: string, from?: string, to?: string): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riderAttendance(riderId)}${buildQuery({ format: "csv", from, to })}`);
}

export async function fetchRiderDetail(id: string): Promise<RiderDetail | null> {
  let detail: RiderDetail;
  try {
    const ctx = await apiRequest<RawSupportContext>(ENDPOINTS.riderSupportContext(id));
    detail = adaptSupportContext(ctx);
  } catch (e) {
    const transient = e instanceof ApiError && (e.status >= 500 || e.status === 0);
    if (!transient) { redirectOnAuthError(e); throw e; }
    try {
      // Fetch the FULL bounded roster (pageSize = API max 200), not the default
      // page. Bug (Yoyo, FRES): the default /riders returns only page 1 of 50 while
      // the unscoped roster spans all stores (57+ riders), so a rider on page 2+ was
      // never found here → fetchRiderDetail returned null → the profile 404'd whenever
      // support-context 500'd. 200 covers the current all-store roster in one call.
      const listRaw = await apiRequest<RawRidersPage>(
        `${ENDPOINTS.riders}${buildQuery({ page: 1, pageSize: ROSTER_BUCKET_FETCH_SIZE })}`,
      );
      const match = (listRaw.items ?? []).find(
        (r: RawRider) => r.id === id || r.rider_code === id,
      );
      if (!match) return null;
      detail = adaptRiderAsDetail(match);
    } catch {
      return null;
    }
  }

  try {
    const att = await apiRequest<RawAttendance>(ENDPOINTS.riderAttendance(id));
    detail = { ...detail, ...adaptAttendance(att) };
  } catch {  }

  try {
    const ships = await apiRequest<RawRiderShipments>(ENDPOINTS.riderShipments(id));
    detail = { ...detail, currentOrders: (ships.items ?? []).map(adaptRiderShipment) };
  } catch {  }

  try {
    const stats = await apiRequest<RawRiderStats>(ENDPOINTS.riderStats(id));
    detail = { ...detail, ...adaptRiderStats(stats) };
  } catch {  }

  if (detail.homeStore && detail.homeStore !== "—") {
    detail = { ...detail, homeStoreId: detail.homeStore };
    try {
      const stores = await fetchStoreList();
      const match = stores.find((s) => s.store_id === detail.homeStoreId);
      if (match?.name) detail = { ...detail, homeStore: match.name };
    } catch {  }
  }

  return detail;
}

export async function submitAttendance(draft: AttendanceDraft): Promise<{ ok: true }> {
  // Editing an EXISTING punch → correction PUT keyed on the punch id. Mark-present
  // is idempotent (repeat = one open punch), so routing edits through it would
  // silently collapse them — the corrected/second row would never show.
  if (draft.sessionId) {
    return updateAttendanceSession(draft.riderId, draft.sessionId, {
      punchIn:  draft.punchInTime,
      punchOut: draft.punchOutTime || undefined,
      reason:   draft.reason,
    });
  }
  const storeId = draft.storeId || (await sessionStoreId()) || undefined;
  await apiRequest<unknown>(ENDPOINTS.riderMarkPresent(draft.riderId), {
    method: "POST",
    body: JSON.stringify({
      store_id: storeId,
      reason: draft.reason || "Marked present by dispatcher.",
      punch_in_time:  draft.punchInTime || undefined,
      punch_out_time: draft.punchOutTime || undefined,
    }),
  });
  return { ok: true };
}

export async function updateAttendanceSession(
  riderId: string,
  sessionId: string,
  body: { punchIn: string; punchOut?: string; reason: string },
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderAttendanceSession(riderId, sessionId), {
    method: "PUT",
    body: JSON.stringify({
      punch_in:  body.punchIn,
      punch_out: body.punchOut || undefined,
      reason:    body.reason,
    }),
  });
  return { ok: true };
}


export async function suspendRider(id: string, reason: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderSuspend(id), {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return { ok: true };
}

export async function reinstateRider(id: string, reason?: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderReinstate(id), {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return { ok: true };
}

export async function fetchSuspensionHistory(
  riderId: string,
  params: { page?: number; pageSize?: number } = {},
): Promise<SuspensionEvent[]> {
  const raw = await apiRequest<RawSuspensionHistoryPage>(
    `${ENDPOINTS.riderSuspensionHistory(riderId)}${buildQuery({ page: params.page, pageSize: params.pageSize })}`,
  );
  return (raw.items ?? []).map(adaptSuspensionEvent);
}

export async function assignRiderToStore(
  id: string,
  storeId: string,
  validUntil?: string,
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderAssignToStore(id), {
    method: "POST",
    body: JSON.stringify(validUntil ? { store_id: storeId, valid_until: validUntil } : { store_id: storeId }),
  });
  return { ok: true };
}

export async function returnRiderHome(id: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderReturnHome(id), { method: "POST" });
  return { ok: true };
}

export async function forceResetRider(id: string, reason?: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderForceReset(id), {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return { ok: true };
}



export async function approveRiderKyc(id: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderApproveKyc(id), { method: "POST" });
  return { ok: true };
}

export async function verifyRiderKycDoc(id: string, docType: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderKycVerify(id, docType), { method: "POST" });
  return { ok: true };
}

export async function rejectRiderKycDoc(
  id: string,
  docType: string,
  reason: string,
): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderKycReject(id, docType), {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return { ok: true };
}


export async function fetchRiderEvents(
  id: string,
  params: { type?: string; from?: string; to?: string; page?: number; pageSize?: number } = {},
): Promise<RiderEvent[]> {
  const raw = await apiRequest<RawRiderEventsPage>(
    `${ENDPOINTS.riderEvents(id)}${buildQuery({
      type:      params.type,
      from:      params.from,
      to:        params.to,
      page:      params.page,
      page_size: params.pageSize,
    })}`,
  );
  return (raw.events ?? []).map(adaptRiderEvent);
}

export async function fetchStoreAttendance(
  storeId: string,
  date?: string,
): Promise<StoreAttendanceRow[]> {
  const raw = await apiRequest<RawStoreAttendancePage>(
    `${ENDPOINTS.storeAttendance(storeId)}${buildQuery({ date })}`,
  );
  return (raw.rows ?? []).map(adaptStoreAttendanceRow);
}

export async function confirmQrSession(qrToken: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.qrSessionConfirm(qrToken), { method: "POST" });
  return { ok: true };
}


export async function fetchDispatchSettings(storeIdOverride?: string): Promise<DispatchSettings> {
  let settings: DispatchSettings = { ...DEFAULT_DISPATCH_SETTINGS };
  const storeId = storeIdOverride || (await resolveStoreId().catch(() => null));

  if (storeId) {
    try {
      const p = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
      if (typeof p.capacity?.auto_allocation_enabled === "boolean")
        settings = { ...settings, dispatchEnabled: p.capacity.auto_allocation_enabled };
      if (typeof p.capacity?.breach_threshold_pct === "number")
        settings = { ...settings, breachThresholdPct: p.capacity.breach_threshold_pct };
    } catch {  }
  }

  try {
    const versions = await apiRequest<RawConfigVersion[]>(
      `${ENDPOINTS.config}${buildQuery({ store_id: storeId ?? undefined })}`,
    );
    settings = applyConfigVersions(settings, versions);
  } catch {  }

  return settings;
}

export async function saveDispatchSettings(settings: DispatchSettings, storeIdOverride?: string): Promise<{ ok: true }> {
  const storeId = storeIdOverride || (await resolveStoreId());

  const patchConfig = (key: string, value: unknown) =>
    apiRequest<unknown>(ENDPOINTS.configKey(key), {
      method: "PATCH",
      body: JSON.stringify({ store_id: storeId, config_value: value }),
    });

  await Promise.all([
    ...(settings.dispatchEnabled
      ? [apiRequest<unknown>(ENDPOINTS.capacityTableStore(storeId), {
          method: "PATCH",
          body: JSON.stringify({ breach_threshold_pct: settings.breachThresholdPct }),
        })]
      : []),
    patchConfig(SETTINGS_CONFIG_KEYS.otp, {
      enabled:      settings.otpEnabled,
      threshold_inr: settings.valueBasedOtpAmount,
    }),
    patchConfig(SETTINGS_CONFIG_KEYS.geofence, {
      enabled:       settings.geofenceEnabled,
      radius_meters: settings.geofenceRadiusMeters,
    }),
    patchConfig(SETTINGS_CONFIG_KEYS.dispatch, {
      enabled:                     settings.dispatchEnabled,
      breach_threshold_pct:        settings.breachThresholdPct,
      second_breach_threshold_pct: settings.secondBreachThresholdPct,
      auto_assignment_timeout:     settings.autoAssignTimeoutPct,
    }).catch(() => {  }),
  ]);
  return { ok: true };
}


export async function fetchCapacityTable(): Promise<StoreCapacity[]> {
  const raw = await apiRequest<RawStoreCapacity[]>(ENDPOINTS.capacityTable);
  return (raw ?? []).map(adaptStoreCapacity);
}

export async function rebuildCapacityTable(storeId: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.capacityTableRebuild(storeId), {
    method: "POST",
    body: JSON.stringify({ confirm: "REBUILD" }),
  });
  return { ok: true };
}

export async function fetchConfigKeyHistory(
  configKey: string,
  storeId?: string,
): Promise<ConfigVersion[]> {
  const raw = await apiRequest<RawConfigVersion[]>(
    `${ENDPOINTS.configKeyHistory(configKey)}${buildQuery({ store_id: storeId })}`,
  );
  return (raw ?? []).map(adaptConfigVersion);
}

export async function fetchReasonCodes(category?: string): Promise<ReasonCode[]> {
  const raw = await apiRequest<RawReasonCode[]>(
    `${ENDPOINTS.reasonCodes}${buildQuery({ category })}`,
  );
  return (raw ?? []).map(adaptReasonCode);
}

export async function createReasonCode(input: {
  slug: string;
  label: string;
  category: string;
  isActive?: boolean;
}): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.reasonCodes, {
    method: "POST",
    body: JSON.stringify({
      slug: input.slug,
      label: input.label,
      category: input.category,
      ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
    }),
  });
  return { ok: true };
}


export async function fetchPromiseEvents(
  params: {
    orderId?: string;
    storeId?: string;
    eventType?: string;
    breachIndicator?: boolean;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<PromiseEvent[]> {
  const raw = await apiRequest<RawPromiseEventsPage>(
    `${ENDPOINTS.promiseEvents}${buildQuery({
      order_id:         params.orderId,
      store_id:         params.storeId,
      event_type:       params.eventType,
      breach_indicator: params.breachIndicator,
      from:             params.from,
      to:               params.to,
      page:             params.page,
      page_size:        params.pageSize,
    })}`,
  );
  return (raw.items ?? []).map(adaptPromiseEvent);
}

export async function fetchOrderPromiseHistory(orderId: string): Promise<PromiseEvent[]> {
  const raw = await apiRequest<RawPromiseEvent[]>(ENDPOINTS.orderPromiseHistory(orderId));
  return (raw ?? []).map(adaptPromiseEvent);
}

export async function fetchDispatchAudit(storeId: string): Promise<DispatchAuditRow[]> {
  const raw = await apiRequest<RawDispatchAuditRow[] | { items?: RawDispatchAuditRow[] }>(
    ENDPOINTS.dispatchAudit(storeId),
  );
  const items = Array.isArray(raw) ? raw : raw.items ?? [];
  return items.map(adaptDispatchAuditRow);
}

export async function fetchOverrideFrequencyReport(
  params: { storeId?: string; from?: string; to?: string; reasonCode?: string } = {},
): Promise<OverrideFrequencyRow[]> {
  const raw = await apiRequest<{ rows?: RawOverrideFrequencyRow[] }>(
    `${ENDPOINTS.reportOverrideFrequency}${buildQuery({
      store_id:    params.storeId,
      from:        params.from,
      to:          params.to,
      reason_code: params.reasonCode,
    })}`,
  );
  return (raw.rows ?? []).map(adaptOverrideFrequencyRow);
}

export async function fetchFailedDeliveryReport(
  params: { storeId?: string; from?: string; to?: string; page?: number; pageSize?: number } = {},
): Promise<FailedDeliveryRow[]> {
  const raw = await apiRequest<{ items?: RawFailedDeliveryRow[] }>(
    `${ENDPOINTS.reportFailedDelivery}${buildQuery({
      store_id:  params.storeId,
      from:      params.from,
      to:        params.to,
      page:      params.page,
      page_size: params.pageSize,
    })}`,
  );
  return (raw.items ?? []).map(adaptFailedDeliveryRow);
}

