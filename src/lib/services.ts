// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — the single public data API for the whole app.
//
// Every page/component imports its data functions from HERE. This layer is
// LIVE-ONLY: each function calls the BFF through apiRequest() against the
// endpoints in src/lib/api/endpoints.ts (the doc's §4/§5 contracts) and maps the
// snake_case response to camelCase via a per-endpoint ADAPTER. Mock data has been
// removed entirely.
//
// The BFF returns the `{ success, data, error }` envelope; apiRequest unwraps it
// and throws ApiError on failure. Endpoints the doc marks ⏳ "not built" (§6) are
// noted inline and either derive their values from live data or surface an error
// — they no longer fall back to mock.
// ─────────────────────────────────────────────────────────────────────────────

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
import { loadSession, storeIdsFromToken, ACCESS_KEY } from "@/lib/auth/session";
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

// ─── Deliveries board (§4.2) ─────────────────────────────────────────────────

/**
 * Deliveries KPI tiles (B1). Order/completion tiles come from GET
 * /stores/:id/summary (ordersToday = shipments.created, completionPct =
 * completion_rate), with /shipments as fallback; at-risk/breaches from
 * /breaches/tier1·tier2 (manager+; dispatcher → 403 → 0).
 *
 * The three RIDER tiles follow the PRD's 3-dimensional shift model (PRD1):
 * Shift Status (Active/Inactive), Workload (Idle/Busy, only when Active),
 * Location (In-Store/Ongoing/Returning, only when Active). So:
 *   • Active Riders   = riders ON SHIFT (Idle + Busy) → summary.riders.active,
 *       fallback to presence on-shift sections (in_store + out_for_delivery +
 *       returning). NOTE: includes in-store idle riders — Active ⊇ Idle.
 *   • Idle Riders     = Active AND idle workload → presence in_store (in store,
 *       no active delivery). A subset of Active.
 *   • Inactive Riders = OFF shift (break / auto-inactive / shift-ended / flagged)
 *       → presence other + location_issue.
 * These are SHIFT/session concepts — deliberately NOT the roster
 * (active_shipments_count / suspended), which counts registered riders
 * regardless of shift state (suspended = admin ban ≠ Inactive shift status).
 * On staging these read ~0 when no rider is checked in — that is PRD-accurate,
 * not a bug. Each source is independently catch-guarded.
 */
export async function fetchMetrics(storeIdOverride?: string): Promise<DashboardMetrics> {
  const storeId = storeIdOverride || (await sessionStoreId());
  const shipTotal = async (tab: string) =>
    (await apiRequest<RawShipmentsPage>(
      `${ENDPOINTS.shipments}${buildQuery({ tab, store_id: storeId || undefined, page: 1, page_size: 1 })}`,
    )).total ?? 0;
  // Orders-at-Risk (tier1) / Breaches (tier2) KPI counts — from the breach EVENT
  // endpoints, scoped to the selected store. The endpoints return breach events
  // across ALL stores, each tagged with store_id, so we filter client-side by
  // store_id (no store context → full count). ⚠️ The endpoints hard-cap at 100 rows
  // with no `total` (verified 2026-07-08): the global top-100 window is shared across
  // stores, so a store's count can under-report once total breach events exceed 100
  // (e.g. BLR reads 95 because GGN's 5 events consume the other slots). Accurate
  // counts need a backend `total` / lifted cap — see the "Closed & removed — Gap 4
  // store-scoping" note in docs/backend-gaps.md (store filter fixed; cap residual).
  const breachCount = async (path: string) => {
    const items = (await apiRequest<{ items?: { store_id?: string }[] }>(path)).items ?? [];
    return storeId ? items.filter((it) => it.store_id === storeId).length : items.length;
  };

  const [summary, allOrders, doneOrders, atRisk, breached, presence] = await Promise.all([
    storeId
      ? apiRequest<RawStoreSummary>(ENDPOINTS.storeSummary(storeId)).catch(() => null)
      : Promise.resolve(null),
    shipTotal("all").catch(() => 0),
    shipTotal("done").catch(() => 0),
    breachCount(ENDPOINTS.breachesTier1).catch(() => 0),
    breachCount(ENDPOINTS.breachesTier2).catch(() => 0), // 403 for dispatcher → 0
    storeId
      ? apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId)).catch(() => null)
      : Promise.resolve(null),
  ]);

  const s = summary?.shipments ?? undefined;
  const c = presence?.counts ?? {};
  const derivedCompletion = allOrders > 0 ? Math.round((doneOrders / allOrders) * 100) : 0;

  // PRD shift model — "Active" spans every ON-SHIFT bucket, so the card equals the
  // sum of the four rider-panel tabs (Available + Assigned + In Route + Returning),
  // which fetchShiftRiders reads from presence.sections.
  // ⚠️ The counts object has NO `in_store` key (verified live 2026-07-08) — that's a
  // legacy/unused bucket; the idle-in-store bucket is `available`, and `assigned`
  // was omitted entirely. Reading `in_store` made Active/Idle read 0 while the panel
  // showed riders (Available 1 + Assigned 2 → panel 3, card 0). Use the same keys as
  // adaptPresenceCounts.
  const onShift =
    (c.available ?? 0) + (c.assigned ?? 0) + (c.out_for_delivery ?? 0) + (c.returning ?? 0);

  return {
    ordersToday:    s?.created ?? 0,
    completionPct:  s?.completion_rate != null ? Math.round(s.completion_rate * 100) : derivedCompletion,
    ordersAtRisk:   atRisk,
    breaches:       breached,
    activeRiders:   onShift,
    idleRiders:     c.available ?? 0,   // idle = on-shift, in-geofence, no active orders
    inactiveRiders: (c.other ?? 0) + (c.location_issue ?? 0),
  };
}

/** Shared board query params — used by fetchOrders AND exportOrdersCsv so the
 *  CSV is exactly the current view. The "Order date" filter picks a single day
 *  → date_from = date_to (A2/§0b). ("SLA End" date has no API param — inert.)
 *  The board's native date inputs already emit "YYYY-MM-DD" (the API format). */
function orderQueryParams(filters: OrderFilters): Record<string, unknown> {
  const day = filters.orderDate || undefined;
  return {
    // API requires kebab-case tab ("To Assign" → "to-assign"). REQUIRED param.
    tab:              ORDER_TAB_API[filters.tab] ?? "all",
    q:                filters.orderId,
    delivery_address: filters.address,
    rider_id:         filters.rider,
    // The "Select Status" dropdown offers DISPLAY labels; the API expects the
    // raw UPPERCASE state enum. Map it; unmapped labels pass through (match none).
    state:            filters.status ? (ORDER_STATUS_TO_API[filters.status] ?? filters.status) : undefined,
    // ✅ D5 — Class / Payment / Timeline now have server-side params.
    // UI labels ("Frozen"/"Prepaid"/"At Risk") → raw enums the API expects.
    dispatch_class:   filters.orderClass ? filters.orderClass.toUpperCase() : undefined,
    payment_mode:     filters.paymentSearch ? filters.paymentSearch.toUpperCase() : undefined,
    sla_status:       ORDER_SLA_TO_API[filters.timelineStatus] ?? undefined,
    // Board-selected store (URL-driven SSR). Empty → unscoped (session default).
    store_id:         filters.storeId || undefined,
    date_from:        day,
    date_to:          day,
  };
}

// ✅ D5 / gap #4 — Timeline ("Timelines" column) display labels → sla_status API
// enum. Backend now accepts ON_TIME | AT_RISK | BREACHED (BE handoff 2026-06-25).
// ⚠️ Known backend issue (verified 2026-06-26): the server only honors BREACHED —
// sla_status=ON_TIME (and AT_RISK) returns 0 rows even when matching orders exist
// (e.g. the Done tab is 100% ON_TIME yet filtering ON_TIME returns nothing). So the
// "On Track" / "At Risk" filters will read empty until the backend fixes it; the
// FE sends the correct enum so they light up the moment it does.
const ORDER_SLA_TO_API: Record<string, string> = {
  "On Track": "ON_TIME",
  "On Time":  "ON_TIME",
  "At Risk":  "AT_RISK",    // was "BREACHED" (stale) — backend added the AT_RISK enum
  "Delayed":  "BREACHED",
  "Breach":   "BREACHED",
};

/** Orders panel — GET /admin-dispatch/shipments. */
export async function fetchOrders(filters: OrderFilters): Promise<OrdersResponse> {
  const baseParams = orderQueryParams(filters);
  // ✅ D4 — one /shipments/summary call replaces the five per-tab count requests.
  // Scope the summary to the board-selected store (URL-driven), else the session store.
  const storeId = filters.storeId || (await sessionStoreIds()).find((s) => s !== "*");

  const [raw, summary] = await Promise.all([
    // A failed page fetch (e.g. the not-yet-supported tab=return → 400, or a
    // transient error for one tab) must NOT wipe the tab COUNTS, which come from
    // the independent /summary call below. Degrade to an empty page instead of
    // throwing the whole response away (which zeroed every tab).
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
    : { orders: [], totalCount: 0, tabCounts: { packing: 0, toAssign: 0, inProgress: 0, done: 0, return: 0, all: 0 } };
  return {
    ...result,
    // Tab counts come from the store-scoped summary (independent of the current
    // tab), so they stay correct even when THIS tab's page fetch failed.
    tabCounts: summary ? adaptShipmentsSummary(summary) : result.tabCounts,
  };
}

/** Orders CSV export (B8) — GET /shipments?format=csv with the CURRENT filters
 *  ("export = current view"). Server caps at 10k rows (X-Export-Truncated). */
export async function exportOrdersCsv(filters: OrderFilters): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.shipments}${buildQuery({
    ...orderQueryParams(filters),
    format: "csv",
  })}`);
}

/**
 * The session's store scope, resolved in BOTH environments:
 *   • client → the decoded session store (loadSession);
 *   • server → the access-token cookie read via next/headers, decoded the same
 *     way (loadSession() is client-only — it returns null during SSR, which would
 *     otherwise break every server-rendered page that needs a store).
 * Dynamic import mirrors the API client's server-side token read.
 */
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

/** The store the current session is scoped to (presence is per-store): the first
 *  non-wildcard storeId from the JWT, or null (e.g. an all-stores "*" account). */
async function sessionStoreId(): Promise<string | null> {
  const ids = await sessionStoreIds();
  return ids.find((id) => id !== "*") ?? null;
}

/** The user's last board-selected store (navbar switcher), read from the shared
 *  cookie — server-side via next/headers, client-side via document.cookie. Lets an
 *  all-stores admin's store choice carry across the Deliveries / Riders / Settings
 *  pages instead of each resetting to the first store. Null if absent. */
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

/** The session store, or throw — for endpoints that are meaningless without a
 *  store scope (presence/attendance). Surfaces as a NO_STORE_CONTEXT error. */
async function requireStoreId(): Promise<string> {
  const storeId = await sessionStoreId();
  if (!storeId) {
    throw new ApiError("NO_STORE_CONTEXT", 0, "No store in your session.");
  }
  return storeId;
}

/** Store to use for store-scoped Settings reads/writes. Prefers the session store;
 *  for an all-stores admin (`storeIds:["*"]`, no concrete store) it falls back to
 *  the FIRST store — a STOPGAP (see backend-gaps #8). Forward-compatible: once a
 *  real store context exists (session store, or a shared board-selected store),
 *  `sessionStoreId()` returns it and the fallback is never hit — no change here. */
async function resolveStoreId(): Promise<string> {
  const sessionStore = await sessionStoreId();
  if (sessionStore) return sessionStore;
  const stores = await fetchStoreList();
  const fallback = stores.find((s) => s.active)?.store_id ?? stores[0]?.store_id;
  if (!fallback) {
    throw new ApiError("NO_STORE_CONTEXT", 0, "No store available to save settings.");
  }
  return fallback;
}

/** Default store for a fresh Deliveries load with no ?storeId=: the session store
 *  (store-scoped user), else the first ACTIVE store (all-stores admin), else the
 *  first store, else null. Non-throwing sibling of resolveStoreId — used by the
 *  board page to normalize the URL so the store chip, the fetched data, and the
 *  URL all agree (see backend-gaps #2). Returns null (→ no redirect) when no store
 *  is available, so a down store list can never cause a redirect loop. */
export async function getDefaultStoreId(): Promise<string | null> {
  const sessionStore = await sessionStoreId();
  if (sessionStore) return sessionStore;
  const stores = await fetchStoreList();
  // All-stores admin (no session store): prefer the user's last board selection
  // (shared cookie) so a store picked on one page carries to the others — but only
  // if it's still a real store (a stale/removed store falls through to first-active).
  const selected = await selectedStoreCookie();
  if (selected && stores.some((s) => s.store_id === selected)) return selected;
  return stores.find((s) => s.active)?.store_id ?? stores[0]?.store_id ?? null;
}

/** Riders panel — GET /stores/:storeId/presence (primary sections) with
 *  GET /riders roster as universal fallback when presence sections are empty.
 *
 *  All three tab rider lists are resolved in one call so that the badge count
 *  always matches what clicking the tab reveals (no presence-counts vs
 *  presence-sections divergence):
 *    • presence section non-empty  → use those riders for that tab
 *    • presence section empty      → roster bucket (active_shipments_count > 0
 *      → Busy; non-suspended, no active orders → In Store; Returning stays [])
 *  Tab counts are derived from the resolved lists, never from presence.counts. */
export async function fetchShiftRiders(status: RiderShiftTab, storeIdOverride?: string): Promise<RidersResponse> {
  const storeId = storeIdOverride || (await sessionStoreId());
  if (!storeId) {
    return {
      riders: [], totalCount: 0,
      tabCounts: { available: 0, assigned: 0, inRoute: 0, returning: 0 },
      sections: { available: [], assigned: [], inRoute: [], returning: [] },
    };
  }

  const presenceRaw = await apiRequest<RawPresencePage>(
    ENDPOINTS.storePresence(storeId),
  ).catch(() => null);

  // Rider KPI board (FRES-788): four ON-SHIFT (Active) buckets sourced from the
  // presence SECTIONS — Available (in-geofence, no orders) | Assigned (has orders,
  // not yet started) | In Route (out_for_delivery) | Returning (all shipments
  // terminal, still punched in). Source is the presence SECTIONS only — NOT the
  // roster (which lists registered riders regardless of shift state; see fetchMetrics).
  // Counts derive from the same lists so a tab badge always equals its list.
  // On staging these are empty when no rider is checked in — PRD-accurate.
  const availableRiders = (presenceRaw?.sections?.available        ?? []).map(adaptPresenceRider);
  const assignedRiders  = (presenceRaw?.sections?.assigned         ?? []).map(adaptPresenceRider);
  const inRouteRiders   = (presenceRaw?.sections?.out_for_delivery ?? []).map(adaptPresenceRider);
  const returningRiders = (presenceRaw?.sections?.returning        ?? []).map(adaptPresenceRider);

  const tabRiders =
    status === "Assigned"  ? assignedRiders :
    status === "In Route"  ? inRouteRiders :
    status === "Returning" ? returningRiders :
    availableRiders;

  return {
    riders:     tabRiders,
    totalCount: tabRiders.length,
    tabCounts: {
      available: availableRiders.length,
      assigned:  assignedRiders.length,
      inRoute:   inRouteRiders.length,
      returning: returningRiders.length,
    },
    // All four buckets so the client tab switch is instant + local (no refetch).
    sections: { available: availableRiders, assigned: assignedRiders, inRoute: inRouteRiders, returning: returningRiders },
  };
}

/** Current board auto-assignment state (Deliveries "Auto assigning orders"
 *  toggle). Read from presence.capacity.auto_allocation_enabled, which is
 *  dispatcher-readable (§5.3). Never throws — defaults to false on any failure. */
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

/** Toggle board auto-assignment — PATCH /auto-allocation/:store { enabled }.
 *  The same endpoint the Settings page writes via saveDispatchSettings. Requires
 *  lm_store_manager | lm_ops_admin; a dispatcher gets 403 → INSUFFICIENT_SCOPE,
 *  surfaced as an ApiError so the caller can revert the optimistic toggle. */
export async function setAutoAssignEnabled(enabled: boolean, storeIdOverride?: string): Promise<{ ok: true }> {
  const storeId = storeIdOverride || (await requireStoreId());
  await apiRequest<unknown>(ENDPOINTS.autoAllocation(storeId), {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
  return { ok: true };
}

/** Sidebar online-rider counts — derived from the same presence payload. Rendered
 *  in the dashboard LAYOUT, so it must never throw (that would crash every route);
 *  no store context → zero counts (empty state). */
export async function fetchRiderShiftCounts(): Promise<RiderTabCounts> {
  const storeId = await sessionStoreId();
  if (!storeId) return { available: 0, assigned: 0, inRoute: 0, returning: 0 };
  try {
    const raw = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
    return adaptPresenceCounts(raw);
  } catch {
    // Any API error (invalid/expired token, network) must not crash the layout.
    // AuthGate handles the redirect to /signin once it mounts on the client.
    return { available: 0, assigned: 0, inRoute: 0, returning: 0 };
  }
}

/** Full store list for the TopBar location dropdown (GET /rider/stores).
 *  Returns all items so the page can build the picker. Empty on error. */
export async function fetchStoreList(): Promise<RawStoreListItem[]> {
  try {
    const raw = await apiRequest<RawStoreList>(ENDPOINTS.storeList);
    return raw.items ?? [];
  } catch {
    return [];
  }
}

/** Store address for the TopBar location chip — matched by sessionStoreId.
 *  Falls back to the storeId code so the header never crashes. */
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

/** Rider options for the Deliveries "Search Rider" filter — { id (UUID), name }.
 *  The board's rider filter sends `rider_id` (a UUID), so a free-text name box
 *  can't work; this powers a name dropdown that sends the picked id. Sourced from
 *  the /riders roster (no store filter, same as the rider panel). Empty on error
 *  so the filter degrades to "no options" rather than crashing the board. */
export async function fetchRiderOptions(): Promise<{ id: string; name: string }[]> {
  try {
    const raw = await apiRequest<RawRidersPage>(
      `${ENDPOINTS.riders}${buildQuery({ page: 1, page_size: 200 })}`,
    );
    return (raw.items ?? [])
      // Name search only — drop riders with no real name (they'd otherwise show
      // as their RDR-code / UUID, which isn't searchable by name).
      .filter((r) => (r.full_name ?? "").trim() !== "")
      .map((r) => ({ id: r.id, name: r.full_name!.trim() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

// ─── Order details + logs (§4.3 / §5.6) ──────────────────────────────────────

/**
 * Server-only: an expired/invalid access token surfaces as a 401 ApiError during
 * SSR (server components can't refresh tokens the way the client API layer does).
 * Turn it into a graceful sign-in redirect instead of an unhandled error overlay /
 * error boundary. Call inside a catch BEFORE other handling; it throws
 * NEXT_REDIRECT (never returns) on a 401, otherwise returns so the caller keeps
 * its own error handling.
 */
function redirectOnAuthError(e: unknown): void {
  if (e instanceof ApiError && e.status === 401) {
    redirect("/signin?reason=expired");
  }
}

/** Order detail (B2) — GET /admin-dispatch/shipments/:id (unified BFF aggregate:
 *  last-mile timeline + order-service items/totals/rider). `id` is the SHIPMENT
 *  id (= fulfillment id), NOT the display order code — the board routes by
 *  Order.shipmentId for exactly this reason. Returns null on NOT_FOUND so the
 *  route renders notFound(); other errors propagate. The order block is
 *  best-effort (adaptShipmentDetail sets orderUnavailable when it's missing). */
export async function fetchOrderById(id: string): Promise<Order | null> {
  try {
    const raw = await apiRequest<RawShipmentDetail>(ENDPOINTS.shipmentById(id));
    const order = adaptShipmentDetail(raw);
    // The shipment-detail payload returns the rider as an unresolved id only
    // (order.rider is null; just the header rider_id) — adaptShipmentDetail then
    // shows the UUID as name with no phone. Resolve the real name/phone via the
    // rider support-context (single lookup by id). Best-effort: any failure keeps
    // the UUID fallback rather than breaking the page.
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
      } catch { /* keep UUID fallback */ }
    }
    // The detail payload carries only store_id (no merchant/store NAME). Resolve
    // the human store name for the header meta ("{merchant} · Slot: …") from the
    // store list. Best-effort: any failure leaves merchant blank rather than
    // breaking the page.
    if (!order.merchant && raw.store_id) {
      try {
        const stores = await apiRequest<RawStoreList>(ENDPOINTS.storeList);
        const match = (stores.items ?? []).find((s) => s.store_id === raw.store_id);
        if (match?.name) order.merchant = match.name;
      } catch { /* leave merchant blank */ }
    }
    return order;
  } catch (e) {
    redirectOnAuthError(e); // 401 (expired/invalid token) → graceful /signin redirect
    if (e instanceof ApiError && (e.code === "NOT_FOUND" || e.code === "SHIPMENT_NOT_FOUND" || e.status === 404)) {
      return null;
    }
    throw e;
  }
}

/** ✅ O3 — Invoice (ERPNext): GET /admin-lm/shipments/:id/invoice.
 *  Returns the signed URL + status. `invoiceUrl` is null for any non-READY
 *  status (NOT_FOUND | NO_DELIVERY_NOTE | UNCONFIGURED | UNAVAILABLE) — callers
 *  render a disabled state instead of opening a null URL. `id` is the SHIPMENT id. */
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

/** ✅ O2 — Generate the RETURN OTP: POST /admin-lm/shipments/:id/return-otp/generate.
 *  Return shipments only (the FE gates this on Order.isReturn). Requires
 *  lm_store_manager+. Returns the freshly generated 6-digit OTP. */
export async function generateReturnOtp(id: string): Promise<string> {
  const raw = await apiRequest<{ otp?: string }>(ENDPOINTS.shipmentReturnOtp(id), {
    method: "POST",
    body: JSON.stringify({}),
  });
  return raw.otp ?? "";
}

/** Order Timeline / Detail Log — GET /shipments/:id/logs.
 *  📄 Response shape per doc §5.6: { …header, timeline: [kind-tagged items] }.
 *  ⚠️ The path id is the Saleor fulfillmentId/shipment id, NOT the display order
 *  code — verify the id source when wiring the page. */
export async function fetchOrderLogs(orderId: string): Promise<LogEntry[]> {
  const raw = await apiRequest<RawShipmentLogs>(ENDPOINTS.shipmentLogs(orderId));

  // Resolve rider display name. Preferred path: support-context (rich profile).
  // Fallback: riders directory filtered by store_id — support-context returns 500
  // for some rider UUIDs (backend bug); the roster list is reliable and includes
  // full_name for the same UUID.
  let resolvedRiderName: string | undefined;
  if (raw.rider_id) {
    try {
      const ctx = await apiRequest<RawSupportContext>(ENDPOINTS.riderSupportContext(raw.rider_id));
      const name = ctx.rider?.fullName?.trim();
      if (name) resolvedRiderName = name;
    } catch { /* try roster fallback below */ }

    if (!resolvedRiderName && raw.store_id) {
      try {
        const roster = await apiRequest<{ items: Array<{ id: string; full_name?: string | null }> }>(
          `${ENDPOINTS.riders}?store_id=${encodeURIComponent(raw.store_id)}&pageSize=200`,
        );
        const match = roster.items?.find((r) => r.id === raw.rider_id);
        const name = match?.full_name?.trim();
        if (name) resolvedRiderName = name;
      } catch { /* keep abbreviated-UUID fallback */ }
    }
  }

  return adaptShipmentLogs(raw, resolvedRiderName);
}

/** Reassign — POST /shipments/:id/assign. ✅ VERIFIED body contract: { rider_id }
 *  is REQUIRED (empty body → VALIDATION_FAILED path ["rider_id"]). The success
 *  `data` shape is unverified (no live shipment to assign), so we ignore it:
 *  apiRequest throws ApiError on any non-success envelope, so reaching this line
 *  means it succeeded. */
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

/**
 * Override — POST /shipments/:id/override (§5.1). Assigns a non-recommended rider
 * with a reason. `reasonCode` must be an active `assignment_override` reason
 * (see fetchReasonCodes); reasonCode "other" requires `reasonComment` ≥10 chars.
 * Errors surface as ApiError: VALIDATION_FAILED (unknown/inactive reason),
 * CONFLICT (rider KYC/suspended/different store), INSUFFICIENT_SCOPE.
 */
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

/** Allowed manual transitions — GET /admin-lm/shipments/:id/transition (§5.1).
 *  Returns the current state + the states it may move to, per the state machine. */
export async function fetchAllowedTransitions(orderId: string): Promise<OrderTransitionInfo> {
  const raw = await apiRequest<RawTransitionInfo>(ENDPOINTS.shipmentTransition(orderId));
  return adaptTransitionInfo(raw);
}

/** Manual status change — POST /admin-lm/shipments/:id/transition (§5.1).
 *  `toState` is a raw API state from fetchAllowedTransitions().allowedTransitions
 *  (e.g. "OUT_FOR_DELIVERY"). `reason` is optional (≤280 chars). */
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

/** Failed-delivery note — POST /shipments/:id/delivery-note (§5.1). `note` ≤200
 *  chars; PATCHes the ERPNext Delivery Note. */
export async function addDeliveryNote(orderId: string, note: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.shipmentDeliveryNote(orderId), {
    method: "POST",
    body: JSON.stringify({ note }),
  });
  return { ok: true };
}

/** Per-order masked-call audit — GET /admin-lm/orders/:id/masked-calls (§5.6).
 *  Phones are server-redacted to the last 4 digits. */
export async function fetchMaskedCalls(orderId: string): Promise<MaskedCall[]> {
  const raw = await apiRequest<RawMaskedCall[]>(ENDPOINTS.maskedCalls(orderId));
  return (raw ?? []).map(adaptMaskedCall);
}

/** Per-store dispatch queue — GET /admin-lm/stores/:storeId/dispatch-queue (§4.3).
 *  Returns up to 100 shipment rows (createdAt asc). Rows share the /shipments
 *  field set (+ phone/coords/otp which Order drops), so we reuse adaptShipment.
 *  Tolerates either a bare array or an { items } wrapper. */
export async function fetchDispatchQueue(storeId: string): Promise<Order[]> {
  const raw = await apiRequest<RawShipment[] | { items?: RawShipment[] }>(
    ENDPOINTS.dispatchQueue(storeId),
  );
  const items = Array.isArray(raw) ? raw : raw.items ?? [];
  return items.map(adaptShipment);
}

// ─── Deliveries board: sync failures + breaches (§5.7 / §5.2) ────────────────

/** ERP sync-failure banner rows — GET /admin-dispatch/sync-failures (§5.7). */
export async function fetchSyncFailures(): Promise<SyncFailure[]> {
  const raw = await apiRequest<RawSyncFailuresPage>(ENDPOINTS.syncFailures);
  return (raw.items ?? []).map(adaptSyncFailure);
}

/** Retry a failed ERP sync — POST /sync-failures/:saleorOrderId/retry (§5.7). */
export async function retrySyncFailure(orderId: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.syncFailureRetry(orderId), { method: "POST" });
  return { ok: true };
}

/** Dismiss a breach event — POST /breaches/:tier/:eventId/dismiss (§5.2).
 *  tier1 is dispatcher+; tier2 is manager/ops only (dispatcher → 403). */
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

// ─── Riders: available, roster, profile (§4.3 / §4.4 / §4.5) ──────────────────

/** Assign dropdown — GET /riders/available. The BFF wraps list payloads as
 *  `{ items, total, … }` (verified live), but the doc shows a bare array — so
 *  accept either: a bare array, or an object carrying the list under
 *  items/riders/data. Anything else degrades to an empty list, not a throw. */
export async function fetchEligibleRiders(storeId?: string): Promise<EligibleRider[]> {
  // Scope to the order's store when known (§5.3). The endpoint accepts ?storeId=.
  const raw = await apiRequest<unknown>(
    `${ENDPOINTS.ridersAvailable}${buildQuery({ storeId })}`,
  );
  const list: RawAvailableRider[] = Array.isArray(raw)
    ? (raw as RawAvailableRider[])
    : (((raw as { items?: RawAvailableRider[]; riders?: RawAvailableRider[]; data?: RawAvailableRider[] } | null)?.items
        ?? (raw as { riders?: RawAvailableRider[] } | null)?.riders
        ?? (raw as { data?: RawAvailableRider[] } | null)?.data
        ?? []));
  // PRD Epic 5: only Active + In-Store + Idle riders are eligible. /riders/available
  // currently returns riders regardless of location/workload (backend-gaps #1) — so
  // filter client-side as a stopgap: in-store AND no active shipments.
  const eligible = list.filter((r) => {
    const status = (r.status ?? "").toUpperCase();
    const inStore = status === "AVAILABLE_IN_STORE" || status.endsWith("IN_STORE");
    const busy = (r.active_shipments ?? r.active_shipments_count ?? 0) > 0;
    return inStore && !busy;
  });
  // PRD: longest-idle-first (the API's ordering isn't guaranteed).
  return eligible
    .map(adaptAvailableRider)
    .sort((a, b) => b.idleSinceMinutes - a.idleSinceMinutes);
}

/**
 * Roster KPI tiles. Every count is derived from the SAME GET /admin-dispatch/
 * riders endpoint the roster table reads, so the cards always agree with the
 * list (whatever store scope the backend applies to that endpoint for the role).
 *
 * Previously the tiles read a per-store GET /stores/:id/summary scoped to the
 * session's store, while the list is unscoped — so an ops-admin whose JWT is
 * scoped to a near-empty store saw "Total Riders: 1" above a 10-row list. Using
 * one source for both removes that mismatch.
 *
 *   total / onboarded / pending / presentToday  → count queries (q.total, exact
 *     at any scale). present_on=<today, IST> = riders with ≥1 attendance session
 *     today (A3). active → counted from the roster's mapped currentStatus, since
 *     the API has no single "active" filter (the bucket spans several enums).
 */
export async function fetchRiderRosterMetrics(storeIdOverride?: string): Promise<RiderRosterMetrics> {
  // Scope every count to the selected store (Warehouse filter) so the cards match
  // the store-scoped roster. buildQuery skips store_id when it's blank/undefined.
  const storeId = storeIdOverride || undefined;
  const count = async (q: Record<string, unknown>) =>
    (await apiRequest<RawRidersPage>(`${ENDPOINTS.riders}${buildQuery({ store_id: storeId, ...q })}`)).total ?? 0;
  // Today in IST (the zone the attendance/present_on day is keyed on), YYYY-MM-DD.
  const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [total, onboarded, pending, presentToday, roster] = await Promise.all([
    count({ page: 1, pageSize: 1 }).catch(() => 0),
    count({ kyc_status: "APPROVED", page: 1, pageSize: 1 }).catch(() => 0),
    count({ kyc_status: "PENDING", page: 1, pageSize: 1 }).catch(() => 0),
    count({ present_on: todayIST, page: 1, pageSize: 1 }).catch(() => 0),
    // "Active" has no server-side count (its enums can't be OR-ed), so derive it
    // from the mapped roster the same way the table + status filter do.
    apiRequest<RawRidersPage>(
      `${ENDPOINTS.riders}${buildQuery({ store_id: storeId, page: 1, pageSize: ROSTER_BUCKET_FETCH_SIZE })}`,
    ).catch(() => null),
  ]);

  const active = roster
    ? adaptRidersPage(roster).rows.filter((r) => r.currentStatus === "Active").length
    : 0;

  return { totalRiders: total, onboarded, pending, presentToday, active };
}

/** The roster endpoint exposes a SINGLE free-text param `q`, which substring-
 *  matches BOTH the rider name and the phone number (verified on stage:
 *  q=988 → phone match, q=Nicky → name match). The UI has two separate boxes
 *  (Name + Phone), but the API can't AND them server-side, so we send whichever
 *  is filled (name takes precedence when both are). This is why the Phone box
 *  previously did nothing — only `filters.rider` was being mapped to `q`. */
function rosterSearchTerm(filters: RiderRosterFilters): string {
  return filters.rider || filters.phone || "";
}

// KYC dropdown display value → API kyc_status enum (verified on stage: the param
// rejects anything but APPROVED|PENDING|REJECTED with VALIDATION_FAILED). The
// roster column shows "Verified" for the API's APPROVED (see KYC_STATUS_MAP in
// adapters), so the filter offers the same three display values.
const KYC_FILTER_TO_API: Record<string, string> = {
  Verified: "APPROVED",
  Pending:  "PENDING",
  Rejected: "REJECTED",
};

/** Normalise the Last-Present date field to a YYYY-MM-DD day key. The picker is
 *  a native <input type="date"> (already YYYY-MM-DD); the legacy DD-MM-YYYY text
 *  form is still accepted. Returns "" for blank/invalid input. */
function toApiDate(value: string): string {
  const s = (value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;            // native date input
  const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);          // DD-MM-YYYY fallback
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}

// Page size for the client-side filter fetch (see fetchRiderRoster). 200 is the
// API's max pageSize (500 → VALIDATION_FAILED); a store's roster is bounded and
// sits well within this, so one page covers it.
const ROSTER_BUCKET_FETCH_SIZE = 200;

/** Roster directory — GET /admin-dispatch/riders.
 *
 *  Two filters are applied CLIENT-SIDE because the API can't express them the
 *  way the table shows them:
 *   • Current Status — the PRD's Active/Inactive/Not-Present buckets each span
 *     several raw presence enums; the API `status` param takes only ONE enum
 *     (repeated params ignored, comma-lists 422).
 *   • Last Present On Date — the column shows `last_location_at`, but the API's
 *     only date param `present_on` is ATTENDANCE-based (a DIFFERENT day), which
 *     made "pick 18 Jun → see a 17 Jun row". We match the column instead.
 *
 *  When either is active we fetch the roster (store/kyc/q still filter server-
 *  side), map rows via adaptRidersPage, filter by currentStatus / lastPresentDay,
 *  then paginate client-side. The roster is store-scoped and bounded, so one
 *  large-page fetch covers it. */
export async function fetchRiderRoster(filters: RiderRosterFilters): Promise<RosterResponse> {
  const baseQuery = {
    store_id:   filters.warehouse,                         // store CODE (e.g. STORE-BLR-001)
    kyc_status: KYC_FILTER_TO_API[filters.onboarding] ?? "",
    q:          rosterSearchTerm(filters),
  };
  const lastDay = toApiDate(filters.lastDate); // YYYY-MM-DD (matches RiderRow.lastPresentDay) or ""

  // ⚠️ R2 STILL BROKEN ON BACKEND (verified live 2026-06-22): the `status` param
  // is IGNORED — filtering by the Active enums vs the Not-Present enums returns
  // the identical mixed-status set. The backend doc claims it's resolved, but the
  // multi-status filter does not actually filter, so Current Status (and the
  // Last-Present date, whose only API param is the unrelated attendance-based
  // present_on) stay CLIENT-side: fetch one bounded store-scoped page, filter on
  // the mapped column, then paginate. Re-enable server-side once the API filters.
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

/** Riders CSV export (B8) — GET /riders?format=csv with the CURRENT filters.
 *  NOTE: Current Status and Last Present On Date are NOT applied to the export —
 *  both are client-side filters (see fetchRiderRoster) the server-side CSV can't
 *  express. The store / KYC / name-phone filters all apply. */
export async function exportRidersCsv(filters: RiderRosterFilters): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riders}${buildQuery({
    store_id:   filters.warehouse,
    kyc_status: KYC_FILTER_TO_API[filters.onboarding] ?? "",
    q:          rosterSearchTerm(filters),
    // ⚠️ R2: the status filter is ignored by the backend (see fetchRiderRoster),
    // and Current Status / Last Present date are client-side filters the
    // server-side CSV can't express. Store / KYC / name-phone all apply.
    format:     "csv",
  })}`);
}

/** ✅ RP6 — Rider order report CSV: GET /riders/:id/shipments?format=csv.
 *  `id` is the rider UUID. Server streams text/csv (X-Export-Truncated if capped). */
export async function exportRiderShipmentsCsv(riderId: string, from?: string, to?: string): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riderShipments(riderId)}${buildQuery({ format: "csv", from, to })}`);
}

/** ✅ RP5 — Rider attendance report CSV: GET /riders/:id/attendance?format=csv&from&to.
 *  `id` is the rider UUID. */
export async function exportRiderAttendanceCsv(riderId: string, from?: string, to?: string): Promise<Blob> {
  return fetchBlob(`${ENDPOINTS.riderAttendance(riderId)}${buildQuery({ format: "csv", from, to })}`);
}

/** Rider profile — GET /riders/:id/support-context. ✅ identity fields verified.
 *  support-context is slim (no rating/perf/vehicle/bank/orders); those return as
 *  honest "no data" placeholders until the §6 stats/KYC endpoints ship and we
 *  overlay them. attendanceHistory + todayAttendance come from a follow-up call.
 *
 *  Server-rendered (riders/[id]/page.tsx) — works via cookie-based tokens, which
 *  the API client reads server-side through next/headers. */
export async function fetchRiderDetail(id: string): Promise<RiderDetail | null> {
  // support-context is the primary source; if it 500s (backend bug), fall back
  // to the riders list and build a partial profile — enough to render the page.
  let detail: RiderDetail;
  try {
    const ctx = await apiRequest<RawSupportContext>(ENDPOINTS.riderSupportContext(id));
    detail = adaptSupportContext(ctx);
  } catch (e) {
    // Fall back to the roster row when support-context fails for a transient
    // reason — a 5xx OR a network/timeout blip (status 0). Anything else (e.g.
    // a real 404/403) propagates. Keeps the profile renderable during staging
    // hiccups instead of erroring the whole page.
    const transient = e instanceof ApiError && (e.status >= 500 || e.status === 0);
    if (!transient) { redirectOnAuthError(e); throw e; } // 401 → graceful /signin redirect
    try {
      const listRaw = await apiRequest<RawRidersPage>(ENDPOINTS.riders);
      const match = (listRaw.items ?? []).find(
        (r: RawRider) => r.id === id || r.rider_code === id,
      );
      if (!match) return null;
      detail = adaptRiderAsDetail(match);
    } catch {
      return null; // roster lookup also blipped — render notFound rather than crash
    }
  }

  // Attendance (separate call) — overlay history + today's card. Supplementary,
  // so a failure must not sink the profile.
  try {
    const att = await apiRequest<RawAttendance>(ENDPOINTS.riderAttendance(id));
    detail = { ...detail, ...adaptAttendance(att) };
  } catch { /* leave attendance placeholders */ }

  // Order history (§5.5 Management → Orders) — GET /riders/:id/shipments.
  // 🆕 2026-06-10 but NOT yet deployed on stage (404s); best-effort overlay.
  try {
    const ships = await apiRequest<RawRiderShipments>(ENDPOINTS.riderShipments(id));
    detail = { ...detail, currentOrders: (ships.items ?? []).map(adaptRiderShipment) };
  } catch { /* endpoint not live yet → leave currentOrders empty */ }

  // Performance stats (B3) — GET /riders/:id/stats. Overlays Success Rate +
  // Performance (Total/On-Time/Late/Failed). Supplementary, so never sinks the
  // profile. (todaysDeliveries stays placeholder — not in the stats contract.)
  try {
    const stats = await apiRequest<RawRiderStats>(ENDPOINTS.riderStats(id));
    detail = { ...detail, ...adaptRiderStats(stats) };
  } catch { /* leave perf placeholders */ }

  // Home Store comes through as the store CODE (the rider endpoints carry no
  // store NAME). Keep the code in homeStoreId (used by the "Change Home store"
  // exclude-current filter) and resolve homeStore to the display name from the
  // store list, same as the roster Warehouse column. Best-effort: keep the code
  // on any failure.
  if (detail.homeStore && detail.homeStore !== "—") {
    detail = { ...detail, homeStoreId: detail.homeStore };
    try {
      const stores = await fetchStoreList();
      const match = stores.find((s) => s.store_id === detail.homeStoreId);
      if (match?.name) detail = { ...detail, homeStore: match.name };
    } catch { /* keep the store code */ }
  }

  return detail;
}

/**
 * Mark Attendance (B11) — POST /riders/:id/mark-present { store_id, reason? }.
 * One direct call (replaces the old 2-step QR-issue → override dance). Requires
 * lm_store_manager | lm_ops_admin (a dispatcher gets 403 → INSUFFICIENT_SCOPE).
 *
 * ✅ A1 (resolved) — mark-present now accepts punch_in_time (ISO) + punch_out_time
 * (ISO, optional) and records a MANUAL attendance session (is_manual_mark:true)
 * visible in the attendance list, in addition to the presence mark.
 *
 * draft.riderId must be the backend UUID — callers pass rider.uuid.
 * draft.punchInTime / punchOutTime are ISO strings (the drawer converts them).
 */
export async function submitAttendance(draft: AttendanceDraft): Promise<{ ok: true }> {
  // mark-present requires store_id. Prefer the RIDER's store (passed by the
  // profile) — the session store is empty for cross-store ops-admin. Fall back to
  // the session store for store-scoped roles that don't pass one.
  const storeId = draft.storeId || (await sessionStoreId()) || undefined;
  await apiRequest<unknown>(ENDPOINTS.riderMarkPresent(draft.riderId), {
    method: "POST",
    body: JSON.stringify({
      store_id: storeId,
      reason: draft.reason || "Marked present by dispatcher.",
      // ✅ A1 — send the punch times (omit when not provided).
      punch_in_time:  draft.punchInTime || undefined,
      punch_out_time: draft.punchOutTime || undefined,
    }),
  });
  return { ok: true };
}

/** ✅ A2 — Correct an existing attendance session: PUT /riders/:id/attendance/:sessionId.
 *  Re-callable (idempotent). Requires lm_store_manager+. punchIn ISO required;
 *  punchOut ISO optional (must be after punchIn); reason required. */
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

// ─── Rider lifecycle actions (§5.4) ──────────────────────────────────────────
// All target …/admin-dispatch/riders/:id/* and are ops/manager-gated (a
// dispatcher gets 403 → ApiError INSUFFICIENT_SCOPE). `id` is the rider UUID.
// Response bodies are ignored: apiRequest throws on any non-success envelope, so
// reaching the return means the action persisted (same pattern as assign).

/** Suspend a rider — POST /riders/:id/suspend { reason } (reason required). */
export async function suspendRider(id: string, reason: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderSuspend(id), {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return { ok: true };
}

/** Reinstate a suspended rider — POST /riders/:id/reinstate { reason? }. */
export async function reinstateRider(id: string, reason?: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderReinstate(id), {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return { ok: true };
}

/** Suspension history — GET /riders/:id/suspension-history (§5.4).
 *  ✅ VERIFIED shape 2026-06-12: { items[{ id, action, reason, actor_user_id, created_at }], page, pageSize, total }.
 *  Accessible to lm_store_manager | lm_ops_admin (dispatcher → INSUFFICIENT_SCOPE). */
export async function fetchSuspensionHistory(
  riderId: string,
  params: { page?: number; pageSize?: number } = {},
): Promise<SuspensionEvent[]> {
  const raw = await apiRequest<RawSuspensionHistoryPage>(
    `${ENDPOINTS.riderSuspensionHistory(riderId)}${buildQuery({ page: params.page, pageSize: params.pageSize })}`,
  );
  return (raw.items ?? []).map(adaptSuspensionEvent);
}

/** Reassign a rider's store — POST /riders/:id/assign-to-store (B5/C3).
 *  Body: { store_id, valid_until? }. Per the contract, OMITTING valid_until makes
 *  the assignment auto-revert to the home store at the end of the current IST day
 *  — i.e. "Change Home store FOR TODAY". Pass valid_until for a custom expiry. */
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

/** Reset a rider to their home store — POST /riders/:id/return-home (no body). */
export async function returnRiderHome(id: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderReturnHome(id), { method: "POST" });
  return { ok: true };
}

/** Reset a rider's shift/state — POST /riders/:id/force-reset { reason? }.
 *  The doc (§5.4) shows no body; endpoints.ts notes { reason }. Treated as
 *  optional: sent only when a reason is provided — confirm with backend. */
export async function forceResetRider(id: string, reason?: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderForceReset(id), {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
  return { ok: true };
}

// NOTE: GET /riders/:id/suspension-history is intentionally NOT wired yet — the
// doc (§5.4) only describes it as an "append-only event log" without a row field
// spec. Wire once backend confirms the shape (then add a SuspensionEvent type +
// adapter here).

// ─── KYC review (§5.4) ───────────────────────────────────────────────────────
// admin-lm rider KYC actions; manager/ops-gated. `id` is the rider UUID,
// `docType` the per-document key (e.g. "PAN", "AADHAAR", "DL"). Response bodies
// (full rider row / doc status) are ignored — success means it persisted.

/** Approve a rider's overall KYC — POST /admin-lm/riders/:id/approve-kyc. */
export async function approveRiderKyc(id: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderApproveKyc(id), { method: "POST" });
  return { ok: true };
}

/** Verify one KYC document — POST /admin-lm/riders/:id/kyc/:docType/verify. */
export async function verifyRiderKycDoc(id: string, docType: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderKycVerify(id, docType), { method: "POST" });
  return { ok: true };
}

/** Reject one KYC document — POST /admin-lm/riders/:id/kyc/:docType/reject { reason }. */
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

// ─── Rider reads: events, store attendance, QR confirm (§5.3 / §5.5) ──────────

/** Rider event stream — GET /riders/:id/events (§5.3). Newest first; optional
 *  type/date/page filters map to the documented query params. */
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

/** Per-store attendance rollup — GET /stores/:storeId/attendance?date (§5.3).
 *  Manager/ops-gated (dispatcher → 403). `date` is YYYY-MM-DD (default: today). */
export async function fetchStoreAttendance(
  storeId: string,
  date?: string,
): Promise<StoreAttendanceRow[]> {
  const raw = await apiRequest<RawStoreAttendancePage>(
    `${ENDPOINTS.storeAttendance(storeId)}${buildQuery({ date })}`,
  );
  return (raw.rows ?? []).map(adaptStoreAttendanceRow);
}

/** Confirm a QR check-in session — POST /qr-sessions/:qrToken/confirm (§5.5).
 *  The rider-app side of the manual-attendance flow (issue → confirm); the
 *  dispatcher-override path uses qrSessionOverride instead. */
export async function confirmQrSession(qrToken: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.qrSessionConfirm(qrToken), { method: "POST" });
  return { ok: true };
}

// ─── Settings (§4.6) ──────────────────────────────────────────────────────────

/**
 * Settings read. There is no single /settings endpoint — it composes from
 * GET /stores/:id/presence (dispatchEnabled + breachThresholdPct, dispatcher-
 * readable) + GET /config (the 6 knobs, manager+).
 *
 * The read is GRACEFUL so the Settings FORM always renders: it seeds the
 * documented baseline (DEFAULT_DISPATCH_SETTINGS — not live data) and overlays
 * whatever live values are readable. A role/permission failure (a dispatcher
 * 403s on /config) does NOT block the page — the real error surfaces only when
 * the user hits Save (saveDispatchSettings throws → the view shows an error toast).
 */
export async function fetchDispatchSettings(storeIdOverride?: string): Promise<DispatchSettings> {
  let settings: DispatchSettings = { ...DEFAULT_DISPATCH_SETTINGS };
  // Prefer the store selected in the navbar store switcher (Settings ?storeId=);
  // else STOPGAP (backend-gaps #2/#8): resolve to session / first store so the
  // form reads the SAME store Save writes to.
  const storeId = storeIdOverride || (await resolveStoreId().catch(() => null));

  // dispatchEnabled + breachThresholdPct come from presence.capacity, which is
  // dispatcher-readable (§5.3). Best-effort overlay; failure keeps the baseline.
  if (storeId) {
    try {
      const p = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
      if (typeof p.capacity?.auto_allocation_enabled === "boolean")
        settings = { ...settings, dispatchEnabled: p.capacity.auto_allocation_enabled };
      if (typeof p.capacity?.breach_threshold_pct === "number")
        settings = { ...settings, breachThresholdPct: p.capacity.breach_threshold_pct };
    } catch { /* keep baseline */ }
  }

  // The 6 config knobs require manager/ops — a dispatcher 403s here. Overlay only
  // when readable; otherwise the baseline values render and Save reveals the 403.
  try {
    const versions = await apiRequest<RawConfigVersion[]>(
      `${ENDPOINTS.config}${buildQuery({ store_id: storeId ?? undefined })}`,
    );
    settings = applyConfigVersions(settings, versions);
  } catch { /* keep baseline */ }

  return settings;
}

/**
 * Settings save (C4) — fans out across the documented endpoints:
 *   • PATCH /capacity-table/:store  { breach_threshold_pct } ← breachThresholdPct
 *     (keeps the dispatch-engine breach threshold in sync; the read side reads it
 *      from presence.capacity)
 *   • PATCH /config/:key { store_id, config_value } for the 3 GROUPED keys
 *     (FE API Contract §9 — strict object schemas; old flat keys → 422).
 *
 * NOTE: the board auto-assignment ON/OFF state (PATCH /auto-allocation) is NOT
 * written here — it is owned exclusively by the Deliveries "Auto assigning
 * orders" toggle (setAutoAssignEnabled). The `enabled` field inside the
 * dispatch.settings config below is only carried because the grouped schema is
 * strict (all 4 keys required); it is NOT a separate auto-assign control point.
 *
 * All require lm_store_manager | lm_ops_admin — a dispatcher gets 403, surfaced
 * as an error toast by the Settings view.
 */
export async function saveDispatchSettings(settings: DispatchSettings, storeIdOverride?: string): Promise<{ ok: true }> {
  const storeId = storeIdOverride || (await resolveStoreId());

  const patchConfig = (key: string, value: unknown) =>
    apiRequest<unknown>(ENDPOINTS.configKey(key), {
      method: "PATCH",
      body: JSON.stringify({ store_id: storeId, config_value: value }),
    });

  // The writes that actually persist: capacity-table (breach — S7, round-trips),
  // otp.value_based + geofence (accept 200). Their failures (e.g. role 403) MUST
  // surface, so they stay in the required batch.
  //
  // ⚠️ Only push breach_threshold_pct to the capacity-table when Dispatch is
  // ENABLED. The capacity-table has no enable flag (unlike the config keys), so
  // writing it while the section is off — where validation is skipped and the
  // value may be 0 — would silently set the live dispatch engine's breach
  // threshold to 0. When disabled, dispatch.settings already records enabled:false.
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
    // ⚠️ dispatch.settings currently 500s on stage (verified 2026-06-22) and is a
    // redundant display-only copy per the backend (breach persists via
    // capacity-table; second-breach + timeout have no working sink yet). Sent
    // BEST-EFFORT so a server bug here doesn't fail the whole Save — it will start
    // persisting automatically once the backend fixes the endpoint.
    patchConfig(SETTINGS_CONFIG_KEYS.dispatch, {
      enabled:                     settings.dispatchEnabled,
      breach_threshold_pct:        settings.breachThresholdPct,
      second_breach_threshold_pct: settings.secondBreachThresholdPct,
      auto_assignment_timeout:     settings.autoAssignTimeoutPct, // seconds
    }).catch(() => { /* known-broken on stage; non-blocking */ }),
  ]);
  return { ok: true };
}

// ─── Settings: capacity table, config history, reason codes (§5.9) ───────────
// All manager/ops-gated (dispatcher → 403). Capacity reads/writes are ops-only.

/** Capacity table — GET /admin-dispatch/capacity-table (§5.9). One row per store. */
export async function fetchCapacityTable(): Promise<StoreCapacity[]> {
  const raw = await apiRequest<RawStoreCapacity[]>(ENDPOINTS.capacityTable);
  return (raw ?? []).map(adaptStoreCapacity);
}

/** Rebuild a store's capacity row — POST /capacity-table/:storeId/rebuild (§5.9).
 *  Requires the literal confirmation token "REBUILD" (ops-only). */
export async function rebuildCapacityTable(storeId: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.capacityTableRebuild(storeId), {
    method: "POST",
    body: JSON.stringify({ confirm: "REBUILD" }),
  });
  return { ok: true };
}

/** Config change history for one key — GET /config/:configKey/history (§5.9).
 *  Newest first; `storeId` scopes to a store override (omit for global). */
export async function fetchConfigKeyHistory(
  configKey: string,
  storeId?: string,
): Promise<ConfigVersion[]> {
  const raw = await apiRequest<RawConfigVersion[]>(
    `${ENDPOINTS.configKeyHistory(configKey)}${buildQuery({ store_id: storeId })}`,
  );
  return (raw ?? []).map(adaptConfigVersion);
}

/** Reason codes — GET /admin-lm/reason-codes?category (§5.9). */
export async function fetchReasonCodes(category?: string): Promise<ReasonCode[]> {
  const raw = await apiRequest<RawReasonCode[]>(
    `${ENDPOINTS.reasonCodes}${buildQuery({ category })}`,
  );
  return (raw ?? []).map(adaptReasonCode);
}

/** Create a reason code — POST /admin-lm/reason-codes (ops-only). `category` is
 *  one of "assignment_override" | "rto" | "failure". */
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

// ─── Promise / audit / reports (§5.6 / §5.8) ─────────────────────────────────
// Backend-built but not surfaced in any §4 screen yet — wired for future use.
// Reports + dispatch-audit are manager/ops-gated (dispatcher → 403).

/** Promise (ETA) change log — GET /admin-dispatch/promise-events (§5.6).
 *  All filters optional; maps to the documented query params. */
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

/** Per-order promise history — GET /orders/:id/promise-history (§5.6).
 *  Returns a bare array (≤50, newest first). */
export async function fetchOrderPromiseHistory(orderId: string): Promise<PromiseEvent[]> {
  const raw = await apiRequest<RawPromiseEvent[]>(ENDPOINTS.orderPromiseHistory(orderId));
  return (raw ?? []).map(adaptPromiseEvent);
}

/** Dispatch audit log — GET /admin-lm/stores/:storeId/dispatch-audit (§5.6).
 *  Tolerates either a bare array or an { items } wrapper. */
export async function fetchDispatchAudit(storeId: string): Promise<DispatchAuditRow[]> {
  const raw = await apiRequest<RawDispatchAuditRow[] | { items?: RawDispatchAuditRow[] }>(
    ENDPOINTS.dispatchAudit(storeId),
  );
  const items = Array.isArray(raw) ? raw : raw.items ?? [];
  return items.map(adaptDispatchAuditRow);
}

/** Override-frequency report — GET /admin-dispatch/reports/override-frequency (§5.8). */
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

/** Failed-delivery report — GET /admin-dispatch/reports/failed-delivery (§5.8). */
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

// Sign in lives in src/lib/auth/auth.ts (login() → POST /auth/lm/login + token
// storage). The old mock services.signIn() has been removed; the sign-in view
// already calls auth.ts directly.
