// ─────────────────────────────────────────────────────────────────────────────
// Backend endpoint paths — the single source of truth for routes.
//
// These are the LM-dashboard endpoints from the API doc (§4 screen→API map / §5
// contracts), called through the consumer-bff. Paths are relative to
// NEXT_PUBLIC_API_BASE_URL (= https://api.stage.freshterra.in). Grouped by the
// screen that uses them; section refs (§) point at the doc.
//
// Verified against the live OpenAPI (api.stage.freshterra.in/docs-json). Three
// endpoints in the doc's "2026-06-10" section are NOT on stage yet — marked
// (🆕 not-on-stage); keep them here so wiring is ready when they deploy.
// ─────────────────────────────────────────────────────────────────────────────

export const ENDPOINTS = {
  // ── Auth (§4.1) — auth-service via BFF ──────────────────────────────────────
  authLogin:   "/api/v1/auth/lm/login",     // POST { email, password, deviceId }
  authRefresh: "/api/v1/auth/refresh",       // POST { refreshToken }
  authLogout:  "/api/v1/auth/logout",        // POST

  // ── Store directory ─────────────────────────────────────────────────────────
  storeList: "/api/v1/rider/stores",         // GET ?lat,lng,active — returns { items: [{ store_id, name, address_line, city, state, pincode, … }] }

  // ── Deliveries board (§4.2) ─────────────────────────────────────────────────
  shipments:           "/api/v1/admin-dispatch/shipments",                                    // GET ?tab,store_id,page,page_size,q,delivery_address,rider_id,state,dispatch_class,payment_mode,sla_status,date_from,date_to
  shipmentsSummary:    "/api/v1/admin-dispatch/shipments/summary",                            // GET ?store_id → per-tab counts (D4)
  autoAllocation:      (storeId: string) => `/api/v1/admin-dispatch/auto-allocation/${encodeURIComponent(storeId)}`, // PATCH { enabled }
  storePresence:       (storeId: string) => `/api/v1/admin-dispatch/stores/${encodeURIComponent(storeId)}/presence`,  // GET (riders panel + Load)
  storeSummary:        (storeId: string) => `/api/v1/admin-dispatch/stores/${encodeURIComponent(storeId)}/summary`,   // GET ?date (B1 KPI tiles)
  syncFailures:        "/api/v1/admin-dispatch/sync-failures",                                 // GET
  syncFailureRetry:    (saleorOrderId: string) => `/api/v1/admin-dispatch/sync-failures/${encodeURIComponent(saleorOrderId)}/retry`, // POST
  breachesTier1:       "/api/v1/admin-dispatch/breaches/tier1",                                // GET
  breachesTier2:       "/api/v1/admin-dispatch/breaches/tier2",                                // GET
  breachTier1Dismiss:  (eventId: string) => `/api/v1/admin-dispatch/breaches/tier1/${encodeURIComponent(eventId)}/dismiss`, // POST { note? }
  breachTier2Dismiss:  (eventId: string) => `/api/v1/admin-dispatch/breaches/tier2/${encodeURIComponent(eventId)}/dismiss`, // POST { note? }

  // ── Order details (§4.3) ────────────────────────────────────────────────────
  dispatchQueue:        (storeId: string) => `/api/v1/admin-lm/stores/${encodeURIComponent(storeId)}/dispatch-queue`,        // GET
  shipmentById:         (shipmentId: string) => `/api/v1/admin-dispatch/shipments/${encodeURIComponent(shipmentId)}`,        // GET unified detail (B2; last-mile timeline + order block)
  shipmentLogs:         (shipmentId: string) => `/api/v1/admin-dispatch/shipments/${encodeURIComponent(shipmentId)}/logs`,   // GET (Order Timeline / Detail Log)
  ridersAvailable:      "/api/v1/admin-dispatch/riders/available",                              // GET ?storeId (assign dropdown)
  shipmentAssign:       (shipmentId: string) => `/api/v1/admin-dispatch/shipments/${encodeURIComponent(shipmentId)}/assign`, // POST { rider_id }
  shipmentOverride:     (shipmentId: string) => `/api/v1/admin-dispatch/shipments/${encodeURIComponent(shipmentId)}/override`, // POST { rider_id, reason_code, reason_comment? }
  shipmentTransition:   (id: string) => `/api/v1/admin-lm/shipments/${encodeURIComponent(id)}/transition`,                   // GET allowed / POST { to_state, reason? }
  shipmentDeliveryNote: (shipmentId: string) => `/api/v1/admin-dispatch/shipments/${encodeURIComponent(shipmentId)}/delivery-note`, // POST { note }
  maskedCalls:          (saleorOrderId: string) => `/api/v1/admin-lm/orders/${encodeURIComponent(saleorOrderId)}/masked-calls`, // GET
  shipmentInvoice:      (id: string) => `/api/v1/admin-lm/shipments/${encodeURIComponent(id)}/invoice`,                       // GET → { invoice_url, status, number } (O3)
  shipmentReturnOtp:    (id: string) => `/api/v1/admin-lm/shipments/${encodeURIComponent(id)}/return-otp/generate`,           // POST → { otp } (O2, return shipments only)

  // ── Riders management directory (§4.4) ──────────────────────────────────────
  riders:                 "/api/v1/admin-dispatch/riders",                                      // GET ?store_id,kyc_status,status,q,suspended,page,pageSize[,present_on 🆕]
  riderSuspend:           (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/suspend`,             // POST { reason, note? }
  riderReinstate:         (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/reinstate`,          // POST { note? }
  riderSuspensionHistory: (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/suspension-history`, // GET ?page,pageSize
  riderAssignToStore:     (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/assign-to-store`,    // POST { store_id, reason? }
  riderReturnHome:        (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/return-home`,        // POST
  riderForceReset:        (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/force-reset`,        // POST { reason }
  riderMarkPresent:       (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/mark-present`,       // POST { store_id, reason? } (B11 — session-less geofence check-in)

  // ── User details / rider profile (§4.5) ─────────────────────────────────────
  riderSupportContext: (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/support-context`,       // GET (profile + recent events)
  riderAttendance:     (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/attendance`,            // GET ?from,to,page,page_size[,format=csv]
  riderAttendanceSession: (id: string, sessionId: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/attendance/${encodeURIComponent(sessionId)}`, // PUT { punch_in, punch_out?, reason } (A2)
  riderShipments:      (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/shipments`,             // GET 🆕 not-on-stage (rider order history)
  riderStats:          (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/stats`,                 // GET ?window=30d (B3 perf tiles)
  riderEvents:         (id: string) => `/api/v1/admin-dispatch/riders/${encodeURIComponent(id)}/events`,                // GET ?type,from,to,page,page_size
  storeAttendance:     (storeId: string) => `/api/v1/admin-dispatch/stores/${encodeURIComponent(storeId)}/attendance`,  // GET ?date (rollup)
  qrSessionIssue:      (riderId: string) => `/api/v1/admin-dispatch/qr-sessions/riders/${encodeURIComponent(riderId)}`, // POST { store_id, valid_until? }
  qrSessionConfirm:    (qrToken: string) => `/api/v1/admin-dispatch/qr-sessions/${encodeURIComponent(qrToken)}/confirm`, // POST
  qrSessionOverride:   (qrSessionId: string) => `/api/v1/admin-dispatch/qr-sessions/${encodeURIComponent(qrSessionId)}/override`, // POST { reason } (Mark Attendance)
  riderApproveKyc:     (id: string) => `/api/v1/admin-lm/riders/${encodeURIComponent(id)}/approve-kyc`,                  // POST
  riderKycVerify:      (id: string, docType: string) => `/api/v1/admin-lm/riders/${encodeURIComponent(id)}/kyc/${encodeURIComponent(docType)}/verify`, // POST
  riderKycReject:      (id: string, docType: string) => `/api/v1/admin-lm/riders/${encodeURIComponent(id)}/kyc/${encodeURIComponent(docType)}/reject`, // POST { reason }

  // ── Settings (§4.6) ─────────────────────────────────────────────────────────
  capacityTable:        "/api/v1/admin-dispatch/capacity-table",                                                          // GET
  capacityTableStore:   (storeId: string) => `/api/v1/admin-dispatch/capacity-table/${encodeURIComponent(storeId)}`,      // PATCH { max_concurrent_deliveries?, breach_threshold_pct? }
  capacityTableRebuild: (storeId: string) => `/api/v1/admin-dispatch/capacity-table/${encodeURIComponent(storeId)}/rebuild`, // POST { confirm: "REBUILD" }
  config:               "/api/v1/admin-dispatch/config",                                                                  // GET
  configKey:            (configKey: string) => `/api/v1/admin-dispatch/config/${encodeURIComponent(configKey)}`,          // PATCH { store_id?, config_value }
  configKeyHistory:     (configKey: string) => `/api/v1/admin-dispatch/config/${encodeURIComponent(configKey)}/history`,  // GET
  reasonCodes:          "/api/v1/admin-lm/reason-codes",                                                                  // GET ?category / POST { slug, label, category }

  // ── Shipment timeline / promise / audit (§5.6) ──────────────────────────────
  promiseEvents:       "/api/v1/admin-dispatch/promise-events",                                                          // GET
  orderPromiseHistory: (saleorOrderId: string) => `/api/v1/admin-dispatch/orders/${encodeURIComponent(saleorOrderId)}/promise-history`, // GET
  dispatchAudit:       (storeId: string) => `/api/v1/admin-lm/stores/${encodeURIComponent(storeId)}/dispatch-audit`,     // GET ?page,pageSize

  // ── Reports (§5.8) ──────────────────────────────────────────────────────────
  reportOverrideFrequency: "/api/v1/admin-dispatch/reports/override-frequency", // GET
  reportFailedDelivery:    "/api/v1/admin-dispatch/reports/failed-delivery",    // GET
} as const;
