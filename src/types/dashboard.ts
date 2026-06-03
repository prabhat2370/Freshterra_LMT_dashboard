// ─── Primitives ───────────────────────────────────────────────────────────────

export type DispatchClass    = "Frozen" | "Chilled" | "Ambient";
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
  | "Pickup Completed";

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
  name: string;
  qty:  number;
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
  orderTime:        string;   // display string "16 Jul, 09:03 PM"
  deliveryAddress:  string;   // truncated, for table row
  fullAddress:      string;   // full, for detail panel
  eta:              string;   // original_promise_eta display string
  orderValue:       number;   // ₹
  dispatchClass:    DispatchClass;
  monitoringStatus: MonitoringStatus;
  rider:            AssignedRider | null;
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

// ─── Filter / Query Params ────────────────────────────────────────────────────
// Becomes URLSearchParams when passed to /api/orders

export interface OrderFilters {
  tab:       OrderTab;
  orderId:   string;
  orderDate: string;
  address:   string;
  etaDate:   string;
  rider:     string;
  status:    string;
  page:      number;
  pageSize:  number;
}

export const DEFAULT_FILTERS: OrderFilters = {
  tab:       "All",
  orderId:   "",
  orderDate: "",
  address:   "",
  etaDate:   "",
  rider:     "",
  status:    "",
  page:      1,
  pageSize:  10,
};
