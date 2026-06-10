// ─────────────────────────────────────────────────────────────────────────────
// Backend endpoint paths — the single source of truth for routes.
// Edit here if your API uses different paths; nothing else needs to change.
// Paths are relative to NEXT_PUBLIC_API_BASE_URL (see ./client).
// ─────────────────────────────────────────────────────────────────────────────

export const ENDPOINTS = {
  // Deliveries / Express Hub (§5.1)
  dashboardMetrics: "/api/dashboard/metrics",
  orders:           "/api/orders",
  orderById:        (id: string) => `/api/orders/${encodeURIComponent(id)}`,
  orderLogs:        (id: string) => `/api/orders/${encodeURIComponent(id)}/logs`,
  orderReassign:    (id: string) => `/api/orders/${encodeURIComponent(id)}/reassign`,

  // Riders — shift panel, eligible list, roster, profile (§5.1 / §5.4 / §5.5)
  riders:             "/api/riders",
  ridersEligible:     "/api/riders/eligible",
  riderRoster:        "/api/riders/roster",
  riderRosterMetrics: "/api/riders/roster/metrics",
  riderById:          (id: string) => `/api/riders/${encodeURIComponent(id)}`,
  riderAttendance:    (id: string) => `/api/riders/${encodeURIComponent(id)}/attendance`,

  // Settings (§5.7)
  settings: "/api/settings",

  // Auth (§5.9 — mock-only today)
  signIn: "/api/auth/signin",
} as const;
