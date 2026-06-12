// ─────────────────────────────────────────────────────────────────────────────
// API Adapters — snake_case BFF responses → camelCase TypeScript types.
//
// Every function here maps ONE raw API object to ONE frontend type.
// Fields marked "TODO: verify" need to be confirmed against a real API
// response — once you have credentials, hit the endpoint, compare the field
// names, and do a targeted rename. Everything else follows standard REST
// conventions and should be correct.
//
// Usage: import the adapter and call it inside services.ts after apiRequest().
// ─────────────────────────────────────────────────────────────────────────────

import type {
  Order,
  OrdersResponse,
  TabCounts,
  RiderRow,
  RosterResponse,
  EligibleRider,
  LogEntry,
  ShiftRider,
  RiderShiftTab,
  RidersResponse,
  RiderTabCounts,
  RiderDetail,
  RiderAttendanceRecord,
  RiderCurrentOrder,
  DispatchSettings,
  OrderStatus,
  KycStatus,
  RiderPresenceStatus,
  LogStatus,
  MaskedCall,
  SyncFailure,
  OrderTransitionInfo,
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

// ─── Raw API shapes (what the BFF actually returns) ────────────────────────
// These are our best-guess snake_case shapes. Rename once verified.

// 📄 DOCUMENTED shape (Confluence §5.1, GET /admin-dispatch/shipments items[]).
// This is a LEAN list row — it does NOT carry order items, slot, merchant, ETA,
// dispatch class, monitoring/SLA status, or the rider's name/phone (only rider_id).
// Those belong to the unified Order-Detail endpoint (§6 #4, not built). The
// Deliveries columns that need them (SLA End, Class, Timelines, rider name) have
// no source here and render empty/default in live mode — a real API gap.
export interface RawShipment {
  shipment_id: string;
  saleor_order_id: string;             // display id (e.g. "O-12456")
  store_id: string;
  state: string;                       // CREATED|ASSIGNED|PICKED|EN_ROUTE|DELIVERED|FAILED|RTO
  rider_id: string | null;             // id only — no name/phone in the list row
  customer_name: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: "COD" | "PREPAID";
  cod_amount_inr: number;
  shipments_in_batch?: number;
  assigned_at: string | null;
  picked_at: string | null;
  en_route_at: string | null;
  delivered_at: string | null;
  failed_at: string | null;
  rto_at: string | null;
  created_at: string;
}

// ✅ DOCUMENTED wrapper: { tab, page, page_size, total, items }.
// No tab_counts in the response — counts come from separate per-tab calls.
export interface RawShipmentsPage {
  items?: RawShipment[];
  total?: number;
  page?: number;
  page_size?: number;
  tab?: string;
}

// ✅ VERIFIED against GET /admin-dispatch/riders (stage, 2026-06-11).
export interface RawRider {
  id: string;                        // uuid — used for detail routing
  rider_code: string;                // "RDR-AE9AB99EED" — human display code
  full_name: string;                 // ✅ verified (NOT "name")
  phone: string;                     // ✅ verified
  store_id: string;                  // ✅ verified — store CODE, not a name
  status: string;                    // ✅ verified — UPPERCASE ("OFFLINE", …)
  kyc_status: string;                // ✅ verified — UPPERCASE ("PENDING", …)
  active_shipments_count: number;    // ✅ verified
  last_location_at: string | null;   // ✅ verified — ISO timestamp or null
  suspended: boolean;                // ✅ verified
  // NOTE: this endpoint returns NO punch_in / punch_out / warehouse-name /
  // last-present-on fields. The roster table's Punch In/Out columns and
  // warehouse NAME cannot be populated from here (see adaptRiderRow).
}

// ✅ VERIFIED: { items, page, pageSize, total }.
export interface RawRidersPage {
  items?: RawRider[];
  total?: number;
  page?: number;
  pageSize?: number;
}

// 📄 DOCUMENTED shape (Confluence §5.1, GET /riders/available items[]).
// Ranked idle-first; only APPROVED, non-suspended riders. No "idle minutes"
// field — we derive an idle hint from in_store_since / last_seen_at.
export interface RawAvailableRider {
  rider_id: string;
  rider_code: string;
  full_name: string;
  phone: string;
  store_id: string;
  status: string;                    // e.g. "AVAILABLE_IN_STORE"
  active_shipments: number;
  in_store_since: string | null;
  last_known_lat: number | null;
  last_known_lng: number | null;
  last_seen_at: string | null;
}

// 📄 DOCUMENTED shape (Confluence §5.6, GET /shipments/:id/logs).
// The response is a header + a kind-tagged `timeline[]` (NOT a flat log array):
//   kind:"transition"     → from_state/to_state/actor/reason
//   kind:"evidence"       → evidence_kind/s3_key/…
//   kind:"delivery_proof" → delivered_to/receiver_name/otp_verified
export interface RawTimelineItem {
  kind: "transition" | "evidence" | "delivery_proof";
  at: string;                        // ISO
  id?: string;
  from_state?: string;
  to_state?: string;
  actor?: string;
  reason?: string | null;
  evidence_kind?: string;
  delivered_to?: string;
  receiver_name?: string;
  otp_verified?: boolean;
}

export interface RawShipmentLogs {
  shipment_id: string;
  saleor_order_id: string;
  saleor_fulfillment_id?: string;
  store_id: string;
  state: string;
  rider_id: string | null;
  timeline: RawTimelineItem[];
}

// 📄 DOCUMENTED shape (Confluence §5.3, GET /riders/:id/shipments — 2026-06-10).
// Powers the rider profile's Management → Orders tab. NOT yet deployed on stage
// (route 404s), so it's wired best-effort and overlaid only when it succeeds.
export interface RawRiderShipment {
  shipment_id: string;
  saleor_order_id: string;
  erp_delivery_note?: string;
  state: string;
  store_id: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: string;
  cod_amount_inr: number;
  created_at: string;
  assigned_at: string | null;
  delivered_at: string | null;
}

export interface RawRiderShipments {
  rider_id: string;
  items: RawRiderShipment[];
  page: number;
  pageSize: number;
  total: number;
}

// ✅ VERIFIED against GET /riders/:id/support-context (stage, 2026-06-11).
// NOTE: this endpoint is camelCase (unlike /riders, /presence which are snake).
export interface RawSupportContextRider {
  id: string;                        // uuid
  riderCode: string;                 // "RDR-AE9AB99EED"
  saleorCustomerId: string;
  phone: string;
  fullName: string;
  storeId: string;                   // store CODE (no name)
  email: string;
  emailVerifiedAt: string | null;
  kycStatus: string;                 // UPPERCASE ("PENDING", …)
  status: string;                    // UPPERCASE ("OFFLINE", …)
  activeShipmentsCount: number;
  inStoreSince: string | null;
  lastKnownLat: number | null;
  lastKnownLng: number | null;
  lastLocationAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  suspendedAt: string | null;
  suspendReason: string | null;
  suspendedBy: string | null;
}

export interface RawSupportContext {
  rider: RawSupportContextRider;
  events: unknown[];                 // recent rider events (empty on stage)
}

// ✅ VERIFIED against GET /riders/:id/attendance (stage, 2026-06-11).
export interface RawAttendanceSession {
  id: string;
  login_at: string;                  // ISO UTC
  logout_at: string | null;          // ISO UTC, null if still on shift
  duration_minutes: number;
  device_fingerprint: string | null;
  ip: string | null;
}

// 📄 DOCUMENTED (§5.3): breaks have reason + started_at/ended_at + duration.
export interface RawAttendanceBreak {
  id?: string;
  reason?: string;                   // e.g. "LUNCH"
  started_at?: string;
  ended_at?: string | null;
  duration_minutes?: number;
}

export interface RawAttendance {
  rider_id: string;
  store_id: string;
  sessions: RawAttendanceSession[];
  breaks: RawAttendanceBreak[];
  page: number;
  page_size: number;
  total: number;
}

// ✅ VERIFIED against GET /stores/:id/presence sections[] (stage, 2026-06-11).
export interface RawPresenceRider {
  rider_id: string;                  // ✅ verified
  rider_code: string;                // ✅ verified
  full_name: string;                 // ✅ verified
  phone: string;                     // ✅ verified
  status: string;                    // ✅ verified — UPPERCASE ("OFFLINE", …)
  active_shipments: number;          // ✅ verified (NOT "load"/"active_deliveries")
  in_store_since: string | null;     // ✅ verified
  last_location_at: string | null;   // ✅ verified
  last_known_lat: number | null;     // ✅ verified
  last_known_lng: number | null;     // ✅ verified
  // NOTE: no return-ETA field in presence — the Busy-tab ETA column has no source.
}

// ✅ VERIFIED: { store_id, capacity, counts, sections } with 5 fixed sections.
export interface RawPresencePage {
  store_id: string;
  // 📄 DOCUMENTED (§5.3): capacity is an object (or null), and is the
  // dispatcher-readable source for Settings (auto-allocation + breach threshold).
  capacity: {
    max_concurrent_deliveries?: number;
    current_active_count?: number;
    breach_threshold_pct?: number;
    breach_triggered_at?: string | null;
    auto_allocation_enabled?: boolean;
  } | null;
  counts: {
    in_store?: number;
    out_for_delivery?: number;       // ← maps to our "Busy" tab
    returning?: number;
    location_issue?: number;
    other?: number;
  };
  sections: {
    in_store?: RawPresenceRider[];
    out_for_delivery?: RawPresenceRider[];
    returning?: RawPresenceRider[];
    location_issue?: RawPresenceRider[];
    other?: RawPresenceRider[];
  };
}

// ─── Status value maps ────────────────────────────────────────────────────
// BFF likely returns lowercase/snake values; map them to our display strings.

// 📄 DOCUMENTED shipment state machine (§5.1): CREATED → ASSIGNED → PICKED →
// EN_ROUTE → DELIVERED | FAILED | RTO (mapStatus lowercases before lookup).
const ORDER_STATUS_MAP: Record<string, OrderStatus> = {
  created:    "To be Packed",
  assigned:   "Assigned",
  picked:     "Picked",
  en_route:   "Out for Delivery",
  delivered:  "Delivered",
  failed:     "Delivery Attempted",
  rto:        "RTO",
};

// ✅ VERIFIED enum: PENDING | APPROVED | REJECTED (mapStatus lowercases first).
const KYC_STATUS_MAP: Record<string, KycStatus> = {
  pending:  "Pending",
  approved: "Verified",   // the API's "approved" is the design's "Verified"
  rejected: "Rejected",
  verified: "Verified",   // tolerate the alias, just in case
};

// ✅ VERIFIED enum: OFFLINE | NOT_PRESENT | AVAILABLE_IN_STORE |
// AVAILABLE_OUTSIDE_STORE | ON_SHIPMENT | ON_BREAK | LOCATION_UNKNOWN.
// Bucketed into the design's 3 presence states (confirm Active/Inactive split
// with design): on-shift & working → Active; on shift but paused/located-unknown
// → Inactive; off shift → Not Present.
const PRESENCE_STATUS_MAP: Record<string, RiderPresenceStatus> = {
  available_in_store:     "Active",
  available_outside_store:"Active",
  on_shipment:            "Active",
  on_break:               "Inactive",
  location_unknown:       "Inactive",
  offline:                "Not Present",
  not_present:            "Not Present",
};

// ✅ VERIFIED: GET /shipments requires `tab` as kebab-case. Frontend OrderTab
// labels ("To Assign") → API values. "Packing" exists but the backend returns
// INTERNAL_ERROR (ERPNext webhook not implemented yet).
export const ORDER_TAB_API: Record<string, string> = {
  "Packing":     "packing",
  "To Assign":   "to-assign",
  "In Progress": "in-progress",
  "Done":        "done",
  "All":         "all",
};

// Logs timeline transitions carry a shipment `to_state`; map it onto the limited
// LogStatus badge set. picked/en_route have no distinct badge (UI-model gap), so
// they fall under "Order Assigned" — the closest in-progress label.
const LOG_STATE_MAP: Record<string, LogStatus> = {
  created:   "Order Assigned",
  assigned:  "Order Assigned",
  picked:    "Order Assigned",
  en_route:  "Order Assigned",
  delivered: "Delivered",
  failed:    "Delivery Attempted",
  rto:       "Delivery Attempted",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mapStatus<T extends string>(
  map: Record<string, T>,
  value: string | undefined,
  fallback: T,
): T {
  if (!value) return fallback;
  return map[value.toLowerCase()] ?? map[value] ?? fallback;
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ─── Date/time formatting (attendance) ─────────────────────────────────────
// API timestamps are ISO UTC; this is an India app, so render in IST (the same
// zone the design's slot/ETA strings use) for a consistent display.
const IST = "Asia/Kolkata";

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-IN", {
    hour: "numeric", minute: "2-digit", hour12: true, timeZone: IST,
  });
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric", month: "long", timeZone: IST,
  });
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
    hour12: true, timeZone: IST,
  });
}

function fmtDuration(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** The IST calendar day (YYYY-MM-DD) for an ISO timestamp, for "today" checks. */
function istDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: IST });
}

// ─── Adapters ────────────────────────────────────────────────────────────────

export function adaptShipment(raw: RawShipment): Order {
  const addr = [raw.delivery_address_line1, raw.delivery_address_pincode]
    .filter(Boolean)
    .join(" ");
  return {
    id:              raw.saleor_order_id,
    customerName:    raw.customer_name ?? "",
    orderTime:       fmtDateTime(raw.created_at),
    deliveryAddress: addr,
    fullAddress:     addr,
    orderValue:      raw.cod_amount_inr ?? 0,
    status:          mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
    payment: {
      type:   raw.payment_mode === "PREPAID" ? "Prepaid" : "COD",
      amount: raw.cod_amount_inr ?? 0,
    },
    // The list row only carries rider_id (no name/phone). Showing the id beats a
    // wrong "Unassigned"; the name needs the unified Order-Detail (§6 #4).
    rider: raw.rider_id ? { id: raw.rider_id, name: raw.rider_id, phone: "" } : null,

    // ⛔ Not present in the list row — these need the unified Order-Detail
    // endpoint (§6 #4) / promise engine (§6 #6). Empty/default in live mode.
    customerPhone:    "",
    merchant:         "",
    deliverySlot:     "",
    eta:              "",            // SLA End — no field (§6 #6)
    delayMinutes:     0,
    totalWeight:      "",
    deliveryOtp:      null,
    dispatchClass:    "Ambient",     // no dispatch-class field on shipment
    monitoringStatus: "On Time",     // no SLA/monitoring field
    items:            [],
    timeline:         [],
  };
}

// API value (raw.tab) → which TabCounts slot the response total belongs to.
const TAB_COUNT_SLOT: Record<string, keyof TabCounts> = {
  packing: "packing", "to-assign": "toAssign", "in-progress": "inProgress",
  done: "done", all: "all",
};

export function adaptShipmentsPage(raw: RawShipmentsPage): OrdersResponse {
  const total = raw.total ?? 0;
  // No summary/tab-count endpoint (§6 #1) — the response carries only THIS tab's
  // total. Fill that tab's slot; each other tab populates once visited (its count
  // is always real, never wrong).
  const tabCounts: TabCounts = { packing: 0, toAssign: 0, inProgress: 0, done: 0, all: 0 };
  const slot = raw.tab ? TAB_COUNT_SLOT[raw.tab] : undefined;
  if (slot) tabCounts[slot] = total;
  return {
    orders:     (raw.items ?? []).map(adaptShipment),
    totalCount: total,
    tabCounts,
  };
}

export function adaptRiderRow(raw: RawRider): RiderRow {
  return {
    // ✅ VERIFIED: support-context keys on the uuid (rider_code → 500), and the
    // roster renders the rider's NAME as the link (id is never shown), so id =
    // uuid is correct for detail routing with no display impact.
    id:            raw.id,
    name:          raw.full_name,
    phone:         raw.phone,
    // No warehouse NAME in this endpoint — only the store code is available.
    warehouse:     raw.store_id ?? "",
    // No last-present-on field; last_location_at is the closest signal.
    lastPresentOn: raw.last_location_at ? fmtDateTime(raw.last_location_at) : "—",
    kycStatus:     mapStatus(KYC_STATUS_MAP, raw.kyc_status, "Pending"),
    currentStatus: mapStatus(PRESENCE_STATUS_MAP, raw.status, "Not Present"),
    // This endpoint returns NO punch-in/out — needs the attendance endpoint.
    punchIn:       "—",
    punchOut:      "—",
  };
}

export function adaptRidersPage(raw: RawRidersPage): RosterResponse {
  const items = raw.items ?? [];
  return {
    rows:       items.map(adaptRiderRow),
    totalCount: raw.total ?? 0,
  };
}

export function adaptAvailableRider(raw: RawAvailableRider): EligibleRider {
  // No "idle minutes" field — derive from how long the rider's been in-store
  // (fallback: last_seen_at). Ranked idle-first by the API already.
  const since = raw.in_store_since ?? raw.last_seen_at;
  const mins = since
    ? Math.max(0, Math.round((Date.now() - new Date(since).getTime()) / 60_000))
    : 0;
  return {
    id:               raw.rider_id,
    name:             raw.full_name,
    phone:            raw.phone,
    initials:         initialsFrom(raw.full_name),
    idleSinceMinutes: mins,
    idleSinceDisplay: mins > 0 ? `${mins} min` : "just now",
  };
}

/** Shipment logs (§5.6): kind-tagged timeline[] → flat LogEntry rows. */
export function adaptShipmentLogs(raw: RawShipmentLogs): LogEntry[] {
  const orderId = raw.saleor_order_id;
  // The logs payload has no rider NAME — only rider_id on the header.
  const riderName = raw.rider_id ?? "—";
  return (raw.timeline ?? [])
    .filter((t) => t.kind === "transition" || t.kind === "delivery_proof")
    .map((t, i) => ({
      id:        t.id ?? `${orderId}-${i}`,
      orderId,
      actor:     t.actor ?? (t.kind === "delivery_proof" ? "Rider" : "System"),
      riderName,
      reason:    t.reason ?? undefined,
      timestamp: fmtDateTime(t.at),
      status:
        t.kind === "delivery_proof"
          ? ("Delivered" as LogStatus)
          : mapStatus(LOG_STATE_MAP, t.to_state, "Order Assigned"),
    }));
}

/** Per-rider shipment → the profile's Management → Orders row (§5.5). */
export function adaptRiderShipment(raw: RawRiderShipment): RiderCurrentOrder {
  return {
    orderId:  raw.saleor_order_id,
    location: [raw.delivery_address_line1, raw.delivery_address_pincode]
      .filter(Boolean)
      .join(" "),
    date:     fmtDateTime(raw.delivered_at ?? raw.assigned_at ?? raw.created_at),
    status:   mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
  };
}

export function adaptPresenceRider(raw: RawPresenceRider): ShiftRider {
  return {
    id:       raw.rider_id,
    name:     raw.full_name,
    phone:    raw.phone,
    initials: initialsFrom(raw.full_name),
    load:     raw.active_shipments ?? null,
    // Presence has no return-ETA field; the Busy-tab ETA column has no source.
    eta:      undefined,
  };
}

/** Frontend RiderShiftTab → presence section key. "Busy" = out for delivery. */
const PRESENCE_SECTION: Record<RiderShiftTab, keyof RawPresencePage["sections"]> = {
  "In Store":  "in_store",
  "Busy":      "out_for_delivery",
  "Returning": "returning",
};

export function adaptPresencePage(
  raw: RawPresencePage,
  tab: RiderShiftTab,
): RidersResponse {
  const section = raw.sections?.[PRESENCE_SECTION[tab]] ?? [];
  const counts = raw.counts ?? {};
  return {
    riders:     section.map(adaptPresenceRider),
    totalCount: section.length,
    tabCounts: {
      inStore:   counts.in_store         ?? 0,
      busy:      counts.out_for_delivery ?? 0,
      returning: counts.returning        ?? 0,
    } satisfies RiderTabCounts,
  };
}

/** Sidebar shift counts from the same presence payload. */
export function adaptPresenceCounts(raw: RawPresencePage): RiderTabCounts {
  const counts = raw.counts ?? {};
  return {
    inStore:   counts.in_store         ?? 0,
    busy:      counts.out_for_delivery ?? 0,
    returning: counts.returning        ?? 0,
  };
}

const NO_DATA = "—";

/**
 * Rider Profile from GET /riders/:id/support-context.
 *
 * support-context only carries IDENTITY + status. The rich profile fields —
 * rating, deliveries, performance, vehicle, KYC docs, bank, today's attendance,
 * current orders, attendance history — have NO source here (the §6 stats /
 * KYC-detail endpoints aren't built, and attendance/orders are separate calls).
 * Those are returned as honest "no data" placeholders ("—" / 0 / []), NOT mock
 * values, so the screen never implies data it doesn't have. As the backing
 * endpoints ship, overlay them onto this result.
 */
export function adaptSupportContext(raw: RawSupportContext): RiderDetail {
  const r = raw.rider;
  const status = mapStatus(PRESENCE_STATUS_MAP, r.status, "Not Present");
  return {
    // ✅ real
    id:        r.riderCode ?? r.id,   // display code (header)
    uuid:      r.id,                  // API key for qr-session/attendance writes
    name:      r.fullName,
    initials:  initialsFrom(r.fullName),
    phone:     r.phone,
    status,
    homeStore: r.storeId ?? NO_DATA,   // store CODE only (no name available)

    // ⏳ no source yet (§6 stats / KYC-detail / bank) — honest placeholders
    rating:           0,
    totalDeliveries:  0,
    todaysDeliveries: 0,
    vehicleType:      NO_DATA,
    registration:     NO_DATA,
    pan:              NO_DATA,
    aadhar:           NO_DATA,
    accountHolder:    NO_DATA,
    accountNumber:    NO_DATA,
    brand:            NO_DATA,
    drivingLicense:   NO_DATA,
    ifscCode:         NO_DATA,
    successRate:      0,
    perfTotal:        0,
    perfOnTime:       0,
    perfLate:         0,
    perfFailed:       0,
    // ⏳ from /riders/:id/attendance (separate call — next integration)
    todayAttendance: {
      checkIn:     NO_DATA,
      checkOut:    NO_DATA,
      hoursWorked: NO_DATA,
      status,
    },
    // ⏳ from /riders/:id/shipments (not on stage yet)
    currentOrders:     [],
    // ⏳ from /riders/:id/attendance (separate call — next integration)
    attendanceHistory: [],
  };
}

/** One attendance session → a profile attendance-history row. */
function adaptAttendanceSession(s: RawAttendanceSession): RiderAttendanceRecord {
  return {
    date:         fmtDate(s.login_at),
    checkIn:      fmtTime(s.login_at),
    checkOut:     fmtTime(s.logout_at),
    hoursWorked:  fmtDuration(s.duration_minutes),
    // breaks[] shape unverified (empty on stage) — no per-session break/inactive
    // figures available yet; honest "—" until confirmed.
    breakTime:    "—",
    inactiveTime: "—",
    // This endpoint records device-based login sessions; there's no manual-mark
    // flag here (manual marking is the separate QR-override flow).
    manualMark:   false,
    reason:       "N/A",
  };
}

/**
 * Overlay attendance onto a RiderDetail: builds the history table (newest first)
 * and the "Today's Attendance" card (populated only if the latest session is
 * today in IST, else left as "—"). Returns just the attendance slice so callers
 * can spread it over the support-context result.
 */
export function adaptAttendance(
  raw: RawAttendance,
  status: RiderDetail["status"],
): Pick<RiderDetail, "attendanceHistory" | "todayAttendance"> {
  const sessions = [...(raw.sessions ?? [])].sort(
    (a, b) => new Date(b.login_at).getTime() - new Date(a.login_at).getTime(),
  );
  const history = sessions.map(adaptAttendanceSession);

  const latest = sessions[0];
  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: IST });
  const isToday = latest && istDay(latest.login_at) === todayKey;

  return {
    attendanceHistory: history,
    todayAttendance: {
      checkIn:     isToday ? fmtTime(latest.login_at)            : "—",
      checkOut:    isToday ? fmtTime(latest.logout_at)           : "—",
      hoursWorked: isToday ? fmtDuration(latest.duration_minutes) : "—",
      status,
    },
  };
}

// ─── Settings / config (§5.9, §6 #12) ──────────────────────────────────────

// 📄 DOCUMENTED config knob keys (§6 #12) ↔ DispatchSettings fields.
// ⚠️ autoAssignTimeoutPct ↔ auto_assignment_timeout_sec: the API stores SECONDS
// but the UI labels this "%". Unit mismatch — confirm with backend/design.
export const SETTINGS_CONFIG_KEYS = {
  secondBreachThresholdPct: "second_breach_threshold_pct",
  autoAssignTimeoutPct:     "auto_assignment_timeout_sec",
  valueBasedOtpAmount:      "value_based_otp_threshold_inr",
  otpEnabled:               "value_based_otp_enabled",
  geofenceRadiusMeters:     "geofence_radius_m",
  geofenceEnabled:          "geofence_enabled",
} as const;

// 📄 DOCUMENTED (§5.9): GET /config → DispatchConfigVersion[].
export interface RawConfigVersion {
  configKey: string;
  configValue: unknown;
  isCurrent?: boolean;
  storeId?: string | null;
  // Fuller fields present on GET /config and /config/:key/history rows (§5.9).
  id?: string;
  scope?: string | null;
  actorUserId?: string | null;
  changedAt?: string;
}

// ─── Order/Deliveries actions (§5.1, §5.6, §5.7) ────────────────────────────

// 📄 DOCUMENTED (§5.1): GET /admin-lm/shipments/:id/transition.
export interface RawTransitionInfo {
  shipmentId?: string;
  currentState?: string;
  allowedTransitions?: string[];
}

/** Allowed-transitions payload → OrderTransitionInfo. */
export function adaptTransitionInfo(raw: RawTransitionInfo): OrderTransitionInfo {
  return {
    currentState:       raw.currentState ?? "",
    allowedTransitions: raw.allowedTransitions ?? [],
  };
}

// 📄 DOCUMENTED (§5.6): GET /admin-lm/orders/:id/masked-calls — snake_case rows,
// phones already redacted to last 4 by the backend.
export interface RawMaskedCall {
  id: string;
  saleor_order_id: string;
  rider_id: string | null;
  exotel_session_id?: string;
  customer_phone_masked: string;
  rider_phone_masked: string;
  created_at: string;
  expires_at: string;
}

export function adaptMaskedCall(raw: RawMaskedCall): MaskedCall {
  return {
    id:                  raw.id,
    orderId:             raw.saleor_order_id,
    riderId:             raw.rider_id,
    customerPhoneMasked: raw.customer_phone_masked ?? "—",
    riderPhoneMasked:    raw.rider_phone_masked ?? "—",
    createdAt:           fmtDateTime(raw.created_at),
    expiresAt:           fmtDateTime(raw.expires_at),
  };
}

// 📄 DOCUMENTED (§5.7): GET /admin-dispatch/sync-failures → { items, total }.
// NOTE: this endpoint is camelCase (unlike the snake-case dispatch list rows).
export interface RawSyncFailure {
  id: string;
  saleorOrderId: string;
  endpoint: string;
  status?: string;
  attempts: number;
  lastError: string;
  createdAt: string;
}

export interface RawSyncFailuresPage {
  items?: RawSyncFailure[];
  total?: number;
}

export function adaptSyncFailure(raw: RawSyncFailure): SyncFailure {
  return {
    id:        raw.id,
    orderId:   raw.saleorOrderId,
    endpoint:  raw.endpoint ?? "",
    attempts:  raw.attempts ?? 0,
    lastError: raw.lastError ?? "",
    createdAt: fmtDateTime(raw.createdAt),
  };
}

// 📄 DOCUMENTED (§5.3): GET /riders/:id/events → { rider_id, events[], … }.
export interface RawRiderEvent {
  id: string;
  event_type?: string;
  store_id?: string;
  metadata?: Record<string, unknown>;
  occurred_at: string;
}

export interface RawRiderEventsPage {
  rider_id: string;
  events?: RawRiderEvent[];
  page?: number;
  total?: number;
}

export function adaptRiderEvent(raw: RawRiderEvent): RiderEvent {
  return {
    id:         raw.id,
    type:       raw.event_type ?? "",
    storeId:    raw.store_id ?? "",
    occurredAt: fmtDateTime(raw.occurred_at),
    metadata:   raw.metadata,
  };
}

// 📄 DOCUMENTED (§5.3): GET /stores/:id/attendance → { store_id, date, rows[] }.
export interface RawStoreAttendanceRow {
  rider_id: string;
  rider_code: string;
  full_name: string;
  present: boolean;
  first_login_at: string | null;
  last_logout_at: string | null;
  worked_minutes: number;
  break_minutes: number;
  net_minutes: number;
}

export interface RawStoreAttendancePage {
  store_id: string;
  date?: string;
  rows?: RawStoreAttendanceRow[];
}

export function adaptStoreAttendanceRow(raw: RawStoreAttendanceRow): StoreAttendanceRow {
  return {
    riderId:       raw.rider_id,
    riderCode:     raw.rider_code,
    name:          raw.full_name,
    present:       raw.present ?? false,
    firstLoginAt:  fmtTime(raw.first_login_at),
    lastLogoutAt:  fmtTime(raw.last_logout_at),
    workedMinutes: raw.worked_minutes ?? 0,
    breakMinutes:  raw.break_minutes ?? 0,
    netMinutes:    raw.net_minutes ?? 0,
  };
}

/** Overlay the current config-knob values onto a base DispatchSettings. */
export function applyConfigVersions(
  base: DispatchSettings,
  versions: RawConfigVersion[],
): DispatchSettings {
  const current = new Map<string, unknown>();
  for (const v of versions ?? []) {
    if (v.isCurrent !== false) current.set(v.configKey, v.configValue);
  }
  const num = (key: string, fallback: number): number => {
    const v = current.get(key);
    if (typeof v === "number") return v;
    if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
    return fallback;
  };
  const bool = (key: string, fallback: boolean): boolean =>
    typeof current.get(key) === "boolean" ? (current.get(key) as boolean) : fallback;

  return {
    ...base,
    secondBreachThresholdPct: num(SETTINGS_CONFIG_KEYS.secondBreachThresholdPct, base.secondBreachThresholdPct),
    autoAssignTimeoutPct:     num(SETTINGS_CONFIG_KEYS.autoAssignTimeoutPct, base.autoAssignTimeoutPct),
    valueBasedOtpAmount:      num(SETTINGS_CONFIG_KEYS.valueBasedOtpAmount, base.valueBasedOtpAmount),
    otpEnabled:               bool(SETTINGS_CONFIG_KEYS.otpEnabled, base.otpEnabled),
    geofenceRadiusMeters:     num(SETTINGS_CONFIG_KEYS.geofenceRadiusMeters, base.geofenceRadiusMeters),
    geofenceEnabled:          bool(SETTINGS_CONFIG_KEYS.geofenceEnabled, base.geofenceEnabled),
  };
}

/** One config version row (GET /config or /config/:key/history) → ConfigVersion. */
export function adaptConfigVersion(raw: RawConfigVersion): ConfigVersion {
  return {
    id:          raw.id ?? "",
    configKey:   raw.configKey,
    configValue: raw.configValue,
    scope:       raw.scope ?? null,
    storeId:     raw.storeId ?? null,
    actorUserId: raw.actorUserId ?? null,
    isCurrent:   raw.isCurrent ?? false,
    changedAt:   raw.changedAt ? fmtDateTime(raw.changedAt) : "—",
  };
}

// 📄 DOCUMENTED (§5.9): GET /admin-dispatch/capacity-table → StoreCapacity[].
// camelCase rows.
export interface RawStoreCapacity {
  storeId: string;
  maxConcurrentDeliveries?: number;
  currentActiveCount?: number;
  breachThresholdPct?: number;
  breachTriggeredAt?: string | null;
  autoAllocationEnabled?: boolean;
  lastRebuiltAt?: string | null;
  lastRebuiltBy?: string | null;
}

export function adaptStoreCapacity(raw: RawStoreCapacity): StoreCapacity {
  return {
    storeId:                 raw.storeId,
    maxConcurrentDeliveries: raw.maxConcurrentDeliveries ?? 0,
    currentActiveCount:      raw.currentActiveCount ?? 0,
    breachThresholdPct:      raw.breachThresholdPct ?? 0,
    breachTriggeredAt:       raw.breachTriggeredAt ? fmtDateTime(raw.breachTriggeredAt) : null,
    autoAllocationEnabled:   raw.autoAllocationEnabled ?? false,
    lastRebuiltAt:           raw.lastRebuiltAt ? fmtDateTime(raw.lastRebuiltAt) : null,
    lastRebuiltBy:           raw.lastRebuiltBy ?? null,
  };
}

// 📄 DOCUMENTED (§5.9): GET /admin-lm/reason-codes → ReasonCode[]. camelCase rows.
export interface RawReasonCode {
  slug: string;
  label: string;
  category: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export function adaptReasonCode(raw: RawReasonCode): ReasonCode {
  return {
    slug:      raw.slug,
    label:     raw.label,
    category:  raw.category,
    isActive:  raw.isActive ?? true,
    createdAt: raw.createdAt ? fmtDateTime(raw.createdAt) : undefined,
    updatedAt: raw.updatedAt ? fmtDateTime(raw.updatedAt) : undefined,
  };
}

// ─── Promise / audit / reports (§5.6, §5.8) ─────────────────────────────────

// 📄 DOCUMENTED (§5.6): promise-events / promise-history item. camelCase.
export interface RawPromiseEvent {
  id: string;
  saleorOrderId: string;
  saleorFulfillmentId?: string | null;
  storeId: string;
  eventType?: string;
  priorEta?: string | null;
  newEta?: string | null;
  breachIndicator?: unknown;
  metadata?: Record<string, unknown>;
  occurredAt: string;
}

export interface RawPromiseEventsPage {
  items?: RawPromiseEvent[];
  total?: number;
  page?: number;
  page_size?: number;
}

export function adaptPromiseEvent(raw: RawPromiseEvent): PromiseEvent {
  return {
    id:              raw.id,
    orderId:         raw.saleorOrderId,
    fulfillmentId:   raw.saleorFulfillmentId ?? null,
    storeId:         raw.storeId ?? "",
    eventType:       raw.eventType ?? "",
    priorEta:        raw.priorEta ? fmtDateTime(raw.priorEta) : "—",
    newEta:          raw.newEta ? fmtDateTime(raw.newEta) : "—",
    breachIndicator: Boolean(raw.breachIndicator),
    occurredAt:      fmtDateTime(raw.occurredAt),
    metadata:        raw.metadata,
  };
}

// 📄 DOCUMENTED (§5.6): GET /admin-lm/stores/:id/dispatch-audit row. camelCase.
export interface RawDispatchAuditRow {
  id: string;
  storeId: string;
  saleorOrderId: string;
  actorUserId?: string | null;
  action?: string;
  occurredAt: string;
}

export function adaptDispatchAuditRow(raw: RawDispatchAuditRow): DispatchAuditRow {
  return {
    id:          raw.id,
    storeId:     raw.storeId ?? "",
    orderId:     raw.saleorOrderId,
    actorUserId: raw.actorUserId ?? null,
    action:      raw.action ?? "",
    occurredAt:  fmtDateTime(raw.occurredAt),
  };
}

// 📄 DOCUMENTED (§5.8): reports/override-frequency → { rows:[ { action, _count:{ _all } } ] }.
export interface RawOverrideFrequencyRow {
  action: string;
  _count?: { _all?: number };
}

export function adaptOverrideFrequencyRow(raw: RawOverrideFrequencyRow): OverrideFrequencyRow {
  return {
    action: raw.action,
    count:  raw._count?._all ?? 0,
  };
}

// 📄 DOCUMENTED (§5.8): reports/failed-delivery → { items:[...], total, … }. camelCase.
export interface RawFailedDeliveryRow {
  id: string;
  saleorOrderId: string;
  storeId: string;
  state?: string;
  failedAt?: string | null;
  rtoAt?: string | null;
  updatedAt: string;
}

export function adaptFailedDeliveryRow(raw: RawFailedDeliveryRow): FailedDeliveryRow {
  return {
    id:        raw.id,
    orderId:   raw.saleorOrderId,
    storeId:   raw.storeId ?? "",
    state:     raw.state ?? "",
    failedAt:  raw.failedAt ? fmtDateTime(raw.failedAt) : null,
    rtoAt:     raw.rtoAt ? fmtDateTime(raw.rtoAt) : null,
    updatedAt: fmtDateTime(raw.updatedAt),
  };
}
