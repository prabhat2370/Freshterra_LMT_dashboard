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
  DispatchClass,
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
  rider_id: string | null;
  rider_name?: string | null;          // ✅ D1 — rider display name (null if unassigned)
  rider_phone?: string | null;         // ✅ D1 — rider phone (null if unassigned)
  customer_name: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: "COD" | "PREPAID" | null;
  cod_amount_inr: number;
  item_total_inr?: number | null;      // ✅ gap #9 — order/item total (the value to show for PREPAID)
  delivery_note?: string | null;       // ERP DN — NOT on stage list rows yet (backend gap #6); pre-wired
  erp_delivery_note?: string | null;   // tolerated alias for the same field
  dispatch_class?: string | null;      // ✅ D2 — FROZEN | CHILLED | AMBIENT (defaults AMBIENT)
  sla_end_at?: string | null;          // ✅ D3 — promise deadline (null if no SLA)
  sla_status?: string | null;          // ✅ D3 — ON_TIME | BREACHED | null (derived)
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
  punch_in?: string | null;          // ✅ R1 — latest session login (ISO) or null
  punch_out?: string | null;         // ✅ R1 — latest session logout (ISO), null = still punched in
  suspended: boolean;                // ✅ verified
  // NOTE: warehouse NAME is still absent (only the store code).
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
  today_deliveries?: number;        // ✅ RP2 — UTC-day delivery count
  failed?: number;
  rto?: number;
  total_terminal?: number;
  success_rate?: number | null;
  on_time?: number;
  late?: number;
  on_time_rate?: number | null;
  measured_against_sla?: number;
  rating?: number | null;           // ✅ RP3 — lifetime avg (null if no ratings yet)
  ratings_count?: number;           // ✅ RP3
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
  rider_name?: string | null;       // ✅ O4 — top-level rider identity
  rider_phone?: string | null;      // ✅ O4
  customer_name?: string | null;    // ✅ O4 — top-level customer identity
  customer_phone?: string | null;   // ✅ O4
  order_number?: string | null;
  delivery_lat?: number | null;     // ✅ O1 — delivery geocode (null if not geocoded)
  delivery_lng?: number | null;     // ✅ O1
  sla_end_at?: string | null;       // ✅ O5 — raw promise deadline (slot/ETA anchor)
  timeline: RawTimelineItem[];
  order?: RawShipmentDetailOrder | null;
  order_unavailable?: boolean;
  // SLA / monitoring fields — optional; present when the backend computes them.
  monitoring_status?: string | null;     // "ON_TRACK" | "AT_RISK" | "DELAYED" (detail breach term) | null
  delay_seconds?: number | null;         // positive = behind schedule
  original_promise_eta?: string | null;  // ISO — original committed ETA
  updated_promise_eta?: string | null;   // ISO — recalculated ETA (if renegotiated)
  // ✅ gap #1 — return-shipment identity (BE handoff 2026-06-25): gate the
  // return-OTP control on is_return instead of a state heuristic.
  is_return?: boolean | null;
  shipment_type?: string | null;         // "FORWARD" | "RETURN"
}

// 📄 DOCUMENTED shape (Confluence §5.3, GET /riders/:id/shipments — 2026-06-10).
// Powers the rider profile's Management → Orders tab. NOT yet deployed on stage
// (route 404s), so it's wired best-effort and overlaid only when it succeeds.
export interface RawRiderShipment {
  shipment_id: string;
  saleor_order_id: string;
  delivery_note?: string | null;       // ERP DN (live payload field) — matches the board
  erp_delivery_note?: string;          // tolerated alias for the same field
  state: string;
  store_id: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: string;
  cod_amount_inr: number;
  created_at: string;
  assigned_at: string | null;
  delivered_at: string | null;
  // SLA / monitoring — powers the Orders sub-table "Status" column (On Track /
  // At Risk / Delayed). BACKEND GAP: not sent on the rider-shipments payload
  // today, so it renders "—" until the backend adds it (same contract as the
  // Orders board's sla_status on RawShipment).
  sla_status?: string | null;   // ON_TRACK | AT_RISK | BREACHED | null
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
  vehicle?: {                        // ✅ RP1 — from onboarding application (null when not collected)
    vehicle_type?: string | null;
    vehicle_brand?: string | null;
    vehicle_number?: string | null;
  } | null;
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
  duration_minutes: number | null;   // ✅ A5 — computed once punched out (incl. manual entries); null while open
  break_minutes?: number;            // ✅ A3 — breaks overlapping this session
  inactive_minutes?: number;         // ✅ gap #7 — auto-inactive mins (elapsed − break − on-shipment)
  is_manual_mark?: boolean;          // ✅ A4 — manual vs device-login entry
  reason?: string | null;            // ✅ A4 — manual-entry reason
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
    available?: number;              // ← "Available" tab (in-geofence, no orders)
    assigned?: number;               // ← "Assigned" tab (orders not yet started)
    in_store?: number;               // legacy pre-revamp bucket (tolerated, unused)
    out_for_delivery?: number;       // ← maps to our "In Route" tab
    returning?: number;
    location_issue?: number;
    other?: number;
  };
  sections: {
    available?: RawPresenceRider[];
    assigned?: RawPresenceRider[];
    in_store?: RawPresenceRider[];   // legacy pre-revamp bucket (tolerated, unused)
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
  awaiting_pack_confirm:      "To be Packed",   // packing tab (pre-pack)
  packing_started:            "To be Packed",   // packing tab (pack in progress) — explicit, was fallback
  // Auto-assign paused/failed → awaiting manual assignment. Mapped to "Ready"
  // (FRES-797, product decision 2026-07-08: Mohit/Subham) — same as PACKED, so both
  // To-Assign sub-states show "Ready" and are assignable (Ready ∈ ASSIGNABLE_STATUSES).
  pending_manual_assignment:  "Ready",
  packed:                     "Ready",              // to-assign tab
  assigned:                   "Assigned",
  picked:                     "Picked",
  out_for_delivery:           "Out for Delivery",
  rider_reached:              "Reached Delivery",
  delivered:                  "Delivered",
  failed:                     "Delivery Attempted",
  rto:                        "RTO",
  rto_complete:               "RTO Complete",
  out_for_pickup:             "Out for Pickup",
  pickup_completed:           "Pickup Completed",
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

// ✅ D2 — raw dispatch_class (UPPERCASE) → the design's DispatchClass label.
// Defaults to "Ambient" for old shipments / products missing temprature_type.
const DISPATCH_CLASS_MAP: Record<string, DispatchClass> = {
  frozen:  "Frozen",
  chilled: "Chilled",
  ambient: "Ambient",
};
function adaptDispatchClass(raw: string | null | undefined): DispatchClass {
  return DISPATCH_CLASS_MAP[(raw ?? "").toLowerCase()] ?? "Ambient";
}

// ✅ D3 — raw sla_status → the board's MonitoringStatus ("Timelines" column).
// null (no SLA / terminal-not-filterable) → "On Time" as the safe display default.
function adaptSlaStatus(raw: string | null | undefined): MonitoringStatus {
  const s = (raw ?? "").toUpperCase();
  if (s === "BREACHED" || s === "BREACH") return "Breach";
  if (s === "AT_RISK")                    return "At Risk";
  return "On Time";
}

// ✅ VERIFIED: GET /shipments requires `tab` as kebab-case. Frontend OrderTab
// labels ("To Assign") → API values. "Packing" is now live (FE API Contract
// §11: tab=packing → AWAITING_PACK_CONFIRM shipments); the old 501 is gone.
export const ORDER_TAB_API: Record<string, string> = {
  "Packing":     "packing",
  "To Assign":   "to-assign",
  "In Progress": "in-progress",
  "Done":        "done",
  // ⏳ Backend not live yet: GET /shipments currently rejects tab=return (422 —
  // enum is packing|to-assign|in-progress|done|all). Wired ahead so the tab works
  // the moment the API adds `return`. Until then, selecting Return 422s → the
  // fetch's .catch(()=>null) degrades to an empty board (no crash). See
  // docs/backend-gaps.md "Return tab".
  "Return":      "return",
  "All":         "all",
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
    // ERP DN — pre-wired for backend gap #6. Absent on stage list rows today, so
    // the board column falls back to "#<last4>"; shows the real DN once present.
    deliveryNote:    raw.delivery_note ?? raw.erp_delivery_note ?? undefined,
    customerName:    raw.customer_name ?? "",
    orderTime:       fmtDateTime(raw.created_at),
    deliveryAddress: addr,
    fullAddress:     addr,
    // ✅ gap #9 — order value is the item total (falls back to COD amount). The
    // board's Payment column shows the amount due: item_total for PREPAID (paid),
    // cod_amount for COD (collectible). cod_amount_inr is null on PREPAID rows.
    orderValue:      raw.item_total_inr ?? raw.cod_amount_inr ?? 0,
    status:          mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
    payment: {
      type:   raw.payment_mode === "PREPAID" ? "Prepaid" : "COD",
      amount: raw.payment_mode === "PREPAID" ? (raw.item_total_inr ?? 0) : (raw.cod_amount_inr ?? 0),
    },
    // ✅ D1 — list rows now carry rider_name + rider_phone. Fall back to the id
    // only if a row has a rider_id but (legacy) no name.
    rider: raw.rider_id
      ? { id: raw.rider_id, name: raw.rider_name || raw.rider_id, phone: raw.rider_phone ?? "" }
      : null,

    // ✅ D3 — SLA End column shows the promise deadline (sla_end_at); falls back to
    // the actual delivered time, then "—".
    eta:              raw.sla_end_at ? fmtDateTime(raw.sla_end_at)
                    : raw.delivered_at ? fmtDateTime(raw.delivered_at) : "—",

    // ⛔ Not present in the list row — these need the unified Order-Detail
    // endpoint (§6 #4) / promise engine (§6 #6). Empty/default in live mode.
    customerPhone:    "",
    merchant:         "",
    deliverySlot:     "",
    delayMinutes:     0,
    totalWeight:      "",
    deliveryOtp:      null,
    dispatchClass:    adaptDispatchClass(raw.dispatch_class),  // ✅ D2
    monitoringStatus: adaptSlaStatus(raw.sla_status),          // ✅ D3
    // ✅ gap #4 — null/absent sla_status renders "—" (not "On Track") on the board.
    monitoringKnown:  raw.sla_status != null && raw.sla_status !== "",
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

// ✅ O2 / gap #1 — the detail payload now exposes `is_return` (+ `shipment_type`),
// so the return-OTP control gates on that flag. RETURN_STATES is the fallback
// heuristic when the flag is absent: the reverse-logistics states (PRD §83) for
// which the backend mints a return OTP. A forward-delivery OTP is SMS'd to the
// customer and must NOT be shown to an admin, so plain forward states stay
// "Not applicable".
//
// Forward orders in RTO are eligible too: the backend now accepts return-OTP
// generation for them (resolved 2026-06-25; was VALIDATION_FAILED), per PRD
// §59/§60. They're handled by the explicit `state === "RTO"` check in isReturn,
// NOT added to this set (they're forward orders, not true return shipments).
const RETURN_STATES = new Set([
  "OUT_FOR_PICKUP", "PICKUP_COMPLETED", "RETURN_INITIATED", "RETURN_OUT_FOR_PICKUP",
]);

function resolveMonitoringStatus(raw: RawShipmentDetail): MonitoringStatus {
  const ms = (raw.monitoring_status ?? "").toUpperCase();
  // "DELAYED" is the detail-payload term for a breach (the board list uses
  // "BREACHED"); both map to the red "Breach" banner. (BE handoff 2026-06-25 §5)
  if (ms === "BREACH" || ms === "BREACHED" || ms === "DELAYED" || ms === "CRITICAL") return "Breach";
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
  // If backend gives a recalculated or original promise ETA, format it as a
  // date+time (PRD ETA is "HH:MM DD/MM/YYYY" — the date must show, not just time).
  const isoEta = raw.updated_promise_eta ?? raw.original_promise_eta;
  if (isoEta) return fmtDateTime(isoEta);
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

  // ✅ O4 — prefer the top-level rider_name/rider_phone (always present now), then
  // the nested order block, then the raw id as a last-resort fallback.
  const riderName = raw.rider_name || o?.rider?.name || raw.rider_id || "";
  const riderPhone = raw.rider_phone || o?.rider?.phone || "";
  const rider = raw.rider_id || o?.rider?.id || raw.rider_name
    ? { id: o?.rider?.id ?? raw.rider_id ?? "", name: riderName, phone: riderPhone }
    : null;

  return {
    id:              raw.saleor_order_id,
    shipmentId:      raw.shipment_id,
    storeId:         raw.store_id ?? undefined,
    deliveryNote:    o?.delivery_note ?? undefined,
    orderUnavailable: raw.order_unavailable ?? !o,
    // ✅ O4 — top-level customer identity, falling back to the nested block.
    customerName:    raw.customer_name || dd?.name || "",
    customerPhone:   raw.customer_phone || dd?.phone || "",
    orderTime:       "",
    // No merchant NAME on this payload — only raw.store_id. Resolved store-side
    // in fetchOrderById (store-list lookup), so it's left blank here.
    merchant:        "",
    // ✅ O5 — Slot: prefer the human EDD string (edd_text); fall back to the raw
    // promise deadline (sla_end_at) formatted as a time when edd_text is absent.
    deliverySlot:    o?.edd_text || (raw.sla_end_at ? fmtDateTime(raw.sla_end_at) : ""),
    deliveryAddress: dd?.address ?? "",
    fullAddress:     dd?.address ?? "",
    // ✅ O1 — delivery geocode for a precise map pin (null when not geocoded).
    deliveryLat:     raw.delivery_lat ?? null,
    deliveryLng:     raw.delivery_lng ?? null,
    // ✅ O2 / gap #1 — show the return-OTP control for true return shipments
    // (is_return flag, state heuristic as fallback) AND forward orders that
    // failed delivery: RTO and FAILED ("Delivery Attempted"). The backend mints a
    // return OTP for "return shipments OR forward shipments that failed delivery",
    // so FAILED is included alongside RTO (both forward-order states, not true
    // return states → kept as explicit checks, NOT added to RETURN_STATES).
    isReturn:        raw.is_return === true
                  || (raw.state ?? "").toUpperCase() === "RTO"
                  || (raw.state ?? "").toUpperCase() === "FAILED"
                  || RETURN_STATES.has((raw.state ?? "").toUpperCase()),
    eta:             resolveEta(raw, o?.edd_text ?? (raw.sla_end_at ? fmtDateTime(raw.sla_end_at) : null)),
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
  done: "done", return: "return", all: "all",
};

export function adaptShipmentsPage(raw: RawShipmentsPage): OrdersResponse {
  const total = raw.total ?? 0;
  // No summary/tab-count endpoint (§6 #1) — the response carries only THIS tab's
  // total. Fill that tab's slot; each other tab populates once visited (its count
  // is always real, never wrong).
  const tabCounts: TabCounts = { packing: 0, toAssign: 0, inProgress: 0, done: 0, return: 0, all: 0 };
  const slot = raw.tab ? TAB_COUNT_SLOT[raw.tab] : undefined;
  if (slot) tabCounts[slot] = total;
  return {
    orders:     (raw.items ?? []).map(adaptShipment),
    totalCount: total,
    tabCounts,
  };
}

// ✅ D4 — GET /shipments/summary → { packing, to_assign, in_progress, done, all }.
// One call replaces the five per-tab count requests.
export interface RawShipmentsSummary {
  packing?: number;
  to_assign?: number;
  in_progress?: number;
  done?: number;
  return?: number;   // ⏳ pending backend — field name to confirm when /summary adds it
  all?: number;
}

export function adaptShipmentsSummary(raw: RawShipmentsSummary): TabCounts {
  return {
    packing:    raw.packing ?? 0,
    toAssign:   raw.to_assign ?? 0,
    inProgress: raw.in_progress ?? 0,
    done:       raw.done ?? 0,
    return:     raw.return ?? 0,   // 0 until backend provides it → tab shows "Return (0)"
    all:        raw.all ?? 0,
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
): Pick<RiderDetail, "successRate" | "totalDeliveries" | "todaysDeliveries" | "rating" | "perfTotal" | "perfOnTime" | "perfLate" | "perfFailed"> {
  return {
    successRate:     raw.success_rate != null ? Math.round(raw.success_rate * 1000) / 10 : 0, // 0.8636 → 86.4 (%)
    totalDeliveries: raw.delivered ?? 0,   // window delivered (no lifetime field — gap)
    todaysDeliveries: raw.today_deliveries ?? 0,                              // ✅ RP2
    rating:          raw.rating != null ? Math.round(raw.rating * 10) / 10 : 0, // ✅ RP3 (null → 0)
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
  // R1 — "Last Punch In / Last Punch Out" columns: the rider's LATEST attendance
  // session punch times, shown whenever present (NOT day-scoped) so the column
  // reflects the rider's last punch even if it wasn't today. A null punch_out means
  // the last session is still open (punched in, not yet out) → "—".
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
    punchIn:       raw.punch_in ? fmtTime(raw.punch_in) : "—",
    punchOut:      raw.punch_out ? fmtTime(raw.punch_out) : "—",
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
 *  name (e.g. via support-context) — avoids showing raw rider_id UUIDs.
 *  Status uses the SAME `ORDER_STATUS_MAP` as the Order Timeline (adaptShipmentDetail)
 *  so the two views show identical lifecycle labels per transition. */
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
          ? "Delivered"
          : mapStatus(ORDER_STATUS_MAP, t.to_state, "Assigned"),
    }));
}

/** Per-rider shipment → the profile's Management → Orders row (§5.5). */
export function adaptRiderShipment(raw: RawRiderShipment): RiderCurrentOrder {
  const dateIso = raw.delivered_at ?? raw.assigned_at ?? raw.created_at;
  return {
    orderId:  raw.shipment_id,   // UUID — matches the /orders/[id] route key
    deliveryNote: raw.delivery_note ?? raw.erp_delivery_note ?? undefined,  // same source as the board
    location: [raw.delivery_address_line1, raw.delivery_address_pincode]
      .filter(Boolean)
      .join(" "),
    date:     fmtDateTime(dateIso),
    dateDay:  dateIso ? istDay(dateIso) : "",
    // "Order Status" column — order lifecycle from `state`.
    status:   mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed"),
    // "Status" column — SLA/monitoring. Absent on this payload today (backend gap):
    // monitoringKnown stays false and the cell renders "—".
    monitoringStatus: adaptSlaStatus(raw.sla_status),
    monitoringKnown:  raw.sla_status != null && raw.sla_status !== "",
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

/** Frontend RiderShiftTab → presence section key. "In Route" = out for delivery. */
const PRESENCE_SECTION: Record<RiderShiftTab, keyof RawPresencePage["sections"]> = {
  "Available": "available",
  "Assigned":  "assigned",
  "In Route":  "out_for_delivery",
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
      available: counts.available        ?? 0,
      assigned:  counts.assigned         ?? 0,
      inRoute:   counts.out_for_delivery ?? 0,
      returning: counts.returning        ?? 0,
    } satisfies RiderTabCounts,
  };
}

/** Sidebar shift counts from the same presence payload. */
export function adaptPresenceCounts(raw: RawPresencePage): RiderTabCounts {
  const counts = raw.counts ?? {};
  return {
    available: counts.available        ?? 0,
    assigned:  counts.assigned         ?? 0,
    inRoute:   counts.out_for_delivery ?? 0,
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
    // `rc_number` (verified on stage); the others are tolerated aliases. Also
    // accept the profile.vehicle.vehicle_number when the doc field is absent.
    registration:     raw.profile?.vehicle?.vehicle_number || field("rc_number", "registration_number", "vehicle_registration"),
    // ✅ RP1 — vehicle type/brand from profile.vehicle (onboarding data); fall back
    // to any document field, then "—". Null on stage today (no rider has them set).
    vehicleType:      raw.profile?.vehicle?.vehicle_type || field("vehicle_type"),
    brand:            raw.profile?.vehicle?.vehicle_brand || field("vehicle_brand"),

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
    sessionId:    s.id,                              // ✅ A2 — update-endpoint target
    date:         fmtDate(s.login_at),
    dateDay:      s.login_at ? istDay(s.login_at) : "",
    checkInIso:   s.login_at ?? "",                  // ✅ A2 — prefill the edit drawer
    checkOutIso:  s.logout_at ?? "",
    checkIn:      fmtTime(s.login_at),
    checkOut:     fmtTime(s.logout_at),
    hoursWorked:  fmtDuration(s.duration_minutes ?? 0),    // ✅ A5
    // ✅ A3 — per-session break minutes (overlapping breaks).
    breakTime:    s.break_minutes != null ? fmtDuration(s.break_minutes) : "—",
    // ✅ gap #7 — auto-inactive minutes, now provided by the API (BE handoff 2026-06-25).
    inactiveTime: s.inactive_minutes != null ? fmtDuration(s.inactive_minutes) : "—",
    // ✅ A4 — manual-mark flag + reason from the session row.
    manualMark:   s.is_manual_mark ?? false,
    reason:       s.reason ?? "—",
  };
}

/**
 * Overlay attendance onto a RiderDetail: builds the history table (newest first)
 * and the "Today's Attendance" card. The card is a DAILY ROLL-UP across every
 * session the rider logged in for today (IST) — same shape as the store
 * attendance rollup (first_login_at / last_logout_at / worked_minutes):
 *   • Check-in    = the FIRST login today (earliest, across all today's sessions).
 *   • Check-out   = the LAST logout today (latest, across all today's sessions);
 *                   "—" only when no session has logged out yet. An open session
 *                   no longer hides an earlier checkout — we show the last one.
 *   • Hours Worked = SUM of today's session durations.
 * All "—" when the rider has no session that started today. Returns just the
 * attendance slice so callers can spread it over the support-context result.
 */
export function adaptAttendance(
  raw: RawAttendance,
): Pick<RiderDetail, "attendanceHistory" | "todayAttendance"> {
  const sessions = [...(raw.sessions ?? [])].sort(
    (a, b) => new Date(b.login_at).getTime() - new Date(a.login_at).getTime(),
  );
  const history = sessions.map(adaptAttendanceSession);

  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: IST });
  // Sessions that STARTED today (IST), newest-first (inherits the sort above).
  const todaySessions = sessions.filter((s) => s.login_at && istDay(s.login_at) === todayKey);
  const hasToday = todaySessions.length > 0;
  // Earliest login across today's sessions (first check-in).
  const firstLogin = todaySessions
    .map((s) => s.login_at)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(0) ?? null;
  // Latest logout across today's sessions (last check-out) — shown regardless of
  // whether a later session is still open; "—" only if nothing has logged out.
  const lastLogout = todaySessions
    .map((s) => s.logout_at)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(-1) ?? null;
  const totalMinutes = todaySessions.reduce((sum, s) => sum + (s.duration_minutes ?? 0), 0);

  return {
    attendanceHistory: history,
    todayAttendance: {
      checkIn:     hasToday && firstLogin ? fmtTime(firstLogin) : "—",
      checkOut:    lastLogout ? fmtTime(lastLogout) : "—",
      hoursWorked: hasToday && totalMinutes > 0 ? fmtDuration(totalMinutes) : "—",
      // Attendance-based status: "Present" (Active) when the rider has ≥1 session
      // today, else "Not Present" — NOT the live presence status (which could show
      // "Present" with an empty check-in/out).
      status: hasToday ? "Active" : "Not Present",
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
  dispatch:     "dispatch.settings",
  otp:          "otp.value_based",
  geofence:     "geofence",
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
  // ⚠️ S4 — the WRITE key (otp.value_based.threshold_inr) does NOT round-trip on
  // GET; the value with real data is the runtime key delivery_otp.min_order_value_inr
  // (verified live 2026-06-22). Read OTP from that key first, then fall back.
  const otpRuntime = group("delivery_otp");

  return {
    ...base,
    dispatchEnabled:          bool(dispatch, "enabled", base.dispatchEnabled),
    breachThresholdPct:       num(dispatch, "breach_threshold_pct", base.breachThresholdPct),
    secondBreachThresholdPct: num(dispatch, "second_breach_threshold_pct", base.secondBreachThresholdPct),
    autoAssignTimeoutPct:     num(dispatch, "auto_assignment_timeout", base.autoAssignTimeoutPct),
    otpEnabled:               bool(otp, "enabled", bool(otpRuntime, "enabled", base.otpEnabled)),
    valueBasedOtpAmount:      num(otp, "threshold_inr", num(otpRuntime, "min_order_value_inr", base.valueBasedOtpAmount)),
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
