// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — the single public data API for the whole app.
//
// Every page/component imports its data functions from HERE (never from
// dashboard-mock directly). Each function has one shape:
//
//     export async function getX(args) {
//       if (USE_MOCK) return mock.fetchX(args);          // local mock data
//       return apiRequest<T>(ENDPOINTS.x, { ... });      // real backend call
//     }
//
// To integrate the backend: set NEXT_PUBLIC_API_BASE_URL (+ optionally
// NEXT_PUBLIC_USE_MOCK=false) in .env.local. The `USE_MOCK` branch falls away and
// every page is wired to the live endpoints below — no component changes.
// Each real call is pre-written and typed; verify your backend returns the shapes
// in src/types/dashboard.ts and adjust ENDPOINTS (src/lib/api/endpoints.ts) if
// your routes differ.
// ─────────────────────────────────────────────────────────────────────────────

import { apiRequest, buildQuery, USE_MOCK } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import * as mock from "@/lib/dashboard-mock";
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
  SignInForm,
} from "@/types/dashboard";

// ─── Deliveries / Express Hub (§5.1) ─────────────────────────────────────────

export async function fetchMetrics(): Promise<DashboardMetrics> {
  if (USE_MOCK) return mock.fetchMetrics();
  return apiRequest<DashboardMetrics>(ENDPOINTS.dashboardMetrics);
}

export async function fetchOrders(filters: OrderFilters): Promise<OrdersResponse> {
  if (USE_MOCK) return mock.fetchOrders(filters);
  return apiRequest<OrdersResponse>(`${ENDPOINTS.orders}${buildQuery({ ...filters })}`);
}

export async function fetchShiftRiders(status: RiderShiftTab): Promise<RidersResponse> {
  if (USE_MOCK) return mock.fetchShiftRiders(status);
  return apiRequest<RidersResponse>(`${ENDPOINTS.riders}${buildQuery({ shiftStatus: status })}`);
}

/** Sidebar online-rider counts (In Store / Busy / Returning). */
export async function fetchRiderShiftCounts(): Promise<RiderTabCounts> {
  if (USE_MOCK) return mock.fetchRiderShiftCounts();
  const res = await apiRequest<RidersResponse>(
    `${ENDPOINTS.riders}${buildQuery({ shiftStatus: "In Store" })}`,
  );
  return res.tabCounts;
}

// ─── Order details + logs (§5.2 / §5.8) ──────────────────────────────────────

export async function fetchOrderById(id: string): Promise<Order | null> {
  if (USE_MOCK) return mock.fetchOrderById(id);
  try {
    return await apiRequest<Order>(ENDPOINTS.orderById(id));
  } catch {
    return null; // 404 / not found → null (callers render notFound()).
  }
}

export async function fetchOrderLogs(orderId: string): Promise<LogEntry[]> {
  if (USE_MOCK) return mock.fetchOrderLogs(orderId);
  return apiRequest<LogEntry[]>(ENDPOINTS.orderLogs(orderId));
}

export async function reassignOrderRider(
  orderId: string,
  riderId: string,
): Promise<{ ok: true }> {
  if (USE_MOCK) return mock.reassignOrderRider(orderId, riderId);
  return apiRequest<{ ok: true }>(ENDPOINTS.orderReassign(orderId), {
    method: "POST",
    body: JSON.stringify({ riderId }),
  });
}

// ─── Riders: eligible, roster, profile (§5.3 / §5.4 / §5.5) ───────────────────

export async function fetchEligibleRiders(): Promise<EligibleRider[]> {
  if (USE_MOCK) return mock.fetchEligibleRiders();
  return apiRequest<EligibleRider[]>(ENDPOINTS.ridersEligible);
}

export async function fetchRiderRosterMetrics(): Promise<RiderRosterMetrics> {
  if (USE_MOCK) return mock.fetchRiderRosterMetrics();
  return apiRequest<RiderRosterMetrics>(ENDPOINTS.riderRosterMetrics);
}

export async function fetchRiderRoster(filters: RiderRosterFilters): Promise<RosterResponse> {
  if (USE_MOCK) return mock.fetchRiderRoster(filters);
  return apiRequest<RosterResponse>(`${ENDPOINTS.riderRoster}${buildQuery({ ...filters })}`);
}

export async function fetchRiderDetail(id: string): Promise<RiderDetail | null> {
  if (USE_MOCK) return mock.fetchRiderDetail(id);
  try {
    return await apiRequest<RiderDetail>(ENDPOINTS.riderById(id));
  } catch {
    return null;
  }
}

export async function submitAttendance(draft: AttendanceDraft): Promise<{ ok: true }> {
  if (USE_MOCK) return mock.submitAttendance(draft);
  return apiRequest<{ ok: true }>(ENDPOINTS.riderAttendance(draft.riderId), {
    method: "PUT",
    body: JSON.stringify(draft),
  });
}

// ─── Settings (§5.7) ──────────────────────────────────────────────────────────

export async function fetchDispatchSettings(): Promise<DispatchSettings> {
  if (USE_MOCK) return mock.fetchDispatchSettings();
  return apiRequest<DispatchSettings>(ENDPOINTS.settings);
}

export async function saveDispatchSettings(settings: DispatchSettings): Promise<{ ok: true }> {
  if (USE_MOCK) return mock.saveDispatchSettings(settings);
  return apiRequest<{ ok: true }>(ENDPOINTS.settings, {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

// ─── Auth (§5.9 — mock-only today) ────────────────────────────────────────────

export async function signIn(form: SignInForm): Promise<{ ok: boolean }> {
  if (USE_MOCK) return mock.signIn(form);
  return apiRequest<{ ok: boolean }>(ENDPOINTS.signIn, {
    method: "POST",
    body: JSON.stringify(form),
  });
}
