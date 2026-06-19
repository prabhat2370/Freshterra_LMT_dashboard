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
  OrderItem,
  OrderEvent,
  EventActor,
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
  SuspensionEvent,
  MonitoringStatus,
} from "@/types/dashboard";

// ─── Store list (GET /rider/stores) ─────────────────────────────────────────

export interface RawStoreListItem {
  store_id:     string;
  name:         string;
  address_line: string | null;
  city:         string | null;
  state:        string | null;
  pincode:      string | null;
  lat:          number | null;
  lng:          number | null;
  active:       boolean;
  distance_km:  number | null;
}

export interface RawStoreList {
  items:    RawStoreListItem[];
  total:    number;
  fallback: boolean;
}

/** Format a store item into a single address string for the TopBar chip. */
export function storeAddress(raw: RawStoreListItem): string {
  const parts = [raw.address_line, raw.city, raw.pincode].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : raw.name;
}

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
  state: string;                       // AWAITING_PACK_CONFIRM|PACKED|ASSIGNED|PICKED|OUT_FOR_DELIVERY|RIDER_REACHED|DELIVERED|FAILED|RTO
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
  rider_id?: string;
  id?: string;                       // alt naming (matches the /riders roster shape)
  rider_code?: string;
  full_name?: string | null;
  name?: string | null;              // alt naming
  phone?: string | null;
  store_id?: string;
  status?: string;                   // e.g. "AVAILABLE_IN_STORE"
  active_shipments?: number;
  active_shipments_count?: number;   // alt naming
  in_store_since?: string | null;
  last_known_lat?: number | null;
  last_known_lng?: number | null;
  last_seen_at?: string | null;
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

// 📄 FE API Contract §6 (B1): GET /admin-dispatch/stores/:id/summary?date=
// Daily KPI rollup. completion_rate = delivered/created-that-day (null when 0).
// present = ≥1 attendance session that day; active = open session now; onboarded
// = KYC approved. (No at-risk/breaches/idle/inactive/pending here — those still
// come from breaches + presence + the kyc count queries.)
export interface RawStoreSummary {
  store_id: string;
  date: string;
  shipments?: { created?: number; delivered?: number; completion_rate?: number | null } | null;
  riders?: { total?: number; present?: number; active?: number; onboarded?: number } | null;
}

// 📄 FE API Contract §4 (B3): GET /admin-dispatch/riders/:id/stats?window=30d
// Rolling-window performance. success_rate = delivered/(delivered+failed+rto),
// null when no terminal data; on_time over delivered-with-SLA only, on_time_rate
// null when measured_against_sla=0. NOTE: the deployed contract is window-only —
// it has NO lifetime "total deliveries" and NO "today" count (gaps below).
export interface RawRiderStats {
  rider_id: string;
  window_days?: number;
  delivered?: number;
  failed?: number;
  rto?: number;
  total_terminal?: number;
  success_rate?: number | null;
  on_time?: number;
  late?: number;
  on_time_rate?: number | null;
  measured_against_sla?: number;
}

// 📄 FE API Contract §5 (B2): GET /admin-dispatch/shipments/:id — BFF aggregate
// of the last-mile timeline + the order-service `order` block (items/totals/
// rider/delivery details). `order` is best-effort: `order_unavailable:true` when
// the order hop fails (timeline still returned).
interface RawMoney { amount: number; currency?: string }
export interface RawShipmentDetailOrderItem {
  image_url?: string | null;
  product_name?: string;
  variant_name?: string | null;
  qty?: number;
  unit_price?: RawMoney | null;
  line_total?: RawMoney | null;
  attributes?: { name?: string; value?: string }[]; // ✅ verified — e.g. [{name:"Weight",value:"500g"}]
}
export interface RawShipmentDetailOrder {
  delivery_note?: string | null;
  status?: string;
  edd_text?: string | null;
  items?: RawShipmentDetailOrderItem[];
  item_total?: RawMoney | null;
  currency?: string;
  delivery_details?: {
    name?: string | null;
    phone?: string | null;
    payment_method?: string | null;
    payment_mode?: string | null;
    address?: string | null;
  } | null;
  rider?: { id?: string; name?: string | null; phone?: string | null } | null;
}
export interface RawShipmentDetail {
  shipment_id: string;
  saleor_order_id: string;
  saleor_fulfillment_id?: string;
  store_id: string;
  state: string;
  rider_id: string | null;
  timeline: RawTimelineItem[];
  order?: RawShipmentDetailOrder | null;
  order_unavailable?: boolean;
  // SLA / monitoring fields — optional; present when the backend computes them.
  monitoring_status?: string | null;     // "ON_TRACK" | "AT_RISK" | "BREACH" | "BREACHED"
  delay_seconds?: number | null;         // positive = behind schedule
  original_promise_eta?: string | null;  // ISO — original committed ETA
  updated_promise_eta?: string | null;   // ISO — recalculated ETA (if renegotiated)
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

// 📄 FE API Contract §4 (B9/C2): support-context now carries a `profile` block.
// `documents[].fields` is a flat key→value map (keys vary by doc_type); sensitive
// values arrive PRE-MASKED from the backend (e.g. "••••••6789") for non-reviewer
// roles, so we render them verbatim — no client-side masking.
export interface RawSupportContextDoc {
  doc_type?: string;
  category?: string;
  status?: string;
  fields?: Record<string, string | null> | null;
  image_slots?: string[];
  rejection_reason?: string | null;
  reviewed_at?: string | null;
}
export interface RawSupportContextProfile {
  kyc_status?: string;
  financials_masked?: boolean;
  documents?: RawSupportContextDoc[];
}
export interface RawSupportContext {
  rider: RawSupportContextRider;
  events: unknown[];                 // recent rider events (empty on stage)
  profile?: RawSupportContextProfile | null;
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
  next_eta: string | null;           // B7 — earliest active-shipment SLA (ISO|null)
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

// 📄 Shipment state machine (FE API Contract §11, 2026-06-16):
// AWAITING_PACK_CONFIRM → PACKED → ASSIGNED → PICKED → OUT_FOR_DELIVERY →
// RIDER_REACHED → DELIVERED; terminal off-paths FAILED | RTO. (No CREATED;
// EN_ROUTE renamed to OUT_FOR_DELIVERY.) mapStatus lowercases before lookup.
const ORDER_STATUS_MAP: Record<string, OrderStatus> = {
  awaiting_pack_confirm: "To be Packed",   // packing tab (pre-pack)
  packed:                "Ready",          // to-assign tab
  assigned:              "Assigned",
  picked:                "Picked",
  out_for_delivery:      "Out for Delivery",
  rider_reached:         "Reached Delivery",
  delivered:             "Delivered",
  failed:                "Delivery Attempted",
  rto:                   "RTO",
};

// Inverse of ORDER_STATUS_MAP for the board's "Select Status" FILTER: the
// dropdown offers display labels, but GET /shipments?state= expects the raw
// UPPERCASE enum. Unmapped labels (e.g. "Pickup Completed" — no shipment state)
// fall through unchanged in orderQueryParams and simply match nothing.
export const ORDER_STATUS_TO_API: Record<string, string> = {
  "To be Packed":       "AWAITING_PACK_CONFIRM",
  "Ready":              "PACKED",
  "Assigned":           "ASSIGNED",
  "Picked":             "PICKED",
  "Out for Delivery":   "OUT_FOR_DELIVERY",
  "Reached Delivery":   "RIDER_REACHED",
  "Delivered":          "DELIVERED",
  "Delivery Attempted": "FAILED",
  "RTO":                "RTO",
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
  available:              "Active",   // bare "AVAILABLE" appears on stage — on-shift & available → Active
  available_in_store:     "Active",
  available_outside_store:"Active",
  on_shipment:            "Active",
  on_break:               "Inactive",
  location_unknown:       "Inactive",
  offline:                "Not Present",
  not_present:            "Not Present",
};

// ✅ VERIFIED: GET /shipments requires `tab` as kebab-case. Frontend OrderTab
// labels ("To Assign") → API values. "Packing" is now live (FE API Contract
// §11: tab=packing → AWAITING_PACK_CONFIRM shipments); the old 501 is gone.
export const ORDER_TAB_API: Record<string, string> = {
  "Packing":     "packing",
  "To Assign":   "to-assign",
  "In Progress": "in-progress",
  "Done":        "done",
  "All":         "all",
};

// Logs timeline transitions carry a shipment `to_state`; map it onto the limited
// LogStatus badge set. The pre-terminal states have no distinct badge (UI-model
// gap), so they fall under "Order Assigned" — the closest in-progress label.
const LOG_STATE_MAP: Record<string, LogStatus> = {
  awaiting_pack_confirm: "Order Assigned",
  packed:                "Order Assigned",
  assigned:              "Order Assigned",
  picked:                "Order Assigned",
  out_for_delivery:      "Order Assigned",
  rider_reached:         "Order Assigned",
  delivered:             "Delivered",
  failed:                "Delivery Attempted",
  rto:                   "Delivery Attempted",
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

function initialsFrom(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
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
    // shipment_id (= fulfillment id) is what the detail/logs/action routes key
    // on; saleor_order_id stays the display id + row key. Board nav uses this.
    shipmentId:      raw.shipment_id,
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

    // SLA End column → delivered_at (when the shipment was actually delivered);
    // "—" until then. (No original_promise_eta on the list row — §6 #6.)
    eta:              raw.delivered_at ? fmtDateTime(raw.delivered_at) : "—",

    // ⛔ Not present in the list row — these need the unified Order-Detail
    // endpoint (§6 #4) / promise engine (§6 #6). Empty/default in live mode.
    customerPhone:    "",
    merchant:         "",
    deliverySlot:     "",
    delayMinutes:     0,
    totalWeight:      "",
    deliveryOtp:      null,
    dispatchClass:    "Ambient",     // no dispatch-class field on shipment
    monitoringStatus: "On Time",     // no SLA/monitoring field
    items:            [],
    timeline:         [],
  };
}

/** Sum per-item "Weight" labels (e.g. "500g", "1.5 kg") × qty into one display
 *  string. Returns grams as "Ng" under 1kg, else "N.NN kg". Empty when no item
 *  carries a parseable weight (the payload has no order-level total weight). */
function sumItemWeights(items: OrderItem[]): string {
  let grams = 0;
  let matched = false;
  for (const it of items) {
    const m = (it.weight ?? "").match(/([\d.]+)\s*(kg|g)?/i);
    if (!m) continue;
    const value = parseFloat(m[1]);
    if (Number.isNaN(value)) continue;
    const inGrams = /kg/i.test(m[2] ?? "") ? value * 1000 : value;
    grams += inGrams * (it.qty || 1);
    matched = true;
  }
  if (!matched) return "";
  return grams >= 1000 ? `${(grams / 1000).toFixed(2)} kg` : `${grams} g`;
}

// ── SLA / monitoring resolvers ────────────────────────────────────────────────

const TERMINAL_STATES = new Set(["DELIVERED", "FAILED", "RTO", "RTO_COMPLETE"]);

function resolveMonitoringStatus(raw: RawShipmentDetail): MonitoringStatus {
  const ms = (raw.monitoring_status ?? "").toUpperCase();
  if (ms === "BREACH" || ms === "BREACHED" || ms === "CRITICAL") return "Breach";
  if (ms === "AT_RISK")                                           return "At Risk";
  if (ms === "ON_TRACK" || ms === "ON_TIME")                     return "On Time";
  // No field from backend — fall back to "On Time" (safe default for terminal orders).
  return "On Time";
}

function resolveDelayMinutes(raw: RawShipmentDetail): number {
  if (raw.delay_seconds != null) return Math.max(0, Math.round(raw.delay_seconds / 60));
  // Derive from original_promise_eta vs now for active (non-terminal) shipments.
  if (raw.original_promise_eta && !TERMINAL_STATES.has((raw.state ?? "").toUpperCase())) {
    const diffMs = Date.now() - new Date(raw.original_promise_eta).getTime();
    if (!Number.isNaN(diffMs) && diffMs > 0) return Math.round(diffMs / 60_000);
  }
  return 0;
}

function resolveEta(raw: RawShipmentDetail, eddText: string | null | undefined): string {
  // If backend gives a recalculated or original promise ETA, format it as a time.
  const isoEta = raw.updated_promise_eta ?? raw.original_promise_eta;
  if (isoEta) return fmtTime(isoEta);
  return eddText ?? "";
}

/**
 * Unified Order Detail (B2): RawShipmentDetail → Order. Prefers the order-service
 * `order` block for customer/items/totals/rider; falls back to the last-mile
 * header when the order hop is unavailable (`order_unavailable:true`). The
 * timeline always comes from the last-mile side.
 */
export function adaptShipmentDetail(raw: RawShipmentDetail): Order {
  const o = raw.order ?? undefined;
  const dd = o?.delivery_details ?? undefined;

  const items: OrderItem[] = (o?.items ?? []).map((it) => {
    const weight = it.attributes?.find(a => (a.name ?? "").toLowerCase() === "weight")?.value ?? undefined;
    return {
      name:   [it.product_name, it.variant_name].filter(Boolean).join(" — ") || "Item",
      qty:    it.qty ?? 0,
      unit:   it.variant_name ?? undefined,
      price:  it.line_total?.amount ?? it.unit_price?.amount ?? undefined,
      image:  it.image_url ?? undefined,
      weight,
    };
  });

  const orderValue = o?.item_total?.amount ?? 0;
  // Total Weight: sum the per-item "Weight" attributes (g / kg → grams), shown as
  // a friendly label. Items without a parseable weight are skipped; blank if none.
  const totalWeight = sumItemWeights(items);

  // Timeline: transitions + delivery_proof → readable OrderEvent rows (IST time).
  // When a delivery_proof exists it supersedes the DELIVERED transition (same event,
  // richer data) — skip the raw transition to avoid a duplicate "Delivered" row.
  const hasDeliveryProof = (raw.timeline ?? []).some((t) => t.kind === "delivery_proof");
  const timeline: OrderEvent[] = (raw.timeline ?? [])
    .filter((t) => {
      if (t.kind === "evidence") return false;
      if (hasDeliveryProof && t.kind === "transition" && (t.to_state ?? "").toLowerCase() === "delivered") return false;
      return true;
    })
    .map((t) => ({
      event:
        t.kind === "delivery_proof"
          ? `Delivered${t.receiver_name ? ` to ${t.receiver_name}` : ""}`
          : mapStatus(ORDER_STATUS_MAP, t.to_state, "Assigned"),
      time:  fmtDateTime(t.at),
      actor: (t.actor as EventActor) ?? "system",
    }));

  const rider = o?.rider?.name || o?.rider?.id
    ? { id: o!.rider!.id ?? raw.rider_id ?? "", name: o!.rider!.name ?? (raw.rider_id ?? ""), phone: o!.rider!.phone ?? "" }
    : raw.rider_id
      ? { id: raw.rider_id, name: raw.rider_id, phone: "" }
      : null;

  return {
    id:              raw.saleor_order_id,
    shipmentId:      raw.shipment_id,
    deliveryNote:    o?.delivery_note ?? undefined,
    orderUnavailable: raw.order_unavailable ?? !o,
    customerName:    dd?.name ?? "",
    customerPhone:   dd?.phone ?? "",
    orderTime:       "",
    // No merchant NAME on this payload — only raw.store_id. Resolved store-side
    // in fetchOrderById (store-list lookup), so it's left blank here.
    merchant:        "",
    // No scheduled delivery WINDOW in this instant-delivery flow — the only
    // delivery-time signal is the EDD (edd_text, e.g. "Arriving by 11:42 am"),
    // which the header meta surfaces as the "Slot". Same source as `eta` below.
    deliverySlot:    o?.edd_text ?? "",
    deliveryAddress: dd?.address ?? "",
    fullAddress:     dd?.address ?? "",
    eta:             resolveEta(raw, o?.edd_text),
    delayMinutes:    resolveDelayMinutes(raw),
    orderValue,
    totalWeight,
    deliveryOtp:     null,
    dispatchClass:   "Ambient",
    monitoringStatus: resolveMonitoringStatus(raw),
    rider,
    payment: {
      type:   dd?.payment_mode === "PREPAID" ? "Prepaid" : "COD",
      amount: orderValue,
    },
    status:          mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
    items,
    timeline,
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

/**
 * Rider stats (B3) → the profile's perf fields (overlaid onto RiderDetail).
 * Maps the 30-day window onto Success Rate + Performance (Total/On-Time/Late/
 * Failed). `totalDeliveries` uses the window `delivered` count — the deployed
 * contract has NO lifetime total. `todaysDeliveries` is NOT in the contract, so
 * it's intentionally omitted here (stays the support-context placeholder).
 */
export function adaptRiderStats(
  raw: RawRiderStats,
): Pick<RiderDetail, "successRate" | "totalDeliveries" | "perfTotal" | "perfOnTime" | "perfLate" | "perfFailed"> {
  return {
    successRate:     raw.success_rate != null ? Math.round(raw.success_rate * 1000) / 10 : 0, // 0.8636 → 86.4 (%)
    totalDeliveries: raw.delivered ?? 0,   // window delivered (no lifetime field — gap)
    perfTotal:       raw.total_terminal ?? 0,
    perfOnTime:      raw.on_time ?? 0,
    perfLate:        raw.late ?? 0,
    // §5.5 Performance has 4 cards (Total/On Time/Late/Failed) and no RTO card, so
    // Total = On Time + Late + Failed must hold: On Time + Late = delivered and
    // Failed = every non-delivered terminal order = failed + RTO (the same
    // non-success set the success_rate denominator uses). Folding RTO in here
    // keeps the breakdown reconciled with Total instead of dropping RTO.
    perfFailed:      (raw.failed ?? 0) + (raw.rto ?? 0),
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
    // No last-present-on field; last_location_at is the closest signal. The IST
    // day is kept alongside the display string so the Last-Present date filter
    // can match the column exactly (see fetchRiderRoster).
    lastPresentOn: raw.last_location_at ? fmtDateTime(raw.last_location_at) : "—",
    lastPresentDay: raw.last_location_at ? istDay(raw.last_location_at) : "",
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
  // Tolerate both the documented (rider_id/full_name) and roster-style (id/name)
  // field naming — the live /riders/available shape wasn't verified at build.
  const name = raw.full_name ?? raw.name ?? "";
  return {
    id:               raw.rider_id ?? raw.id ?? "",
    name,
    phone:            raw.phone ?? "",
    initials:         initialsFrom(name),
    idleSinceMinutes: mins,
    idleSinceDisplay: mins > 0 ? `${mins} min` : "just now",
  };
}

/** Roster rider (GET /riders) → ShiftRider for the panel tab fallback.
 *  Used when presence sections are empty (no active shift sessions in staging). */
export function adaptRiderToShiftRider(raw: RawRider): ShiftRider {
  return {
    id:       raw.id,
    name:     raw.full_name ?? "",
    phone:    raw.phone ?? "",
    initials: initialsFrom(raw.full_name),
    load:     raw.active_shipments_count ?? null,
  };
}

/** Available rider (assign drawer) → ShiftRider for the "In Store" panel tab.
 *  Used when presence in_store section is empty (e.g. rider hasn't started a
 *  shift session but IS available to take orders). */
export function adaptAvailableRiderToShiftRider(raw: RawAvailableRider): ShiftRider {
  const name = raw.full_name ?? raw.name ?? "";
  return {
    id:       raw.rider_id ?? raw.id ?? "",
    name,
    phone:    raw.phone ?? "",
    initials: initialsFrom(name),
    load:     raw.active_shipments ?? raw.active_shipments_count ?? null,
  };
}

/**
 * Decode a Saleor base64 global ID to a short display string.
 * Saleor encodes "TypeName:databaseId" in base64 (URL-safe variant uses "--" for "==").
 * Returns "#N" when the inner id is an integer (e.g. "#1229"), "#abcd1234" (first 8
 * hex chars of a UUID inner id) when not, or null if the string isn't a valid Saleor id.
 */
function decodeSaleorId(id: string): string | null {
  if (!id || id.length < 4) return null;
  const padded = id.replace(/--$/, "==").replace(/-$/, "=");
  try {
    const decoded = Buffer.from(padded, "base64").toString("utf8");
    const colon = decoded.indexOf(":");
    if (colon < 0) return null;
    const inner = decoded.slice(colon + 1).trim();
    if (/^\d+$/.test(inner)) return `#${inner}`;
    const hex = inner.replace(/-/g, "").slice(0, 8);
    if (hex.length >= 6) return `#${hex}`;
  } catch { /* not valid base64 */ }
  return null;
}

/** Shipment logs (§5.6): kind-tagged timeline[] → flat LogEntry rows.
 *  Pass `resolvedRiderName` when you have already fetched the rider's display
 *  name (e.g. via support-context) — avoids showing raw rider_id UUIDs. */
export function adaptShipmentLogs(raw: RawShipmentLogs, resolvedRiderName?: string): LogEntry[] {
  const orderId  = decodeSaleorId(raw.saleor_order_id) ?? `#${(raw.shipment_id ?? "").slice(0, 8)}`;
  const riderName = resolvedRiderName ?? (raw.rider_id ? `#${raw.rider_id.slice(0, 8)}` : "—");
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
  const dateIso = raw.delivered_at ?? raw.assigned_at ?? raw.created_at;
  return {
    orderId:  raw.shipment_id,   // UUID — matches the /orders/[id] route key
    location: [raw.delivery_address_line1, raw.delivery_address_pincode]
      .filter(Boolean)
      .join(" "),
    date:     fmtDateTime(dateIso),
    dateDay:  dateIso ? istDay(dateIso) : "",
    status:   mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
  };
}

export function adaptPresenceRider(raw: RawPresenceRider): ShiftRider {
  return {
    id:       raw.rider_id,
    name:     raw.full_name ?? "",
    phone:    raw.phone ?? "",
    initials: initialsFrom(raw.full_name),
    load:     raw.active_shipments ?? null,
    // B7: next_eta = the rider's earliest active-shipment SLA (Busy-tab ETA col).
    eta:      raw.next_eta ? fmtTime(raw.next_eta) : undefined,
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

  // B9/C2: flatten all KYC documents' `fields` into one lookup. Values are
  // already masked server-side where sensitive, so we surface them as-is.
  const pf: Record<string, string> = {};
  for (const d of raw.profile?.documents ?? []) {
    for (const [k, v] of Object.entries(d.fields ?? {})) {
      if (v != null && v !== "") pf[k] = v;
    }
  }
  const field = (...keys: string[]) => {
    for (const k of keys) if (pf[k]) return pf[k];
    return NO_DATA;
  };

  return {
    // ✅ real — all verified against live stage response 2026-06-12
    id:          r.riderCode ?? r.id,
    uuid:        r.id,
    name:        r.fullName,
    initials:    initialsFrom(r.fullName),
    phone:       r.phone,
    email:       r.email ?? undefined,
    status,
    // Prefer the profile block's KYC status (the reviewer source) when present.
    kycStatus:   mapStatus(KYC_STATUS_MAP, raw.profile?.kyc_status ?? r.kycStatus, "Pending"),
    suspended:   r.suspendedAt !== null && r.suspendedAt !== undefined,
    suspendedAt: r.suspendedAt ? fmtDateTime(r.suspendedAt) : null,
    homeStore:   r.storeId ?? NO_DATA,

    // ✅ B9/C2: bank/identity fields from profile.documents (masked server-side).
    pan:              field("pan_number"),
    aadhar:           field("aadhaar_number"),
    accountHolder:    field("account_holder_name"),
    accountNumber:    field("account_number"),
    ifscCode:         field("ifsc_code"),
    drivingLicense:   field("dl_number"),
    // Registration = the RC (Registration Certificate) number — the live key is
    // `rc_number` (verified on stage); the others are tolerated aliases.
    registration:     field("rc_number", "registration_number", "vehicle_registration"),
    // Vehicle type/brand have no key in the document fields yet → placeholders (gap).
    vehicleType:      field("vehicle_type"),
    brand:            field("vehicle_brand"),

    // ⏳ no source on this endpoint — overlaid by /stats (§4 B3) in fetchRiderDetail
    rating:           0,
    totalDeliveries:  0,
    todaysDeliveries: 0,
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

/**
 * Fallback: build a RiderDetail from a list-row RawRider when support-context
 * returns 500. Gives us name/phone/status/kycStatus/suspended; everything else
 * is an honest "—"/0 placeholder, identical to what adaptSupportContext returns
 * for fields it can't source.
 */
export function adaptRiderAsDetail(raw: RawRider): RiderDetail {
  const status = mapStatus(PRESENCE_STATUS_MAP, raw.status, "Not Present");
  return {
    id:          raw.rider_code ?? raw.id,
    uuid:        raw.id,
    name:        raw.full_name,
    initials:    initialsFrom(raw.full_name),
    phone:       raw.phone,
    status,
    kycStatus:   mapStatus(KYC_STATUS_MAP, raw.kyc_status, "Pending"),
    suspended:   raw.suspended ?? false,
    suspendedAt: null,
    homeStore:   raw.store_id ?? NO_DATA,
    // ⏳ no source in list row — honest placeholders
    rating: 0, totalDeliveries: 0, todaysDeliveries: 0,
    vehicleType: NO_DATA, registration: NO_DATA, pan: NO_DATA,
    aadhar: NO_DATA, accountHolder: NO_DATA, accountNumber: NO_DATA,
    brand: NO_DATA, drivingLicense: NO_DATA, ifscCode: NO_DATA,
    successRate: 0, perfTotal: 0, perfOnTime: 0, perfLate: 0, perfFailed: 0,
    todayAttendance: { checkIn: NO_DATA, checkOut: NO_DATA, hoursWorked: NO_DATA, status },
    currentOrders: [],
    attendanceHistory: [],
  };
}

/** One attendance session → a profile attendance-history row. */
function adaptAttendanceSession(s: RawAttendanceSession): RiderAttendanceRecord {
  return {
    date:         fmtDate(s.login_at),
    dateDay:      s.login_at ? istDay(s.login_at) : "",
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
 * and the "Today's Attendance" card. The card is a DAILY ROLL-UP across every
 * session the rider logged in for today (IST) — same shape as the store
 * attendance rollup (first_login_at / last_logout_at / worked_minutes):
 *   • Check-in    = the FIRST login today (not the most recent session).
 *   • Check-out   = the LAST logout today, or "—" while a session is still open.
 *   • Hours Worked = SUM of today's session durations.
 * All "—" when the rider has no session that started today. Returns just the
 * attendance slice so callers can spread it over the support-context result.
 */
export function adaptAttendance(
  raw: RawAttendance,
  status: RiderDetail["status"],
): Pick<RiderDetail, "attendanceHistory" | "todayAttendance"> {
  const sessions = [...(raw.sessions ?? [])].sort(
    (a, b) => new Date(b.login_at).getTime() - new Date(a.login_at).getTime(),
  );
  const history = sessions.map(adaptAttendanceSession);

  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: IST });
  // Sessions that STARTED today (IST), newest-first (inherits the sort above).
  const todaySessions = sessions.filter((s) => s.login_at && istDay(s.login_at) === todayKey);
  const hasToday = todaySessions.length > 0;
  const firstLogin = hasToday ? todaySessions[todaySessions.length - 1].login_at : null; // earliest
  const stillOnShift = todaySessions.some((s) => !s.logout_at); // an open session today
  const lastLogout = todaySessions
    .map((s) => s.logout_at)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(-1) ?? null;
  const totalMinutes = todaySessions.reduce((sum, s) => sum + (s.duration_minutes ?? 0), 0);

  return {
    attendanceHistory: history,
    todayAttendance: {
      checkIn:     hasToday ? fmtTime(firstLogin) : "—",
      checkOut:    stillOnShift ? "—" : (lastLogout ? fmtTime(lastLogout) : "—"),
      hoursWorked: hasToday && totalMinutes > 0 ? fmtDuration(totalMinutes) : "—",
      status,
    },
  };
}

// ─── Settings / config (§5.9, §6 #12) ──────────────────────────────────────

// 📄 FE API Contract §9 (C4): config is THREE grouped keys with object values
// (validated, strict — unknown keys → 422). The old flat per-knob keys are gone.
//   dispatch.settings: { enabled, breach_threshold_pct, second_breach_threshold_pct, auto_assignment_timeout }
//   otp.value_based:   { enabled, threshold_inr }
//   geofence:          { enabled, radius_meters }
// ⚠️ auto_assignment_timeout: contract says ">=0" (no unit); UI labels it "%".
// Sent as-is — confirm the unit with backend.
export const SETTINGS_CONFIG_KEYS = {
  dispatch: "dispatch.settings",
  otp:      "otp.value_based",
  geofence: "geofence",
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

/** Overlay the current grouped config values onto a base DispatchSettings (C4).
 *  Each config key now holds an OBJECT (dispatch.settings / otp.value_based /
 *  geofence); we read the nested fields with per-field fallbacks. */
export function applyConfigVersions(
  base: DispatchSettings,
  versions: RawConfigVersion[],
): DispatchSettings {
  const current = new Map<string, unknown>();
  for (const v of versions ?? []) {
    if (v.isCurrent !== false) current.set(v.configKey, v.configValue);
  }
  const group = (key: string): Record<string, unknown> => {
    const v = current.get(key);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  };
  const num = (o: Record<string, unknown>, k: string, fallback: number): number => {
    const v = o[k];
    if (typeof v === "number") return v;
    if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
    return fallback;
  };
  const bool = (o: Record<string, unknown>, k: string, fallback: boolean): boolean =>
    typeof o[k] === "boolean" ? (o[k] as boolean) : fallback;

  const dispatch = group(SETTINGS_CONFIG_KEYS.dispatch);
  const otp = group(SETTINGS_CONFIG_KEYS.otp);
  const geo = group(SETTINGS_CONFIG_KEYS.geofence);

  return {
    ...base,
    dispatchEnabled:          bool(dispatch, "enabled", base.dispatchEnabled),
    breachThresholdPct:       num(dispatch, "breach_threshold_pct", base.breachThresholdPct),
    secondBreachThresholdPct: num(dispatch, "second_breach_threshold_pct", base.secondBreachThresholdPct),
    autoAssignTimeoutPct:     num(dispatch, "auto_assignment_timeout", base.autoAssignTimeoutPct),
    otpEnabled:               bool(otp, "enabled", base.otpEnabled),
    valueBasedOtpAmount:      num(otp, "threshold_inr", base.valueBasedOtpAmount),
    geofenceEnabled:          bool(geo, "enabled", base.geofenceEnabled),
    geofenceRadiusMeters:     num(geo, "radius_meters", base.geofenceRadiusMeters),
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

// ─── Suspension history (§5.4) ───────────────────────────────────────────────
// ✅ VERIFIED 2026-06-12: GET /riders/:id/suspension-history →
// { items[{ id, action, reason, actor_user_id, created_at }], page, pageSize, total }.
// accessible to lm_store_manager | lm_ops_admin (dispatcher → INSUFFICIENT_SCOPE).

export interface RawSuspensionEvent {
  id:            string;
  action:        string;        // "SUSPENDED" | "REINSTATED"
  reason:        string | null;
  actor_user_id: string;
  created_at:    string;
}

export interface RawSuspensionHistoryPage {
  items?:    RawSuspensionEvent[];
  page?:     number;
  pageSize?: number;
  total?:    number;
}

export function adaptSuspensionEvent(raw: RawSuspensionEvent): SuspensionEvent {
  return {
    id:          raw.id,
    action:      raw.action as SuspensionEvent["action"],
    reason:      raw.reason,
    actorUserId: raw.actor_user_id,
    createdAt:   fmtDateTime(raw.created_at),
  };
}
