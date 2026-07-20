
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
  | "Cancelled"
  | "Out for Pickup"
  | "Pickup Completed"
  | "In Store"
  | "On Track"
  | "At Risk";

// Shipment kind, as returned by the backend (`kind`): a forward delivery vs a
// return pickup. Used to badge the row and derive return-specific behaviour.
export type ShipmentKind = "FORWARD" | "RETURN";

export type OrderTab      = "Packing" | "To Assign" | "In Progress" | "Done" | "Return" | "All";
export type RiderShiftTab = "Available" | "Assigned" | "In Route" | "Returning" | "On Break";


export interface DashboardMetrics {
  ordersToday:    number;
  completionPct:  number;
  ordersAtRisk:   number;
  breaches:       number;
  activeRiders:   number;
  idleRiders:     number;
  inactiveRiders: number;
}

export interface TabCounts {
  packing:    number;
  toAssign:   number;
  inProgress: number;
  done:       number;
  return:     number;
  all:        number;
}

export interface RiderTabCounts {
  available: number;
  assigned:  number;
  inRoute:   number;
  returning: number;
  onBreak:   number;
}

export interface OrderItem {
  name:   string;
  qty:    number;
  unit?:  string;
  price?: number;
  image?: string;
  weight?: string;
}

export interface OrderEvent {
  event: string;
  time:  string;
  actor: EventActor;
}

export interface AssignedRider {
  id:    string;
  name:  string;
  phone: string;
}


export interface OrderTransitionInfo {
  currentState:       string;
  allowedTransitions: string[];
}

export interface MaskedCall {
  id:                  string;
  orderId:             string;
  riderId:             string | null;
  customerPhoneMasked: string;
  riderPhoneMasked:    string;
  createdAt:           string;
  expiresAt:           string;
}

export interface SyncFailure {
  id:        string;
  orderId:   string;
  endpoint:  string;
  attempts:  number;
  lastError: string;
  createdAt: string;
}

export interface RiderEvent {
  id:         string;
  type:       string;
  storeId:    string;
  occurredAt: string;
  metadata?:  Record<string, unknown>;
}

export interface StoreAttendanceRow {
  riderId:       string;
  riderCode:     string;
  name:          string;
  present:       boolean;
  firstLoginAt:  string;
  lastLogoutAt:  string;
  workedMinutes: number;
  breakMinutes:  number;
  netMinutes:    number;
}


export interface StoreCapacity {
  storeId:                 string;
  maxConcurrentDeliveries: number;
  currentActiveCount:      number;
  breachThresholdPct:      number;
  breachTriggeredAt:       string | null;
  autoAllocationEnabled:   boolean;
  lastRebuiltAt:           string | null;
  lastRebuiltBy:           string | null;
}

export interface ConfigVersion {
  id:          string;
  configKey:   string;
  configValue: unknown;
  scope:       string | null;
  storeId:     string | null;
  actorUserId: string | null;
  isCurrent:   boolean;
  changedAt:   string;
}

export interface ReasonCode {
  slug:       string;
  label:      string;
  category:   string;
  isActive:   boolean;
  createdAt?: string;
  updatedAt?: string;
}


export interface PromiseEvent {
  id:              string;
  orderId:         string;
  fulfillmentId:   string | null;
  storeId:         string;
  eventType:       string;
  priorEta:        string;
  newEta:          string;
  breachIndicator: boolean;
  occurredAt:      string;
  metadata?:       Record<string, unknown>;
}

export interface DispatchAuditRow {
  id:          string;
  storeId:     string;
  orderId:     string;
  actorUserId: string | null;
  action:      string;
  occurredAt:  string;
}

export interface OverrideFrequencyRow {
  action: string;
  count:  number;
}

export interface FailedDeliveryRow {
  id:        string;
  orderId:   string;
  storeId:   string;
  state:     string;
  failedAt:  string | null;
  rtoAt:     string | null;
  updatedAt: string;
}

export interface Order {
  id:               string;
  shipmentId?:      string;
  storeId?:         string;
  deliveryNote?:    string;
  orderUnavailable?: boolean;
  customerName:     string;
  customerPhone:    string;
  orderTime:        string;
  merchant:         string;
  deliverySlot:     string;
  deliveryAddress:  string;
  fullAddress:      string;
  deliveryLat?:     number | null;
  deliveryLng?:     number | null;
  isReturn?:        boolean;
  kind?:            ShipmentKind;
  eta:              string;
  delayMinutes:     number;
  orderValue:       number;
  totalWeight:      string;
  deliveryOtp:      string | null;
  dispatchClass:    DispatchClass;
  monitoringStatus: MonitoringStatus;
  monitoringKnown?: boolean;
  rider:            AssignedRider | null;
  payment:          { type: PaymentType; amount: number };
  // Raw backend state enum (e.g. PACKED, RETURN_APPROVED) — used for filtering.
  state?:           string;
  // Internal display status derived from `state` — used for colour + lifecycle
  // logic (assignability, CTA gating). Kept for logic; NOT the display text.
  status:           OrderStatus;
  // Human, kind-aware label from the backend (`status_label`/`statusLabel`).
  // Render THIS in the status column. Falls back to `status` when absent.
  statusLabel?:     string;
  items:            OrderItem[];
  timeline:         OrderEvent[];
}

export interface ShiftRider {
  id:       string;
  name:     string;
  phone:    string;
  initials: string;
  load?:    number | null;
  eta?:     string;
}

export interface EligibleRider {
  id:               string;
  name:             string;
  phone:            string;
  initials:         string;
  idleSinceMinutes: number;
  idleSinceDisplay: string;
}


export interface OrdersResponse {
  orders:     Order[];
  totalCount: number;
  tabCounts:  TabCounts;
}

export interface RidersResponse {
  riders:     ShiftRider[];
  totalCount: number;
  tabCounts:  RiderTabCounts;
  sections?:  { available: ShiftRider[]; assigned: ShiftRider[]; inRoute: ShiftRider[]; returning: ShiftRider[]; onBreak: ShiftRider[] };
}

export interface RosterResponse {
  rows:       RiderRow[];
  totalCount: number;
}

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; code: string; status: number; message: string };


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
  storeId:        string;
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


export type RiderPresenceStatus = "Active" | "Inactive" | "Not Present";
export type KycStatus           = "Verified" | "Pending" | "Rejected";

export interface RiderRow {
  id:             string;
  name:           string;
  phone:          string;
  warehouse:      string;
  lastPresentOn:  string;
  lastPresentDay: string;
  kycStatus:      KycStatus;
  currentStatus:  RiderPresenceStatus;
  punchIn:        string;
  punchOut:       string;
}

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

export interface RiderRosterMetrics {
  totalRiders:  number;
  onboarded:    number;
  pending:      number;
  presentToday: number;
  active:       number;
}


export interface RiderCurrentOrder {
  orderId:  string;
  deliveryNote?: string;
  location: string;
  date:     string;
  dateDay:  string;
  status:   OrderStatus;
  statusLabel?: string;
  kind?:    ShipmentKind;
  monitoringStatus: MonitoringStatus;
  monitoringKnown:  boolean;
}

export interface RiderAttendanceRecord {
  sessionId:    string;
  date:         string;
  dateDay:      string;
  checkInIso:   string;
  checkOutIso:  string;
  checkIn:      string;
  checkOut:     string;
  hoursWorked:  string;
  breakTime:    string;
  inactiveTime: string;
  manualMark:   boolean;
  reason:       string;
}

export interface SuspensionEvent {
  id:          string;
  action:      "SUSPENDED" | "REINSTATED";
  reason:      string | null;
  actorUserId: string;
  createdAt:   string;
}

export interface RiderDetail {
  id:               string;
  uuid?:            string;
  email?:       string;
  kycStatus?:   KycStatus;
  suspended?:   boolean;
  suspendedAt?: string | null;
  name:             string;
  initials:         string;
  phone:            string;
  status:           RiderPresenceStatus;
  rating:           number;
  totalDeliveries:  number;
  todaysDeliveries: number;
  vehicleType:      string;
  registration:    string;
  pan:              string;
  aadhar:           string;
  accountHolder:    string;
  accountNumber:    string;
  homeStore:        string;
  homeStoreId?:     string;
  brand:            string;
  drivingLicense:   string;
  ifscCode:         string;
  successRate:      number;
  perfTotal:        number;
  perfOnTime:       number;
  perfLate:         number;
  perfFailed:       number;
  todayAttendance: {
    checkIn:     string;
    checkOut:    string;
    hoursWorked: string;
    status:      RiderPresenceStatus;
  };
  currentOrders:    RiderCurrentOrder[];
  attendanceHistory: RiderAttendanceRecord[];
}


export interface DispatchSettings {
  dispatchEnabled:          boolean;
  breachThresholdPct:       number;
  secondBreachThresholdPct: number;
  autoAssignTimeoutPct:     number;
  otpEnabled:               boolean;
  valueBasedOtpAmount:      number;
  geofenceEnabled:          boolean;
  geofenceRadiusMeters:     number;
}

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


export interface SignInForm {
  email:    string;
  password: string;
}


export interface AttendanceDraft {
  riderId:      string;
  riderName:    string;
  storeId?:     string;
  sessionId?:   string;   // punch id being CORRECTED; absent → mark-present (create)
  punchInTime:  string;
  punchOutTime: string;
  reason:       string;
}

export const ATTENDANCE_REASON_MAX = 240;


export interface LogEntry {
  id:        string;
  orderId:   string;
  actor:     string;
  riderName: string;
  reason?:   string;
  timestamp: string;
  status:    OrderStatus;
}
