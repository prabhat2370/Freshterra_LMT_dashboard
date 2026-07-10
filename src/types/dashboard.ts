// ─── Primitives ───────────────────────────────────────────────────────────────

export type DispatchClass    = "Frozen" | "Chilled" | "Ambient";
export type PaymentType      = "COD" | "Prepaid";
export type MonitoringStatus = "On Time" | "At Risk" | "Breach";
export type EventActor       = "system" | "dispatcher" | "rider";

export type OrderStatus =
  | "To be Packed"
  | "Ready"
  | "Assigned"
  | "Picked"
  | "Out for Delivery"
  | "Reached Delivery"
  | "Delivery in Progress"
  | "Delivered"
  | "Delivery Attempted"
  | "RTO"
  | "RTO Complete"
  | "Out for Pickup"
  | "Pickup Completed"
  | "In Store"
  | "On Track"
  | "At Risk";

export type OrderTab      = "Packing" | "To Assign" | "In Progress" | "Done" | "Return" | "All";
export type RiderShiftTab = "Available" | "Assigned" | "In Route" | "Returning";

// ─── API Response Shapes ──────────────────────────────────────────────────────
// Each interface matches what the backend will return.
// Mock data in src/lib/dashboard-mock.ts uses these exact shapes.

/** GET /api/dashboard/metrics */
export interface DashboardMetrics {
  ordersToday:    number;
  completionPct:  number;  // 0–100
  ordersAtRisk:   number;
  breaches:       number;
  activeRiders:   number;
  idleRiders:     number;
  inactiveRiders: number;
}

/** Counts returned alongside any /api/orders list response */
export interface TabCounts {
  packing:    number;
  toAssign:   number;
  inProgress: number;
  done:       number;
  return:     number;   // ⏳ pending backend: /shipments/summary return count (see docs/backend-gaps.md)
  all:        number;
}

/** Counts returned alongside /api/riders response */
export interface RiderTabCounts {
  available: number;
  assigned:  number;
  inRoute:   number;
  returning: number;
}

/** Item inside an order */
export interface OrderItem {
  name:   string;
  qty:    number;
  unit?:  string;   // "kg", "pcs", etc.
  price?: number;   // per-item total price ₹
  image?: string;   // product thumbnail URL (shipment detail items[].image_url)
  weight?: string;  // per-item weight label, e.g. "500g" (items[].attributes "Weight")
}

/** Single lifecycle event in an order's timeline */
export interface OrderEvent {
  event: string;
  time:  string;
  actor: EventActor;
}

/** Rider currently assigned to an order */
export interface AssignedRider {
  id:    string;
  name:  string;
  phone: string;
}

// ─── Order/Deliveries actions (doc §5.1, §5.6, §5.7, §5.2) ────────────────────

/** GET /admin-lm/shipments/:id/transition — allowed manual transitions (§5.1). */
export interface OrderTransitionInfo {
  currentState:       string;   // raw API state, e.g. "PICKED"
  allowedTransitions: string[]; // raw API states, e.g. ["EN_ROUTE","FAILED","RTO"]
}

/** GET /admin-lm/orders/:id/masked-calls — per-order masked-call audit (§5.6).
 *  Phone numbers are server-redacted to the last 4 digits. */
export interface MaskedCall {
  id:                  string;
  orderId:             string;        // saleor_order_id
  riderId:             string | null;
  customerPhoneMasked: string;
  riderPhoneMasked:    string;
  createdAt:           string;        // display string (IST)
  expiresAt:           string;        // display string (IST)
}

/** GET /admin-dispatch/sync-failures — ERP sync-failure banner rows (§5.7). */
export interface SyncFailure {
  id:        string;
  orderId:   string;   // saleorOrderId
  endpoint:  string;
  attempts:  number;
  lastError: string;
  createdAt: string;   // display string (IST)
}

/** GET /admin-dispatch/riders/:id/events — rider event stream (§5.3).
 *  Login / break / assignment / breach events, newest first. */
export interface RiderEvent {
  id:         string;
  type:       string;                     // event_type, e.g. "LOGIN", "BREAK_START"
  storeId:    string;
  occurredAt: string;                     // display string (IST)
  metadata?:  Record<string, unknown>;    // freeform per event_type
}

/** GET /admin-dispatch/stores/:id/attendance — per-store attendance rollup (§5.3). */
export interface StoreAttendanceRow {
  riderId:       string;
  riderCode:     string;
  name:          string;
  present:       boolean;
  firstLoginAt:  string;   // display time (IST)
  lastLogoutAt:  string;   // display time (IST)
  workedMinutes: number;
  breakMinutes:  number;
  netMinutes:    number;
}

// ─── Settings reads (doc §5.9) ───────────────────────────────────────────────

/** GET /admin-dispatch/capacity-table — one row per store (§5.9). */
export interface StoreCapacity {
  storeId:                 string;
  maxConcurrentDeliveries: number;
  currentActiveCount:      number;
  breachThresholdPct:      number;
  breachTriggeredAt:       string | null;  // display (IST) or null
  autoAllocationEnabled:   boolean;
  lastRebuiltAt:           string | null;  // display (IST) or null
  lastRebuiltBy:           string | null;
}

/** GET /admin-dispatch/config[/:key/history] — one config version row (§5.9). */
export interface ConfigVersion {
  id:          string;
  configKey:   string;
  configValue: unknown;
  scope:       string | null;
  storeId:     string | null;
  actorUserId: string | null;
  isCurrent:   boolean;
  changedAt:   string;   // display (IST)
}

/** GET /admin-lm/reason-codes — one reason code (§5.9). */
export interface ReasonCode {
  slug:       string;
  label:      string;
  category:   string;    // "assignment_override" | "rto" | "failure"
  isActive:   boolean;
  createdAt?: string;    // display (IST)
  updatedAt?: string;    // display (IST)
}

// ─── Promise / audit / reports (doc §5.6, §5.8) ──────────────────────────────

/** GET /admin-dispatch/promise-events|orders/:id/promise-history — ETA change
 *  log row (§5.6). breachIndicator type is unconfirmed by the doc → coerced bool. */
export interface PromiseEvent {
  id:              string;
  orderId:         string;        // saleorOrderId
  fulfillmentId:   string | null;
  storeId:         string;
  eventType:       string;
  priorEta:        string;        // display (IST) or "—"
  newEta:          string;        // display (IST) or "—"
  breachIndicator: boolean;
  occurredAt:      string;        // display (IST)
  metadata?:       Record<string, unknown>;
}

/** GET /admin-lm/stores/:id/dispatch-audit — audit row (§5.6). */
export interface DispatchAuditRow {
  id:          string;
  storeId:     string;
  orderId:     string;            // saleorOrderId
  actorUserId: string | null;
  action:      string;
  occurredAt:  string;            // display (IST)
}

/** GET /admin-dispatch/reports/override-frequency — aggregated row (§5.8). */
export interface OverrideFrequencyRow {
  action: string;
  count:  number;                 // from _count._all
}

/** GET /admin-dispatch/reports/failed-delivery — failed/RTO shipment row (§5.8). */
export interface FailedDeliveryRow {
  id:        string;
  orderId:   string;              // saleorOrderId
  storeId:   string;
  state:     string;              // "FAILED" | "RTO"
  failedAt:  string | null;       // display (IST)
  rtoAt:     string | null;       // display (IST)
  updatedAt: string;              // display (IST)
}

/** GET /api/orders  →  Order[] */
export interface Order {
  id:               string;   // display id = saleor_order_id (row key + title)
  shipmentId?:      string;   // last-mile shipment/fulfillment id — detail/logs/action routes key on THIS, not id
  storeId?:         string;   // owning store CODE — scopes the assign eligible-riders fetch (§5.3)
  deliveryNote?:    string;   // ERP DN code (unified detail) — shown as "DN …" title
  orderUnavailable?: boolean; // unified detail: order-service hop failed (timeline still present)
  customerName:     string;
  customerPhone:    string;   // customer's contact number (Order details "Number:")
  orderTime:        string;   // display string "16 Jul, 09:03 PM"
  merchant:         string;   // store/merchant name shown in the header meta ("Fresh Mart")
  deliverySlot:     string;   // delivery slot shown in the header meta ("16 Jul, 09:30–10:00 PM")
  deliveryAddress:  string;   // truncated, for table row
  fullAddress:      string;   // full, for detail panel
  deliveryLat?:     number | null; // O1 — delivery geocode (null if not geocoded)
  deliveryLng?:     number | null; // O1 — delivery geocode
  isReturn?:        boolean;  // O2 — return shipment (gates the return-OTP control)
  eta:              string;   // original_promise_eta display string
  delayMinutes:     number;   // current delay vs promise (min); drives the monitoring banner copy
  orderValue:       number;   // ₹
  totalWeight:      string;   // display string for order total weight ("10 kgs")
  deliveryOtp:      string | null; // 4-digit delivery OTP, or null if not yet generated
  dispatchClass:    DispatchClass;
  monitoringStatus: MonitoringStatus;
  // Board only (gap #4): false when the backend sent no sla_status → the Timelines
  // column renders "—" instead of implying "On Track". Undefined on the detail path.
  monitoringKnown?: boolean;
  rider:            AssignedRider | null;
  payment:          { type: PaymentType; amount: number };
  status:           OrderStatus;
  items:            OrderItem[];
  timeline:         OrderEvent[];
}

/** GET /api/riders?shiftStatus=In+Store  →  ShiftRider[] */
export interface ShiftRider {
  id:       string;
  name:     string;
  phone:    string;
  initials: string;
  load?:    number | null;   // active order count — Busy tab only
  eta?:     string;          // expected return time — Busy tab only
}

/** GET /api/riders/eligible  →  EligibleRider[] */
export interface EligibleRider {
  id:               string;
  name:             string;
  phone:            string;
  initials:         string;
  idleSinceMinutes: number;
  idleSinceDisplay: string;  // e.g. "12 min"
}

// ─── Service response envelopes ───────────────────────────────────────────────
// The shapes the backend returns from the list endpoints (data + meta). The
// service layer (src/lib/services.ts) returns exactly these.

/** GET /api/orders?{OrderFilters} → paged orders + tab counts. */
export interface OrdersResponse {
  orders:     Order[];
  totalCount: number;
  tabCounts:  TabCounts;
}

/** GET /api/riders?shiftStatus={tab} → shift riders + tab counts. */
export interface RidersResponse {
  riders:     ShiftRider[];
  totalCount: number;
  tabCounts:  RiderTabCounts;
  /** All four tab buckets from the SAME presence fetch, so the client can switch
   *  Available / Assigned / In Route / Returning without a server round-trip (which would
   *  reload the whole Deliveries board, incl. the orders table). Optional: legacy builders
   *  that only resolve the selected tab omit it (the client falls back to `riders`). */
  sections?:  { available: ShiftRider[]; assigned: ShiftRider[]; inRoute: ShiftRider[]; returning: ShiftRider[] };
}

/** GET /api/riders/roster?{RiderRosterFilters} → paged roster rows. */
export interface RosterResponse {
  rows:       RiderRow[];
  totalCount: number;
}

/** Result shape returned by Server Actions. Thrown errors are flattened across
 *  the RPC boundary (the ApiError class/code/status is lost), so mutation actions
 *  catch the ApiError and return this instead — the client branches on `ok` and
 *  still has the code/status to preserve CONFLICT / 403 / etc. handling. */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; code: string; status: number; message: string };

// ─── Filter / Query Params ────────────────────────────────────────────────────
// Becomes URLSearchParams when passed to /api/orders

export interface OrderFilters {
  tab:            OrderTab;
  orderId:        string;
  orderDate:      string;
  address:        string;
  etaDate:        string;
  rider:          string;
  status:         string;
  orderClass:     string;
  paymentSearch:  string;
  timelineStatus: string;
  storeId:        string;   // board-selected store (URL-driven SSR); "" = session/all
  page:           number;
  pageSize:       number;
}

export const DEFAULT_FILTERS: OrderFilters = {
  tab:            "All",
  orderId:        "",
  orderDate:      "",
  address:        "",
  etaDate:        "",
  rider:          "",
  status:         "",
  orderClass:     "",
  paymentSearch:  "",
  timelineStatus: "",
  storeId:        "",
  page:           1,
  pageSize:       20,
};

// ─── Rider management (spec §5.4 / §6) ────────────────────────────────────────
// Additive: pilot screen 5 "Rider management" roster table.

export type RiderPresenceStatus = "Active" | "Inactive" | "Not Present";
export type KycStatus           = "Verified" | "Pending" | "Rejected";

/** GET /api/riders/roster  →  RiderRow[] (Rider management table row) */
export interface RiderRow {
  id:             string;   // e.g. "R-1001"
  name:           string;
  phone:          string;
  warehouse:      string;
  lastPresentOn:  string;   // display "16 Jul 2026 · 09:03 PM"
  lastPresentDay: string;   // IST calendar day of lastPresentOn (YYYY-MM-DD), "" if none — used by the date filter
  kycStatus:      KycStatus;
  currentStatus:  RiderPresenceStatus;
  punchIn:        string;   // display "09:03 AM" or "-"
  punchOut:       string;   // display "17:05 PM" or "-"
}

/** Filters for the Rider management table (→ URLSearchParams on /api/riders/roster) */
export interface RiderRosterFilters {
  rider:      string;
  phone:      string;
  warehouse:  string;
  lastDate:   string;
  onboarding: string;
  status:     string;
  page:       number;
  pageSize:   number;
}

export const DEFAULT_RIDER_FILTERS: RiderRosterFilters = {
  rider:      "",
  phone:      "",
  warehouse:  "",
  lastDate:   "",
  onboarding: "",
  status:     "",
  page:       1,
  pageSize:   20,
};

/** Top-of-page KPI strip on Rider management (spec §5.4, 5 cards) */
export interface RiderRosterMetrics {
  totalRiders:  number;
  onboarded:    number;
  pending:      number;
  presentToday: number;
  active:       number;
}

// ─── Rider detail / Port View (spec §5.5) ─────────────────────────────────────

/** A single current order shown in the rider-detail "Orders" sub-table */
export interface RiderCurrentOrder {
  orderId:  string;
  deliveryNote?: string;   // ERP DN shown in the "Delivery Note" column (same as the board); #XXXX fallback
  location: string;        // delivery address — retained for reference (no longer a column)
  date:     string;
  dateDay:  string;        // IST day (YYYY-MM-DD) of `date`, "" if none — used by the date filter
  status:   OrderStatus;   // "Order Status" column — order lifecycle from backend `state`
  // "Status" column — SLA/monitoring health (On Track / At Risk / Delayed).
  monitoringStatus: MonitoringStatus;
  // false when the backend did not send sla_status → render "—" (mirrors the board).
  monitoringKnown:  boolean;
}

/** A single row in the rider-detail Management "Attendance" sub-table (§5.5). */
export interface RiderAttendanceRecord {
  sessionId:    string;   // A2 — attendance session id (target of the update endpoint)
  date:         string;   // "16 July, 6 PM"
  dateDay:      string;   // IST day (YYYY-MM-DD) of `date`, "" if none — used by the date filter
  checkInIso:   string;   // raw login_at ISO (prefills the edit drawer)
  checkOutIso:  string;   // raw logout_at ISO, "" if open
  checkIn:      string;   // "9:02 AM" or "—"
  checkOut:     string;   // "6:05 PM" or "—"
  hoursWorked:  string;   // "9h 3m" (excluding break) or "—"
  breakTime:    string;   // "15m" or "—"
  inactiveTime: string;   // "15m" or "—"
  manualMark:   boolean;  // manually marked attendance? (rendered Yes/No)
  reason:       string;   // manual-mark reason, or "N/A"
}

/** GET /admin-dispatch/riders/:id/suspension-history — one history row (§5.4).
 *  ✅ VERIFIED 2026-06-12: { id, action, reason, actor_user_id, created_at }. */
export interface SuspensionEvent {
  id:          string;
  action:      "SUSPENDED" | "REINSTATED";
  reason:      string | null;
  actorUserId: string;
  createdAt:   string;   // display (IST)
}

/** GET /api/riders/:id  →  RiderDetail (Port View profile) */
export interface RiderDetail {
  id:               string;   // display code, e.g. "R-1001" / "RDR-AE9AB99EED"
  uuid?:            string;   // backend uuid (API key for qr-session/attendance writes)
  // ✅ Available from support-context (verified 2026-06-12)
  email?:       string;
  kycStatus?:   KycStatus;
  suspended?:   boolean;
  suspendedAt?: string | null;   // display (IST) or null
  name:             string;
  initials:         string;
  phone:            string;
  status:           RiderPresenceStatus;
  rating:           number;   // e.g. 4.8
  totalDeliveries:  number;
  todaysDeliveries: number;
  // Profile field grid
  vehicleType:      string;   // "Two Wheeler"
  registration:    string;    // "KA 01 AB 1234"
  pan:              string;
  aadhar:           string;
  accountHolder:    string;
  accountNumber:    string;
  homeStore:        string;   // §5.5/§5.11 — display NAME, e.g. "FreshTerra Bengaluru Central"
  homeStoreId?:     string;   // home store CODE (e.g. "STORE-BLR-001") — for the "Change Home store" exclude-current filter
  brand:            string;   // §5.5/§5.11 — "Honda"
  drivingLicense:   string;   // §5.5/§5.11 — "KA0120190012345"
  ifscCode:         string;   // §5.5/§5.11 — "SBIN0001234"
  // Top-of-page KPI strip (§5.5 — 3rd card, CORRECTED from 2 cards)
  successRate:      number;   // §5.11 — 98.5 (%)
  // Performance (last 30 days)
  perfTotal:        number;
  perfOnTime:       number;
  perfLate:         number;
  perfFailed:       number;   // §5.5/§5.11 — Performance 4th card (CORRECTED from 3)
  // Right-column "Today's Attendance" card (§5.5/§5.11 — NEW)
  todayAttendance: {
    checkIn:     string;            // "9:02 AM"
    checkOut:    string;            // "—" when none
    hoursWorked: string;            // "5h 30m"
    status:      RiderPresenceStatus;
  };
  currentOrders:    RiderCurrentOrder[];
  // Management "Attendance" sub-table rows (§5.5)
  attendanceHistory: RiderAttendanceRecord[];
}

// ─── Settings (spec §5.7) — NEW ───────────────────────────────────────────────

/** GET /api/settings → DispatchSettings (Settings screen: three toggle-gated sections) */
export interface DispatchSettings {
  dispatchEnabled:          boolean;  // §5.7 Section A toggle
  breachThresholdPct:       number;   // 20  (suffix "%")
  secondBreachThresholdPct: number;   // 40  (suffix "%")
  autoAssignTimeoutPct:     number;   // 40  (suffix "%")
  otpEnabled:               boolean;  // §5.7 Section B toggle
  valueBasedOtpAmount:      number;   // 500 (suffix "₹")
  geofenceEnabled:          boolean;  // §5.7 Section C toggle
  geofenceRadiusMeters:     number;   // 500 (suffix "meters")
}

/**
 * Baseline used to render the Settings form when the role-gated config read isn't
 * available (a dispatcher 403s on /config). These are the documented §5.7 default
 * values — NOT live data; the form overlays whatever live values are readable and
 * the real permission error surfaces only on Save.
 */
export const DEFAULT_DISPATCH_SETTINGS: DispatchSettings = {
  dispatchEnabled:          true,
  breachThresholdPct:       20,
  secondBreachThresholdPct: 40,
  autoAssignTimeoutPct:     40,
  otpEnabled:               true,
  valueBasedOtpAmount:      500,
  geofenceEnabled:          true,
  geofenceRadiusMeters:     500,
};

// ─── Sign in (spec §5.9) — NEW (mock-only, no real auth — §9 Q10) ─────────────

/** Credentials posted from the Sign in form (POST /api/auth/signin) */
export interface SignInForm {
  email:    string;
  password: string;
}

// ─── Update Attendance drawer (spec §5.6) ────────────────────────────────────

/** Draft payload posted from the Update Attendance drawer (PUT /api/riders/:id/attendance) */
export interface AttendanceDraft {
  riderId:      string;
  riderName:    string;
  storeId?:     string;   // rider's store — mark-present requires store_id; the session store is empty for cross-store ops-admin
  punchInTime:  string;   // "" until selected
  punchOutTime: string;
  reason:       string;   // max 240 chars (UI enforces counter)
}

export const ATTENDANCE_REASON_MAX = 240;

// ─── Logs (spec §5.8) ─────────────────────────────────────────────────────────
// OrderEvent above is the compact order-timeline shape; the Logs screen needs a
// richer log entry (actor role, optional reason, badge status, timestamp).

/** GET /api/orders/:id/logs  →  LogEntry[] (Logs vertical timeline).
 *  `status` uses the same OrderStatus lifecycle labels as the Order Timeline so
 *  the two views never drift (e.g. a PICKED transition reads "Picked" in both). */
export interface LogEntry {
  id:        string;
  orderId:   string;
  actor:     string;   // "Pankaj Jain (Store Manager)"
  riderName: string;
  reason?:   string;
  timestamp: string;   // "June 10th, 2026 · 2:30 PM"
  status:    OrderStatus;
}
