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

export type OrderTab      = "Packing" | "To Assign" | "In Progress" | "Done" | "All";
export type RiderShiftTab = "In Store" | "Busy" | "Returning";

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
  all:        number;
}

/** Counts returned alongside /api/riders response */
export interface RiderTabCounts {
  inStore:   number;
  busy:      number;
  returning: number;
}

/** Item inside an order */
export interface OrderItem {
  name:   string;
  qty:    number;
  unit?:  string;   // "kg", "pcs", etc.
  price?: number;   // per-item total price ₹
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

/** GET /api/orders  →  Order[] */
export interface Order {
  id:               string;   // e.g. "#12456"
  customerName:     string;
  customerPhone:    string;   // customer's contact number (Order details "Number:")
  orderTime:        string;   // display string "16 Jul, 09:03 PM"
  merchant:         string;   // store/merchant name shown in the header meta ("Fresh Mart")
  deliverySlot:     string;   // delivery slot shown in the header meta ("16 Jul, 09:30–10:00 PM")
  deliveryAddress:  string;   // truncated, for table row
  fullAddress:      string;   // full, for detail panel
  eta:              string;   // original_promise_eta display string
  delayMinutes:     number;   // current delay vs promise (min); drives the monitoring banner copy
  orderValue:       number;   // ₹
  totalWeight:      string;   // display string for order total weight ("10 kgs")
  deliveryOtp:      string | null; // 4-digit delivery OTP, or null if not yet generated
  dispatchClass:    DispatchClass;
  monitoringStatus: MonitoringStatus;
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
}

/** GET /api/riders/roster?{RiderRosterFilters} → paged roster rows. */
export interface RosterResponse {
  rows:       RiderRow[];
  totalCount: number;
}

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
  page:           1,
  pageSize:       10,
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
  pageSize:   13, // VISUAL-QA (fix D): default roster page size is 13 (spec §5.4 + design).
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
  location: string;
  date:     string;
  status:   OrderStatus;   // §5.5/§5.11 — Management orders table has a Status Badge column
}

/** A single row in the rider-detail Management "Attendance" sub-table (§5.5). */
export interface RiderAttendanceRecord {
  date:         string;   // "16 July, 6 PM"
  checkIn:      string;   // "9:02 AM" or "—"
  checkOut:     string;   // "6:05 PM" or "—"
  hoursWorked:  string;   // "9h 3m" (excluding break) or "—"
  breakTime:    string;   // "15m" or "—"
  inactiveTime: string;   // "15m" or "—"
  manualMark:   boolean;  // manually marked attendance? (rendered Yes/No)
  reason:       string;   // manual-mark reason, or "N/A"
}

/** GET /api/riders/:id  →  RiderDetail (Port View profile) */
export interface RiderDetail {
  id:               string;   // "R-1001"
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
  homeStore:        string;   // §5.5/§5.11 — "Megamart Store, Jagdeep nagar"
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
  punchInTime:  string;   // "" until selected
  punchOutTime: string;
  reason:       string;   // max 240 chars (UI enforces counter)
}

export const ATTENDANCE_REASON_MAX = 240;

// ─── Logs (spec §5.8) ─────────────────────────────────────────────────────────
// OrderEvent above is the compact order-timeline shape; the Logs screen needs a
// richer log entry (actor role, optional reason, badge status, timestamp).

export type LogStatus =
  | "Order Assigned"
  | "At Risk"
  | "Delivered"
  | "Delivery Attempted"
  | "Delayed";

/** GET /api/orders/:id/logs  →  LogEntry[] (Logs vertical timeline) */
export interface LogEntry {
  id:        string;
  orderId:   string;
  actor:     string;   // "Pankaj Jain (Store Manager)"
  riderName: string;
  reason?:   string;
  timestamp: string;   // "June 10th, 2026 · 2:30 PM"
  status:    LogStatus;
}
