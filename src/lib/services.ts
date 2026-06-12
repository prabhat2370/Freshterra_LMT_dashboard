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

import { apiRequest, buildQuery, ApiError } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  adaptShipment,
  adaptShipmentsPage,
  adaptRidersPage,
  adaptAvailableRider,
  adaptShipmentLogs,
  adaptRiderShipment,
  adaptPresencePage,
  adaptPresenceCounts,
  adaptSupportContext,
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
  ORDER_TAB_API,
  SETTINGS_CONFIG_KEYS,
  type RawShipment,
  type RawShipmentsPage,
  type RawRidersPage,
  type RawAvailableRider,
  type RawShipmentLogs,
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
} from "@/lib/api/adapters";
import { loadSession, storeIdsFromToken, ACCESS_KEY } from "@/lib/auth/session";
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
} from "@/types/dashboard";

// ─── Deliveries board (§4.2) ─────────────────────────────────────────────────

/**
 * Deliveries KPI tiles. No summary endpoint (§6 #1), so DERIVED from:
 *   • ordersToday / completionPct → /shipments tab=all & tab=done totals.
 *   • ordersAtRisk → /breaches/tier1 (count of items; no pagination wrapper).
 *   • breaches    → /breaches/tier2 (role-gated to manager+; a dispatcher gets
 *     403 → falls back to 0).
 *   • active / idle / inactive riders → store presence section counts
 *     (active = out-for-delivery + returning, idle = in-store available,
 *     inactive = offline/location-unknown). Interpretation — confirm w/ design.
 *
 * Order-side values can't be deeply verified yet (stage store has 0 shipments).
 */
export async function fetchMetrics(): Promise<DashboardMetrics> {
  const storeId = await sessionStoreId();
  const shipTotal = async (tab: string) =>
    (await apiRequest<RawShipmentsPage>(
      `${ENDPOINTS.shipments}${buildQuery({ tab, page: 1, page_size: 1 })}`,
    )).total ?? 0;
  const breachCount = async (path: string) =>
    (await apiRequest<{ items?: unknown[] }>(path)).items?.length ?? 0;

  const [allOrders, doneOrders, tier1, tier2, presence] = await Promise.all([
    shipTotal("all").catch(() => 0),
    shipTotal("done").catch(() => 0),
    breachCount(ENDPOINTS.breachesTier1).catch(() => 0),
    breachCount(ENDPOINTS.breachesTier2).catch(() => 0), // 403 for dispatcher → 0
    storeId
      ? apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId)).catch(() => null)
      : Promise.resolve(null),
  ]);

  const c = presence?.counts ?? {};
  return {
    ordersToday:    allOrders,
    completionPct:  allOrders > 0 ? Math.round((doneOrders / allOrders) * 100) : 0,
    ordersAtRisk:   tier1,
    breaches:       tier2,
    activeRiders:   (c.out_for_delivery ?? 0) + (c.returning ?? 0),
    idleRiders:     c.in_store ?? 0,
    inactiveRiders: (c.other ?? 0) + (c.location_issue ?? 0),
  };
}

/** Orders panel — GET /admin-dispatch/shipments. */
export async function fetchOrders(filters: OrderFilters): Promise<OrdersResponse> {
  const raw = await apiRequest<RawShipmentsPage>(
    `${ENDPOINTS.shipments}${buildQuery({
      // API requires kebab-case tab ("To Assign" → "to-assign"). REQUIRED param.
      tab:              ORDER_TAB_API[filters.tab] ?? "all",
      page:             filters.page,
      page_size:        filters.pageSize,
      q:                filters.orderId,
      delivery_address: filters.address,
      rider_id:         filters.rider,
      state:            filters.status,
    })}`,
  );
  return adaptShipmentsPage(raw);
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

/** The session store, or throw — for endpoints that are meaningless without a
 *  store scope (presence/attendance). Surfaces as a NO_STORE_CONTEXT error. */
async function requireStoreId(): Promise<string> {
  const storeId = await sessionStoreId();
  if (!storeId) {
    throw new ApiError("NO_STORE_CONTEXT", 0, "No store in your session.");
  }
  return storeId;
}

/** Riders panel — GET /stores/:storeId/presence. ✅ VERIFIED shape: sections +
 *  counts. "Busy" tab = the `out_for_delivery` section.
 *
 *  No store in session (e.g. an all-stores ops_admin with only the "*" wildcard)
 *  → honest EMPTY state, not an error: presence is inherently per-store. */
export async function fetchShiftRiders(status: RiderShiftTab): Promise<RidersResponse> {
  const storeId = await sessionStoreId();
  if (!storeId) {
    return { riders: [], totalCount: 0, tabCounts: { inStore: 0, busy: 0, returning: 0 } };
  }
  const raw = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
  return adaptPresencePage(raw, status);
}

/** Sidebar online-rider counts — derived from the same presence payload. Rendered
 *  in the dashboard LAYOUT, so it must never throw (that would crash every route);
 *  no store context → zero counts (empty state). */
export async function fetchRiderShiftCounts(): Promise<RiderTabCounts> {
  const storeId = await sessionStoreId();
  if (!storeId) return { inStore: 0, busy: 0, returning: 0 };
  const raw = await apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId));
  return adaptPresenceCounts(raw);
}

// ─── Order details + logs (§4.3 / §5.6) ──────────────────────────────────────

/** Order detail. TODO(api §6 #4): the unified order-detail endpoint (customer +
 *  items + totals + slot + SLA) is NOT built on stage, and there is no live
 *  single-order source. Returns null until it ships → the order-detail route
 *  renders notFound(). (Compose from dispatch-queue + logs once a consumer needs
 *  partial data.) */
export async function fetchOrderById(id: string): Promise<Order | null> {
  void id;
  return null;
}

/** Order Timeline / Detail Log — GET /shipments/:id/logs.
 *  📄 Response shape per doc §5.6: { …header, timeline: [kind-tagged items] }.
 *  ⚠️ The path id is the Saleor fulfillmentId/shipment id, NOT the display order
 *  code — verify the id source when wiring the page. */
export async function fetchOrderLogs(orderId: string): Promise<LogEntry[]> {
  const raw = await apiRequest<RawShipmentLogs>(ENDPOINTS.shipmentLogs(orderId));
  return adaptShipmentLogs(raw);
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
 *  (e.g. "EN_ROUTE"). `reason` is optional (≤280 chars). */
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

/** Assign dropdown — GET /riders/available. */
export async function fetchEligibleRiders(): Promise<EligibleRider[]> {
  const raw = await apiRequest<RawAvailableRider[]>(ENDPOINTS.ridersAvailable);
  return raw.map(adaptAvailableRider);
}

/**
 * Roster KPI tiles. No summary endpoint exists (§6 #1), so these are DERIVED:
 *   • total / onboarded / pending → /riders count queries (verified enums:
 *     kyc_status APPROVED = onboarded, PENDING = pending).
 *   • presentToday / active → the store presence board's section counts. These
 *     are point-in-time (there's no historical "present today" filter), so
 *     "present" = everyone on the board except OFFLINE, "active" = on-shift
 *     sections. Approximations — labelled for backend confirmation.
 */
export async function fetchRiderRosterMetrics(): Promise<RiderRosterMetrics> {
  const storeId = await sessionStoreId();
  const count = async (q: Record<string, unknown>) =>
    (await apiRequest<RawRidersPage>(`${ENDPOINTS.riders}${buildQuery(q)}`)).total ?? 0;

  const [total, onboarded, pending, presence] = await Promise.all([
    count({ page: 1, pageSize: 1 }),
    count({ kyc_status: "APPROVED", page: 1, pageSize: 1 }),
    count({ kyc_status: "PENDING", page: 1, pageSize: 1 }),
    storeId
      ? apiRequest<RawPresencePage>(ENDPOINTS.storePresence(storeId)).catch(() => null)
      : Promise.resolve(null),
  ]);

  const c = presence?.counts ?? {};
  const onShift = (c.in_store ?? 0) + (c.out_for_delivery ?? 0) + (c.returning ?? 0);
  return {
    totalRiders:  total,
    onboarded,
    pending,
    presentToday: onShift + (c.location_issue ?? 0), // present on the board now
    active:       onShift,                            // actively on shift now
  };
}

/** Roster directory — GET /admin-dispatch/riders. */
export async function fetchRiderRoster(filters: RiderRosterFilters): Promise<RosterResponse> {
  const raw = await apiRequest<RawRidersPage>(
    `${ENDPOINTS.riders}${buildQuery({
      store_id:   filters.warehouse,
      kyc_status: filters.onboarding,
      status:     filters.status,
      q:          filters.rider,
      present_on: filters.lastDate, // 🆕 not on stage yet
      page:       filters.page,
      pageSize:   filters.pageSize,
    })}`,
  );
  return adaptRidersPage(raw);
}

/** Rider profile — GET /riders/:id/support-context. ✅ identity fields verified.
 *  support-context is slim (no rating/perf/vehicle/bank/orders); those return as
 *  honest "no data" placeholders until the §6 stats/KYC endpoints ship and we
 *  overlay them. attendanceHistory + todayAttendance come from a follow-up call.
 *
 *  Server-rendered (riders/[id]/page.tsx) — works via cookie-based tokens, which
 *  the API client reads server-side through next/headers. */
export async function fetchRiderDetail(id: string): Promise<RiderDetail | null> {
  const ctx = await apiRequest<RawSupportContext>(ENDPOINTS.riderSupportContext(id));
  let detail = adaptSupportContext(ctx);

  // Attendance (separate call) — overlay history + today's card. Supplementary,
  // so a failure must not sink the profile.
  try {
    const att = await apiRequest<RawAttendance>(ENDPOINTS.riderAttendance(id));
    detail = { ...detail, ...adaptAttendance(att, detail.status) };
  } catch { /* leave attendance placeholders */ }

  // Order history (§5.5 Management → Orders) — GET /riders/:id/shipments.
  // 🆕 2026-06-10 but NOT yet deployed on stage (404s); best-effort overlay.
  try {
    const ships = await apiRequest<RawRiderShipments>(ENDPOINTS.riderShipments(id));
    detail = { ...detail, currentOrders: (ships.items ?? []).map(adaptRiderShipment) };
  } catch { /* endpoint not live yet → leave currentOrders empty */ }

  return detail;
}

/**
 * Mark Attendance via the QR dispatcher-override flow (the only attendance-write
 * path; requires lm_store_manager | lm_ops_admin — a dispatcher gets 403).
 *
 *   1. POST /qr-sessions/riders/:riderId { store_id }   → issue a session
 *   2. POST /qr-sessions/:qrSessionId/override { reason } → mark present now
 *
 * ⚠️ This API has NO punch-in/out fields — it marks the rider present at call
 * time. draft.punchInTime / draft.punchOutTime are therefore DROPPED (product
 * gap flagged to backend; the drawer's time inputs have no API home).
 *
 * ⚠️ UNVERIFIED: issuing a session is role-gated to manager+, so the issue
 * response shape (the qrSessionId field name) couldn't be observed with the
 * dispatcher test account — the field is read defensively below. Confirm with a
 * manager account.
 *
 * draft.riderId must be the backend UUID (not the display code) — callers pass
 * rider.uuid (see port-view / roster row id).
 */
export async function submitAttendance(draft: AttendanceDraft): Promise<{ ok: true }> {
  const storeId = (await sessionStoreId()) ?? undefined;

  // Step 1 — issue the QR check-in session.
  const session = await apiRequest<Record<string, unknown>>(
    ENDPOINTS.qrSessionIssue(draft.riderId),
    { method: "POST", body: JSON.stringify({ store_id: storeId }) },
  );
  const qrSessionId = (session.qr_session_id ??
    session.qrSessionId ??
    session.id ??
    session.session_id) as string | undefined;
  if (!qrSessionId) {
    throw new ApiError("ATTENDANCE_NO_SESSION", 0, "Couldn't start an attendance session.");
  }

  // Step 2 — dispatcher override marks the rider present (reason is required).
  await apiRequest<unknown>(ENDPOINTS.qrSessionOverride(qrSessionId), {
    method: "POST",
    body: JSON.stringify({ reason: draft.reason || "Marked present by dispatcher." }),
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

/** Reassign a rider's store — POST /riders/:id/assign-to-store { store_id }.
 *  ⚠️ This is a PERMANENT home-store change; the "for today" temp variant is a
 *  §6 #11 gap (not built). */
export async function assignRiderToStore(id: string, storeId: string): Promise<{ ok: true }> {
  await apiRequest<unknown>(ENDPOINTS.riderAssignToStore(id), {
    method: "POST",
    body: JSON.stringify({ store_id: storeId }),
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
export async function fetchDispatchSettings(): Promise<DispatchSettings> {
  let settings: DispatchSettings = { ...DEFAULT_DISPATCH_SETTINGS };
  const storeId = await sessionStoreId();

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
 * Settings save — fans out across the documented endpoints:
 *   • PATCH /auto-allocation/:store { enabled }            ← dispatchEnabled
 *   • PATCH /capacity-table/:store  { breach_threshold_pct } ← breachThresholdPct
 *   • PATCH /config/:key { store_id, config_value }         ← the 5 config knobs
 *     (keys per doc §6 #12). ⚠️ autoAssignTimeoutPct ↔ *_sec is a unit mismatch
 *     (UI "%", API seconds) — confirm before relying on it.
 *
 * All endpoints require lm_store_manager | lm_ops_admin (capacity PATCH is ops
 * only) — a dispatcher gets 403, surfaced as an error toast by the Settings view.
 */
export async function saveDispatchSettings(settings: DispatchSettings): Promise<{ ok: true }> {
  const storeId = await requireStoreId();

  const patchConfig = (key: string, value: unknown) =>
    apiRequest<unknown>(ENDPOINTS.configKey(key), {
      method: "PATCH",
      body: JSON.stringify({ store_id: storeId, config_value: value }),
    });

  await Promise.all([
    apiRequest<unknown>(ENDPOINTS.autoAllocation(storeId), {
      method: "PATCH",
      body: JSON.stringify({ enabled: settings.dispatchEnabled }),
    }),
    apiRequest<unknown>(ENDPOINTS.capacityTableStore(storeId), {
      method: "PATCH",
      body: JSON.stringify({ breach_threshold_pct: settings.breachThresholdPct }),
    }),
    patchConfig(SETTINGS_CONFIG_KEYS.secondBreachThresholdPct, settings.secondBreachThresholdPct),
    patchConfig(SETTINGS_CONFIG_KEYS.autoAssignTimeoutPct, settings.autoAssignTimeoutPct),
    patchConfig(SETTINGS_CONFIG_KEYS.valueBasedOtpAmount, settings.valueBasedOtpAmount),
    patchConfig(SETTINGS_CONFIG_KEYS.otpEnabled, settings.otpEnabled),
    patchConfig(SETTINGS_CONFIG_KEYS.geofenceRadiusMeters, settings.geofenceRadiusMeters),
    patchConfig(SETTINGS_CONFIG_KEYS.geofenceEnabled, settings.geofenceEnabled),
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
