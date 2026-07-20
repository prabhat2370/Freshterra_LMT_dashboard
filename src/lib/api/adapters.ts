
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
  ShipmentKind,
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

export function storeAddress(raw: RawStoreListItem): string {
  const parts = [raw.address_line, raw.city, raw.pincode].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : raw.name;
}


export interface RawShipment {
  shipment_id: string;
  saleor_order_id: string;
  store_id: string;
  state: string;
  status_label?: string | null;
  kind?: string | null;
  rider_id: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  customer_name: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: "COD" | "PREPAID" | null;
  cod_amount_inr: number;
  item_total_inr?: number | null;
  delivery_note?: string | null;
  erp_delivery_note?: string | null;
  dispatch_class?: string | null;
  sla_end_at?: string | null;
  sla_status?: string | null;
  shipments_in_batch?: number;
  assigned_at: string | null;
  picked_at: string | null;
  en_route_at: string | null;
  delivered_at: string | null;
  failed_at: string | null;
  rto_at: string | null;
  created_at: string;
}

export interface RawShipmentsPage {
  items?: RawShipment[];
  total?: number;
  page?: number;
  page_size?: number;
  tab?: string;
}

export interface RawRider {
  id: string;
  rider_code: string;
  full_name: string;
  phone: string;
  store_id: string;
  status: string;
  kyc_status: string;
  active_shipments_count: number;
  last_location_at: string | null;
  punch_in?: string | null;
  punch_out?: string | null;
  suspended: boolean;
}

export interface RawRidersPage {
  items?: RawRider[];
  total?: number;
  page?: number;
  pageSize?: number;
}

export interface RawAvailableRider {
  rider_id?: string;
  id?: string;
  rider_code?: string;
  full_name?: string | null;
  name?: string | null;
  phone?: string | null;
  store_id?: string;
  status?: string;
  active_shipments?: number;
  active_shipments_count?: number;
  in_store_since?: string | null;
  last_known_lat?: number | null;
  last_known_lng?: number | null;
  last_seen_at?: string | null;
}

export interface RawTimelineItem {
  kind: "transition" | "evidence" | "delivery_proof";
  at: string;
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

export interface RawStoreSummary {
  store_id: string;
  date: string;
  shipments?: { created?: number; delivered?: number; completion_rate?: number | null } | null;
  riders?: { total?: number; present?: number; active?: number; onboarded?: number } | null;
}

export interface RawRiderStats {
  rider_id: string;
  window_days?: number;
  delivered?: number;
  today_deliveries?: number;
  failed?: number;
  rto?: number;
  total_terminal?: number;
  success_rate?: number | null;
  on_time?: number;
  late?: number;
  on_time_rate?: number | null;
  measured_against_sla?: number;
  rating?: number | null;
  ratings_count?: number;
}

interface RawMoney { amount: number; currency?: string }
export interface RawShipmentDetailOrderItem {
  image_url?: string | null;
  product_name?: string;
  variant_name?: string | null;
  qty?: number;
  unit_price?: RawMoney | null;
  line_total?: RawMoney | null;
  attributes?: { name?: string; value?: string }[];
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
  // Backend sends `statusLabel` (camelCase) on the detail object per the API
  // contract; `status_label` kept as a defensive alias. Both are optional
  // because the detail endpoint may not carry them yet (staging lag).
  statusLabel?: string | null;
  status_label?: string | null;
  kind?: string | null;
  rider_id: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  order_number?: string | null;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  sla_end_at?: string | null;
  timeline: RawTimelineItem[];
  order?: RawShipmentDetailOrder | null;
  order_unavailable?: boolean;
  monitoring_status?: string | null;
  delay_seconds?: number | null;
  original_promise_eta?: string | null;
  updated_promise_eta?: string | null;
  is_return?: boolean | null;
  shipment_type?: string | null;
}

export interface RawRiderShipment {
  shipment_id: string;
  saleor_order_id: string;
  delivery_note?: string | null;
  erp_delivery_note?: string;
  state: string;
  status_label?: string | null;
  kind?: string | null;
  store_id: string;
  delivery_address_line1: string;
  delivery_address_pincode: string;
  payment_mode: string;
  cod_amount_inr: number;
  created_at: string;
  assigned_at: string | null;
  delivered_at: string | null;
  sla_status?: string | null;
}

export interface RawRiderShipments {
  rider_id: string;
  items: RawRiderShipment[];
  page: number;
  pageSize: number;
  total: number;
}

export interface RawSupportContextRider {
  id: string;
  riderCode: string;
  saleorCustomerId: string;
  phone: string;
  fullName: string;
  storeId: string;
  email: string;
  emailVerifiedAt: string | null;
  kycStatus: string;
  status: string;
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
  vehicle?: {
    vehicle_type?: string | null;
    vehicle_brand?: string | null;
    vehicle_number?: string | null;
  } | null;
  documents?: RawSupportContextDoc[];
}
export interface RawSupportContext {
  rider: RawSupportContextRider;
  events: unknown[];
  profile?: RawSupportContextProfile | null;
}

export interface RawAttendanceSession {
  id: string;
  punch_in_at?: string | null;
  punch_out_at?: string | null;
  login_at?: string | null;
  logout_at?: string | null;
  duration_minutes: number | null;
  break_minutes?: number;
  inactive_minutes?: number;
  is_manual_mark?: boolean;
  reason?: string | null;
}

export interface RawAttendanceBreak {
  id?: string;
  reason?: string;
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

export interface RawPresenceRider {
  rider_id: string;
  rider_code: string;
  full_name: string;
  phone: string;
  status: string;
  active_shipments: number;
  in_store_since: string | null;
  last_location_at: string | null;
  last_known_lat: number | null;
  last_known_lng: number | null;
  next_eta: string | null;
}

export interface RawPresencePage {
  store_id: string;
  capacity: {
    max_concurrent_deliveries?: number;
    current_active_count?: number;
    breach_threshold_pct?: number;
    breach_triggered_at?: string | null;
    auto_allocation_enabled?: boolean;
  } | null;
  counts: {
    available?: number;
    assigned?: number;
    in_store?: number;
    out_for_delivery?: number;
    returning?: number;
    on_break?: number;
    location_issue?: number;
    other?: number;
  };
  sections: {
    available?: RawPresenceRider[];
    assigned?: RawPresenceRider[];
    in_store?: RawPresenceRider[];
    out_for_delivery?: RawPresenceRider[];
    returning?: RawPresenceRider[];
    on_break?: RawPresenceRider[];
    location_issue?: RawPresenceRider[];
    other?: RawPresenceRider[];
  };
}


// Maps the raw backend state enum to the internal display status. This is used
// for COLOUR and lifecycle LOGIC (assignability, CTA gating) — NOT for the
// status text shown to users, which now comes from the backend `status_label`.
// `state` is the same for a forward delivery and a return pickup (the label
// differs by kind), so colours are keyed on state and shared across kinds.
const ORDER_STATUS_MAP: Record<string, OrderStatus> = {
  created:                    "To be Packed",
  awaiting_pack_confirm:      "To be Packed",
  packing_started:            "To be Packed",
  pending_manual_assignment:  "Ready",
  packed:                     "Ready",
  // A return awaiting a rider (RETURN_APPROVED) sits in the to-assign queue and
  // must be assignable, so it maps to "Ready" like a packed forward order.
  return_approved:            "Ready",
  assigned:                   "Assigned",
  picked:                     "Picked",
  out_for_delivery:           "Out for Delivery",
  rider_reached:              "Reached Delivery",
  delivered:                  "Delivered",
  failed:                     "Delivery Attempted",
  rto:                        "RTO",
  rto_complete:               "RTO Complete",
  return_received:            "RTO Complete",
  cancelled:                  "Cancelled",
  out_for_pickup:             "Out for Pickup",
  pickup_completed:           "Pickup Completed",
};

// Normalises the backend `kind` (FORWARD/RETURN). When absent (e.g. the detail
// endpoint may omit it), falls back to the `is_return` flag.
function adaptKind(rawKind: string | null | undefined, isReturn: boolean): ShipmentKind {
  const k = (rawKind ?? "").toUpperCase();
  if (k === "RETURN") return "RETURN";
  if (k === "FORWARD") return "FORWARD";
  return isReturn ? "RETURN" : "FORWARD";
}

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

const KYC_STATUS_MAP: Record<string, KycStatus> = {
  pending:  "Pending",
  approved: "Verified",
  rejected: "Rejected",
  verified: "Verified",
};

const PRESENCE_STATUS_MAP: Record<string, RiderPresenceStatus> = {
  available:              "Active",
  available_in_store:     "Active",
  available_outside_store:"Active",
  on_shipment:            "Active",
  on_break:               "Inactive",
  location_unknown:       "Inactive",
  offline:                "Not Present",
  not_present:            "Not Present",
};

const DISPATCH_CLASS_MAP: Record<string, DispatchClass> = {
  frozen:  "Frozen",
  chilled: "Chilled",
  ambient: "Ambient",
};
function adaptDispatchClass(raw: string | null | undefined): DispatchClass {
  return DISPATCH_CLASS_MAP[(raw ?? "").toLowerCase()] ?? "Ambient";
}

function adaptSlaStatus(raw: string | null | undefined): MonitoringStatus {
  const s = (raw ?? "").toUpperCase();
  // Keep in step with resolveMonitoringStatus (detail adapter): a "Delayed"
  // timeline is any breached SLA state, so DELAYED/CRITICAL count as Breach too.
  // Otherwise the list undercounts and the Breaches KPI drifts below the true
  // total of delayed orders.
  if (s === "BREACHED" || s === "BREACH" || s === "DELAYED" || s === "CRITICAL") return "Breach";
  if (s === "AT_RISK")                    return "At Risk";
  return "On Time";
}

export const ORDER_TAB_API: Record<string, string> = {
  "Packing":     "packing",
  "To Assign":   "to-assign",
  "In Progress": "in-progress",
  "Done":        "done",
  "Return":      "returns",
  "All":         "all",
};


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

function istDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: IST });
}


export function adaptShipment(raw: RawShipment): Order {
  const addr = [raw.delivery_address_line1, raw.delivery_address_pincode]
    .filter(Boolean)
    .join(" ");
  const kind = adaptKind(raw.kind, false);
  const status = mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed");
  return {
    id:              raw.saleor_order_id,
    shipmentId:      raw.shipment_id,
    deliveryNote:    raw.delivery_note ?? raw.erp_delivery_note ?? undefined,
    customerName:    raw.customer_name ?? "",
    orderTime:       fmtDateTime(raw.created_at),
    deliveryAddress: addr,
    fullAddress:     addr,
    orderValue:      raw.item_total_inr ?? raw.cod_amount_inr ?? 0,
    state:           raw.state,
    status,
    // Display the backend's kind-aware label; fall back to the state-mapped
    // status so the column is never blank if the label is missing.
    statusLabel:     raw.status_label ?? status,
    kind,
    isReturn:        kind === "RETURN",
    payment: {
      type:   raw.payment_mode === "PREPAID" ? "Prepaid" : "COD",
      amount: raw.payment_mode === "PREPAID" ? (raw.item_total_inr ?? 0) : (raw.cod_amount_inr ?? 0),
    },
    rider: raw.rider_id
      ? { id: raw.rider_id, name: raw.rider_name || raw.rider_id, phone: raw.rider_phone ?? "" }
      : null,

    eta:              raw.sla_end_at ? fmtDateTime(raw.sla_end_at)
                    : raw.delivered_at ? fmtDateTime(raw.delivered_at) : "—",

    customerPhone:    "",
    merchant:         "",
    deliverySlot:     "",
    delayMinutes:     0,
    totalWeight:      "",
    deliveryOtp:      null,
    dispatchClass:    adaptDispatchClass(raw.dispatch_class),
    monitoringStatus: adaptSlaStatus(raw.sla_status),
    monitoringKnown:  raw.sla_status != null && raw.sla_status !== "",
    items:            [],
    timeline:         [],
  };
}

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


const TERMINAL_STATES = new Set(["DELIVERED", "FAILED", "RTO", "RTO_COMPLETE"]);

const RETURN_STATES = new Set([
  "OUT_FOR_PICKUP", "PICKUP_COMPLETED", "RETURN_INITIATED", "RETURN_OUT_FOR_PICKUP",
]);

function resolveMonitoringStatus(raw: RawShipmentDetail): MonitoringStatus {
  const ms = (raw.monitoring_status ?? "").toUpperCase();
  if (ms === "BREACH" || ms === "BREACHED" || ms === "DELAYED" || ms === "CRITICAL") return "Breach";
  if (ms === "AT_RISK")                                           return "At Risk";
  if (ms === "ON_TRACK" || ms === "ON_TIME")                     return "On Time";
  return "On Time";
}

function resolveDelayMinutes(raw: RawShipmentDetail): number {
  if (raw.delay_seconds != null) return Math.max(0, Math.round(raw.delay_seconds / 60));
  if (raw.original_promise_eta && !TERMINAL_STATES.has((raw.state ?? "").toUpperCase())) {
    const diffMs = Date.now() - new Date(raw.original_promise_eta).getTime();
    if (!Number.isNaN(diffMs) && diffMs > 0) return Math.round(diffMs / 60_000);
  }
  return 0;
}

function resolveEta(raw: RawShipmentDetail, eddText: string | null | undefined): string {
  const isoEta = raw.updated_promise_eta ?? raw.original_promise_eta;
  if (isoEta) return fmtDateTime(isoEta);
  return eddText ?? "";
}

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
  const totalWeight = sumItemWeights(items);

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

  const riderName = raw.rider_name || o?.rider?.name || raw.rider_id || "";
  const riderPhone = raw.rider_phone || o?.rider?.phone || "";
  const rider = raw.rider_id || o?.rider?.id || raw.rider_name
    ? { id: o?.rider?.id ?? raw.rider_id ?? "", name: riderName, phone: riderPhone }
    : null;

  const isReturn = raw.is_return === true
    || (raw.state ?? "").toUpperCase() === "RTO"
    || (raw.state ?? "").toUpperCase() === "FAILED"
    || RETURN_STATES.has((raw.state ?? "").toUpperCase());
  const status = mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed");
  const kind = adaptKind(raw.kind, isReturn);

  return {
    id:              raw.saleor_order_id,
    shipmentId:      raw.shipment_id,
    storeId:         raw.store_id ?? undefined,
    deliveryNote:    o?.delivery_note ?? undefined,
    orderUnavailable: raw.order_unavailable ?? !o,
    customerName:    raw.customer_name || dd?.name || "",
    customerPhone:   raw.customer_phone || dd?.phone || "",
    orderTime:       "",
    merchant:        "",
    deliverySlot:    o?.edd_text || (raw.sla_end_at ? fmtDateTime(raw.sla_end_at) : ""),
    deliveryAddress: dd?.address ?? "",
    fullAddress:     dd?.address ?? "",
    deliveryLat:     raw.delivery_lat ?? null,
    deliveryLng:     raw.delivery_lng ?? null,
    isReturn,
    kind,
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
    state:           raw.state,
    status,
    // Prefer the backend label (camelCase per contract, snake_case alias);
    // fall back to the state-mapped status when the detail endpoint omits it.
    statusLabel:     raw.statusLabel ?? raw.status_label ?? status,
    items,
    timeline,
  };
}

const TAB_COUNT_SLOT: Record<string, keyof TabCounts> = {
  packing: "packing", "to-assign": "toAssign", "in-progress": "inProgress",
  done: "done", returns: "return", all: "all",
};

export function adaptShipmentsPage(raw: RawShipmentsPage): OrdersResponse {
  const total = raw.total ?? 0;
  const tabCounts: TabCounts = { packing: 0, toAssign: 0, inProgress: 0, done: 0, return: 0, all: 0 };
  const slot = raw.tab ? TAB_COUNT_SLOT[raw.tab] : undefined;
  if (slot) tabCounts[slot] = total;
  return {
    orders:     (raw.items ?? []).map(adaptShipment),
    totalCount: total,
    tabCounts,
  };
}

export interface RawShipmentsSummary {
  packing?: number;
  to_assign?: number;
  in_progress?: number;
  done?: number;
  returns?: number;
  all?: number;
}

export function adaptShipmentsSummary(raw: RawShipmentsSummary): TabCounts {
  return {
    packing:    raw.packing ?? 0,
    toAssign:   raw.to_assign ?? 0,
    inProgress: raw.in_progress ?? 0,
    done:       raw.done ?? 0,
    return:     raw.returns ?? 0,
    all:        raw.all ?? 0,
  };
}

export function adaptRiderStats(
  raw: RawRiderStats,
): Pick<RiderDetail, "successRate" | "totalDeliveries" | "todaysDeliveries" | "rating" | "perfTotal" | "perfOnTime" | "perfLate" | "perfFailed"> {
  return {
    successRate:     raw.success_rate != null ? Math.round(raw.success_rate * 1000) / 10 : 0,
    totalDeliveries: raw.delivered ?? 0,
    todaysDeliveries: raw.today_deliveries ?? 0,
    rating:          raw.rating != null ? Math.round(raw.rating * 10) / 10 : 0,
    perfTotal:       raw.total_terminal ?? 0,
    perfOnTime:      raw.on_time ?? 0,
    perfLate:        raw.late ?? 0,
    perfFailed:      (raw.failed ?? 0) + (raw.rto ?? 0),
  };
}

export function adaptRiderRow(raw: RawRider): RiderRow {
  return {
    id:            raw.id,
    name:          raw.full_name,
    phone:         raw.phone,
    warehouse:     raw.store_id ?? "",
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
  const since = raw.in_store_since ?? raw.last_seen_at;
  const mins = since
    ? Math.max(0, Math.round((Date.now() - new Date(since).getTime()) / 60_000))
    : 0;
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

export function adaptRiderToShiftRider(raw: RawRider): ShiftRider {
  return {
    id:       raw.id,
    name:     raw.full_name ?? "",
    phone:    raw.phone ?? "",
    initials: initialsFrom(raw.full_name),
    load:     raw.active_shipments_count ?? null,
  };
}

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
  } catch {  }
  return null;
}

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

export function adaptRiderShipment(raw: RawRiderShipment): RiderCurrentOrder {
  const dateIso = raw.delivered_at ?? raw.assigned_at ?? raw.created_at;
  const status = mapStatus(ORDER_STATUS_MAP, raw.state, "To be Packed");
  return {
    orderId:  raw.shipment_id,
    deliveryNote: raw.delivery_note ?? raw.erp_delivery_note ?? undefined,
    location: [raw.delivery_address_line1, raw.delivery_address_pincode]
      .filter(Boolean)
      .join(" "),
    date:     fmtDateTime(dateIso),
    dateDay:  dateIso ? istDay(dateIso) : "",
    status,
    statusLabel: raw.status_label ?? status,
    kind:     adaptKind(raw.kind, false),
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
    eta:      raw.next_eta ? fmtTime(raw.next_eta) : undefined,
  };
}

const PRESENCE_SECTION: Record<RiderShiftTab, keyof RawPresencePage["sections"]> = {
  "Available": "available",
  "Assigned":  "assigned",
  "In Route":  "out_for_delivery",
  "Returning": "returning",
  "On Break":  "on_break",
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
      onBreak:   counts.on_break         ?? 0,
    } satisfies RiderTabCounts,
  };
}

export function adaptPresenceCounts(raw: RawPresencePage): RiderTabCounts {
  const counts = raw.counts ?? {};
  return {
    available: counts.available        ?? 0,
    assigned:  counts.assigned         ?? 0,
    inRoute:   counts.out_for_delivery ?? 0,
    returning: counts.returning        ?? 0,
    onBreak:   counts.on_break         ?? 0,
  };
}

const NO_DATA = "—";

export function adaptSupportContext(raw: RawSupportContext): RiderDetail {
  const r = raw.rider;
  const status = mapStatus(PRESENCE_STATUS_MAP, r.status, "Not Present");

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
    id:          r.riderCode ?? r.id,
    uuid:        r.id,
    name:        r.fullName,
    initials:    initialsFrom(r.fullName),
    phone:       r.phone,
    email:       r.email ?? undefined,
    status,
    kycStatus:   mapStatus(KYC_STATUS_MAP, raw.profile?.kyc_status ?? r.kycStatus, "Pending"),
    suspended:   r.suspendedAt !== null && r.suspendedAt !== undefined,
    suspendedAt: r.suspendedAt ? fmtDateTime(r.suspendedAt) : null,
    homeStore:   r.storeId ?? NO_DATA,

    pan:              field("pan_number"),
    aadhar:           field("aadhaar_number"),
    accountHolder:    field("account_holder_name"),
    accountNumber:    field("account_number"),
    ifscCode:         field("ifsc_code"),
    drivingLicense:   field("dl_number"),
    registration:     raw.profile?.vehicle?.vehicle_number || field("rc_number", "registration_number", "vehicle_registration"),
    vehicleType:      raw.profile?.vehicle?.vehicle_type || field("vehicle_type"),
    brand:            raw.profile?.vehicle?.vehicle_brand || field("vehicle_brand"),

    rating:           0,
    totalDeliveries:  0,
    todaysDeliveries: 0,
    successRate:      0,
    perfTotal:        0,
    perfOnTime:       0,
    perfLate:         0,
    perfFailed:       0,
    todayAttendance: {
      checkIn:     NO_DATA,
      checkOut:    NO_DATA,
      hoursWorked: NO_DATA,
      status,
    },
    currentOrders:     [],
    attendanceHistory: [],
  };
}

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

function punchIn(s: RawAttendanceSession): string | null {
  return s.punch_in_at ?? s.login_at ?? null;
}
function punchOut(s: RawAttendanceSession): string | null {
  return s.punch_out_at ?? s.logout_at ?? null;
}

function adaptAttendanceSession(s: RawAttendanceSession): RiderAttendanceRecord {
  const pin = punchIn(s);
  const pout = punchOut(s);
  return {
    sessionId:    s.id,
    date:         fmtDate(pin),
    dateDay:      pin ? istDay(pin) : "",
    checkInIso:   pin ?? "",
    checkOutIso:  pout ?? "",
    checkIn:      fmtTime(pin),
    checkOut:     fmtTime(pout),
    hoursWorked:  fmtDuration(s.duration_minutes ?? 0),
    breakTime:    s.break_minutes != null ? fmtDuration(s.break_minutes) : "—",
    inactiveTime: s.inactive_minutes != null ? fmtDuration(s.inactive_minutes) : "—",
    manualMark:   s.is_manual_mark ?? false,
    reason:       s.reason ?? "—",
  };
}

export function adaptAttendance(
  raw: RawAttendance,
): Pick<RiderDetail, "attendanceHistory" | "todayAttendance"> {
  const sessions = [...(raw.sessions ?? [])].sort(
    (a, b) => new Date(punchIn(b) ?? 0).getTime() - new Date(punchIn(a) ?? 0).getTime(),
  );
  const history = sessions.map(adaptAttendanceSession);

  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: IST });
  const todaySessions = sessions.filter((s) => {
    const pin = punchIn(s);
    return pin && istDay(pin) === todayKey;
  });
  const hasToday = todaySessions.length > 0;
  const firstLogin = todaySessions
    .map(punchIn)
    .filter((x): x is string => Boolean(x))
    .sort()
    .at(0) ?? null;
  const lastLogout = todaySessions
    .map(punchOut)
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
      status: hasToday ? "Active" : "Not Present",
    },
  };
}


export const SETTINGS_CONFIG_KEYS = {
  dispatch:     "dispatch.settings",
  otp:          "otp.value_based",
  geofence:     "geofence",
} as const;

export interface RawConfigVersion {
  configKey: string;
  configValue: unknown;
  isCurrent?: boolean;
  storeId?: string | null;
  id?: string;
  scope?: string | null;
  actorUserId?: string | null;
  changedAt?: string;
}


export interface RawTransitionInfo {
  shipmentId?: string;
  currentState?: string;
  allowedTransitions?: string[];
}

export function adaptTransitionInfo(raw: RawTransitionInfo): OrderTransitionInfo {
  return {
    currentState:       raw.currentState ?? "",
    allowedTransitions: raw.allowedTransitions ?? [],
  };
}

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


export interface RawSuspensionEvent {
  id:            string;
  action:        string;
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
