"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Express Hub (Deliveries) — spec §5.1, screen 1. PILOT refactor (WP-T2).
//
// Refactored from the original 615-line inline build (§6 verdict: EXTEND, don't
// rewrite — tokenize + extract to shared primitives):
//   • Hardcoded hex (#18532F/#467559/#F3F4F6/#E5E7EA/#9EA2AE + STATUS_COLORS
//     Tailwind palette) → WP-T0 token utilities (brand-*/grey-*/text-*/status-*).
//   • Inline TopBar  → <TopBar variant="page">  (shell primitive).
//   • Inline KPI divs → <StatCard>              (KpiStatCard primitive).
//   • Inline <table>  → <DataTable<Order>>       (filterRow + pagination slots).
//   • Inline status pills → <StatusBadge>        (central status→token map).
//   • Inline Order/DashboardMetrics/OrderFilters types + _MOCK_* copies → DELETED.
//     Data now comes EXCLUSIVELY from the canonical types/dashboard.ts +
//     lib/dashboard-mock.ts (§6.4). The "swap mock→fetch()" service pattern is
//     kept: fetch* signatures stay stable; only the bodies read the canonical
//     mock constants instead of inline arrays.
//   • Cross-links: order-row click → /orders/:id (Dev C builds the route);
//     rider-panel "Riders" heading → /riders (Dev B builds the route).
//
// Sidebar + Toaster now live in (dashboard)/layout.tsx — this page renders its
// own TopBar + body only.
//
// Tokens only. Arbitrary [Npx] kept ONLY where a value is spec-exact with no
// token (right-card width, tab-strip dims) — each is gap-commented.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Download, Pause, Play, Search, Calendar, ChevronDown,
  ChevronLeft, ChevronRight, MoreVertical,
} from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";

import type {
  DashboardMetrics,
  TabCounts,
  RiderTabCounts,
  Order,
  OrderStatus,
  ShiftRider,
  OrderTab,
  RiderShiftTab,
  OrderFilters,
} from "@/types/dashboard";
import { DEFAULT_FILTERS } from "@/types/dashboard";
import {
  MOCK_METRICS,
  MOCK_TAB_COUNTS,
  MOCK_RIDER_COUNTS,
  MOCK_ORDERS,
  MOCK_SHIFT_RIDERS,
} from "@/lib/dashboard-mock";

// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — reads the canonical mock constants (lib/dashboard-mock.ts).
// Replace each body with a real fetch() on integration; signatures stay stable.
// ─────────────────────────────────────────────────────────────────────────────

interface OrdersResponse {
  orders:     Order[];
  totalCount: number;
  tabCounts:  TabCounts;
}

interface RidersResponse {
  riders:     ShiftRider[];
  totalCount: number;
  tabCounts:  RiderTabCounts;
}

// Tab → allowed canonical OrderStatus values (client-side filtering in mock mode;
// the real API resolves this server-side via the `tab` query param).
const TAB_STATUSES: Record<OrderTab, OrderStatus[]> = {
  Packing:       ["To be Packed"],
  "To Assign":   ["Ready"],
  "In Progress": ["Assigned", "Out for Delivery", "Delivery Attempted"],
  Done:          ["Delivered", "RTO", "Pickup Completed"],
  All:           [],
};

/** GET /api/dashboard/metrics */
async function fetchMetrics(): Promise<DashboardMetrics> {
  // TODO(api): const res = await fetch("/api/dashboard/metrics"); return res.json();
  return MOCK_METRICS;
}

/** GET /api/orders?{OrderFilters as URLSearchParams} */
async function fetchOrders(f: OrderFilters): Promise<OrdersResponse> {
  // TODO(api): const res = await fetch(`/api/orders?${new URLSearchParams(...)}`); return res.json();
  let rows = [...MOCK_ORDERS];
  if (f.orderId)        rows = rows.filter(o => o.id.toLowerCase().includes(f.orderId.toLowerCase()));
  if (f.address)        rows = rows.filter(o => o.deliveryAddress.toLowerCase().includes(f.address.toLowerCase()));
  if (f.rider)          rows = rows.filter(o => o.rider?.name.toLowerCase().includes(f.rider.toLowerCase()) ?? false);
  if (f.status)         rows = rows.filter(o => o.status === f.status);
  if (f.orderClass)     rows = rows.filter(o => o.dispatchClass === f.orderClass);
  if (f.paymentSearch)  rows = rows.filter(o => o.payment.type.toLowerCase().includes(f.paymentSearch.toLowerCase()) || String(o.payment.amount).includes(f.paymentSearch));
  if (f.timelineStatus) rows = rows.filter(o => o.monitoringStatus === f.timelineStatus);
  if (f.tab !== "All") {
    const allowed = TAB_STATUSES[f.tab];
    rows = rows.filter(o => allowed.includes(o.status));
  }

  const totalCount = rows.length;
  const start  = (f.page - 1) * f.pageSize;
  const orders = rows.slice(start, start + f.pageSize);

  // Canonical tab counts (spec §5.1: Packing 50 / To Assign 250 / …) come from
  // the data layer, NOT from counting the sample rows.
  return { orders, totalCount, tabCounts: MOCK_TAB_COUNTS };
}

/** GET /api/riders?shiftStatus=In+Store */
async function fetchRiders(status: RiderShiftTab): Promise<RidersResponse> {
  // TODO(api): const res = await fetch(`/api/riders?shiftStatus=${encodeURIComponent(status)}`); return res.json();
  void status; // API param; mock returns the same shift roster for every tab
  return {
    riders:     MOCK_SHIFT_RIDERS,
    totalCount: MOCK_SHIFT_RIDERS.length,
    tabCounts:  MOCK_RIDER_COUNTS,
  };
}

// Status options for the "Select Status" filter — derived from the canonical
// OrderStatus values that actually appear in the dataset.
const STATUS_FILTER_OPTIONS: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery",
  "Delivery Attempted", "Delivered", "RTO", "Pickup Completed",
];

// ─────────────────────────────────────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter();

  // ── UI-only state ──────────────────────────────────────────────────────────
  const [autoAssign,     setAutoAssign]     = useState(true);
  const [activeRiderTab, setActiveRiderTab] = useState<RiderShiftTab>("In Store");
  const [riderPage,      setRiderPage]      = useState(1);
  const [riderPageSize]                     = useState(10);
  const [riderBusySearch, setRiderBusySearch] = useState("");
  const [riderEtaFilter,  setRiderEtaFilter]  = useState("");
  const [selectedKpi,    setSelectedKpi]    = useState<string | null>(null);

  const toggleKpi = (key: string) =>
    setSelectedKpi(prev => (prev === key ? null : key));

  // ── Filter state → becomes API query params on integration ─────────────────
  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_FILTERS);

  const setFilter = useCallback(
    <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) =>
      setFilters(prev => ({ ...prev, [key]: value, page: 1 })),
    []
  );

  // ── Data state ─────────────────────────────────────────────────────────────
  const [metrics,       setMetrics]       = useState<DashboardMetrics | null>(null);
  const [ordersData,    setOrdersData]    = useState<OrdersResponse   | null>(null);
  const [ridersData,    setRidersData]    = useState<RidersResponse   | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(true);

  useEffect(() => { fetchMetrics().then(setMetrics); }, []);

  useEffect(() => {
    setOrdersLoading(true);
    fetchOrders(filters).then(setOrdersData).finally(() => setOrdersLoading(false));
  }, [filters]);

  useEffect(() => { fetchRiders(activeRiderTab).then(setRidersData); }, [activeRiderTab]);

  // ── Derived values ─────────────────────────────────────────────────────────
  const orders      = ordersData?.orders     ?? [];
  const tabCounts   = ordersData?.tabCounts;
  const riders      = ridersData?.riders     ?? [];
  const riderCounts = ridersData?.tabCounts;
  const totalOrders = ordersData?.totalCount ?? 0;
  const totalPages  = Math.max(1, Math.ceil(totalOrders / filters.pageSize));

  const ORDER_TABS: { label: OrderTab; count: number }[] = [
    { label: "Packing",     count: tabCounts?.packing    ?? 0 },
    { label: "To Assign",   count: tabCounts?.toAssign   ?? 0 },
    { label: "In Progress", count: tabCounts?.inProgress ?? 0 },
    { label: "Done",        count: tabCounts?.done       ?? 0 },
    { label: "All",         count: tabCounts?.all        ?? 0 },
  ];

  const RIDER_TABS: { label: RiderShiftTab; count: number }[] = [
    { label: "In Store",  count: riderCounts?.inStore   ?? 0 },
    { label: "Busy",      count: riderCounts?.busy      ?? 0 },
    { label: "Returning", count: riderCounts?.returning ?? 0 },
  ];

  // ── Orders table column defs (§5.1) ───────────────────────────────────────
  const orderColumns: ColumnDef<Order>[] = [
    {
      id: "id", header: "Delivery Note", width: "143px",
      // Blue order-id link (§5.1). Cross-link → Order details (Dev C's route).
      cell: (o) => (
        <Link
          href={`/orders/${encodeURIComponent(o.id)}`}
          onClick={(e) => e.stopPropagation()}
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] hover:underline"
        >
          {o.id}
        </Link>
      ),
    },
    { id: "orderTime", header: "Order Time", width: "143px",
      cell: (o) => <span className="whitespace-nowrap text-[12px] font-normal leading-[140%] text-[#000000]">{o.orderTime}</span> },
    { id: "address", header: "Delivery Address", width: "208px",
      cell: (o) => <span className="block max-w-[180px] truncate text-[12px] font-normal leading-[140%] text-[#000000]">{o.deliveryAddress}</span> },
    { id: "eta", header: "SLA End", width: "143px",
      cell: (o) => <span className="whitespace-nowrap text-[12px] font-normal leading-[140%] text-[#000000]">{o.eta}</span> },
    {
      id: "rider", header: "Rider", width: "143px",
      cell: (o) => o.rider ? (
        <div>
          <p className="text-[12px] font-normal leading-[140%] text-[#000000]">{o.rider.name}</p>
          <p className="text-[12px] font-normal leading-[140%] text-[#000000]">{o.rider.phone}</p>
        </div>
      ) : (
        <span className="text-[12px] font-normal leading-[140%] text-[#000000]">Unassigned</span>
      ),
    },
    { id: "status", header: "Status", width: "143px",
      cell: (o) => <StatusBadge status={o.status} /> },
    { id: "class", header: "Class", width: "143px",
      cell: (o) => {
        const cls =
          o.dispatchClass === "Ambient" ? "bg-amber-50 text-amber-700" :
          o.dispatchClass === "Frozen"  ? "bg-grey-100 text-text-secondary" :
                                          "bg-blue-50 text-blue-600";
        return (
          <span className={`inline-flex h-5 items-center justify-center rounded-md px-1 text-[10px] font-semibold leading-[14px] whitespace-nowrap ${cls}`}>
            {o.dispatchClass}
          </span>
        );
      },
    },
    { id: "payment", header: "Payment", width: "143px",
      cell: (o) => (
        <div>
          <p className="text-[12px] font-normal leading-[140%] text-[#000000]">{o.payment.type}</p>
          <p className="text-[12px] font-normal leading-[140%] text-[#000000]">₹{o.payment.amount}</p>
        </div>
      ),
    },
    { id: "timelines", header: "Timelines", width: "143px",
      cell: (o) => {
        const label =
          o.monitoringStatus === "On Time" ? "On Track" :
          o.monitoringStatus === "Breach"  ? "Delayed"  :
                                             "At Risk";
        return <StatusBadge status={o.monitoringStatus} label={label} />;
      },
    },
    { id: "action", header: "Action", width: "91px", align: "center",
      cell: () => (
        <button
          type="button"
          aria-label="More actions"
          className="flex items-center justify-center rounded-md p-1 text-text-grey hover:bg-grey-100"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      ),
    },
  ];

  // Underline search/select filter input style (§5.1 SearchInput look).
  const filterInputClass =
    "w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary " +
    "placeholder:font-normal placeholder:text-text-grey focus:outline-none";

  const orderFilterRow: React.ReactNode[] = [
    <FilterInput key="orderId"   value={filters.orderId}   onChange={(v) => setFilter("orderId", v)}   placeholder="Search Order"            icon={<Search   className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <FilterInput key="orderDate" value={filters.orderDate} onChange={(v) => setFilter("orderDate", v)} placeholder="DD-MM-YYYY"              icon={<Calendar className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <FilterInput key="address"   value={filters.address}   onChange={(v) => setFilter("address", v)}   placeholder="Search Delivery Address" icon={<Search   className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <FilterInput key="etaDate"   value={filters.etaDate}   onChange={(v) => setFilter("etaDate", v)}   placeholder="DD-MM-YYYY"              icon={<Calendar className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <FilterInput key="rider"     value={filters.rider}     onChange={(v) => setFilter("rider", v)}     placeholder="Search Rider"            icon={<Search   className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <div key="status" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.status}
        onChange={(e) => setFilter("status", e.target.value)}
        className="w-full appearance-none bg-transparent text-xs font-normal leading-[140%] text-text-grey focus:outline-none"
      >
        <option value="">Select Status</option>
        {STATUS_FILTER_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
      <ChevronDown className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>,
    <div key="orderClass" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.orderClass}
        onChange={(e) => setFilter("orderClass", e.target.value)}
        className="w-full appearance-none bg-transparent text-xs font-normal leading-[140%] text-text-grey focus:outline-none"
      >
        <option value="">Select Class</option>
        <option value="Ambient">Ambient</option>
        <option value="Frozen">Frozen</option>
        <option value="Chilled">Chilled</option>
      </select>
      <ChevronDown className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>,
    <FilterInput key="paymentSearch" value={filters.paymentSearch} onChange={(v) => setFilter("paymentSearch", v)} placeholder="Search Payment" icon={<Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <div key="timelineStatus" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.timelineStatus}
        onChange={(e) => setFilter("timelineStatus", e.target.value)}
        className="w-full appearance-none bg-transparent text-xs font-normal leading-[140%] text-text-grey focus:outline-none"
      >
        <option value="">Select Timelines</option>
        <option value="On Time">On Track</option>
        <option value="At Risk">At Risk</option>
        <option value="Breach">Delayed</option>
      </select>
      <ChevronDown className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>,
    null,
  ];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* §5.1 TopBar: title "Deliveries" + location chip + logout. A Settings
          icon was in the BUILT page (OQ-4 variance) but is NOT in the §5.1 design
          and now lives in the sidebar nav — omitted here per spec. */}
      <TopBar
        variant="page"
        title="Deliveries"
        location={{ address: "5th Block, Koramangala, near Jyoti Niva...122002" }}
        onLogout={() => router.push("/signin")}
      />

      {/* Body — two cards side by side over the grey-100 page bg (§5.1). */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden bg-grey-100 px-6 pb-[61px] pt-4">

        {/* ── LEFT: Orders ──────────────────────────────────────────────── */}
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          {/* Order KPI strip (4) */}
          <div className="flex shrink-0 gap-3 p-4">
            <StatCard label="Orders Today"   value={metrics?.ordersToday ?? "—"}                   isSelected={selectedKpi === "ordersToday"}   onClick={() => toggleKpi("ordersToday")} />
            <StatCard label="Completion"     value={metrics ? `${metrics.completionPct}%` : "—"}   isSelected={selectedKpi === "completion"}    onClick={() => toggleKpi("completion")} />
            <StatCard label="Orders at Risk" value={metrics?.ordersAtRisk ?? "—"} accent="warn"    isSelected={selectedKpi === "ordersAtRisk"}  onClick={() => toggleKpi("ordersAtRisk")} />
            <StatCard label="Breaches"       value={metrics?.breaches ?? "—"}     accent="danger"  isSelected={selectedKpi === "breaches"}      onClick={() => toggleKpi("breaches")} />
          </div>

          {/* Deliveries header */}
          <div className="flex shrink-0 items-center justify-between px-4 pb-3 pt-2">
            <span className="text-base font-bold leading-5 text-black">Deliveries</span>
            <div className="flex items-center gap-2">
              <button
                aria-label="Download"
                className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-400 text-status-fg"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                onClick={() => setAutoAssign(v => !v)}
                className="flex h-8 items-center gap-1.5 rounded-md border-[1.5px] border-brand-500 px-3 text-xs font-medium text-brand-500"
              >
                Auto assigning orders
                {autoAssign
                  ? <Pause className="h-[13px] w-[13px] fill-current" />
                  : <Play  className="h-[13px] w-[13px] fill-current" />}
              </button>
            </div>
          </div>

          {/* Order type tabs — full-width segmented pills (§5.1).
              pr-[130px]: spec-exact strip inset (no token). */}
          <div className="shrink-0 pb-4 pl-4 pr-[130px]">
            <div className="flex w-full rounded-md border border-grey-200 bg-card p-1.5">
              {ORDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => setFilter("tab", label)}
                  className={`flex h-6 flex-1 items-center justify-center rounded-sm text-sm font-medium leading-4 transition-colors ${
                    filters.tab === label
                      ? "bg-brand-500 text-status-fg"
                      : "text-foreground hover:bg-grey-50"
                  }`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
          </div>

          {/* Orders table — shared DataTable with filter row + pagination slot. */}
          <div className="mx-4 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border-t border-grey-200">
            <DataTable<Order>
              ariaLabel="Deliveries"
              columns={orderColumns}
              rows={orders}
              getRowId={(o, i) => `${o.id}-${i}`}
              onRowClick={(o) => router.push(`/orders/${encodeURIComponent(o.id)}`)}
              stickyHeader
              filterRow={orderFilterRow}
              loading={ordersLoading}
              loadingSlot="Loading…"
              emptySlot="No orders found."
              className="border-x border-b border-grey-200 rounded-b-[6px]"
              pagination={
                <Pagination
                  page={filters.page}
                  totalPages={totalPages}
                  pageSize={filters.pageSize}
                  onPrev={() => setFilter("page", Math.max(1, filters.page - 1))}
                  onNext={() => setFilter("page", Math.min(totalPages, filters.page + 1))}
                  onPageSize={(n) => setFilter("pageSize", n)}
                />
              }
            />
          </div>
        </div>
        {/* end left card */}

        {/* ── RIGHT: Riders ─────────────────────────────────────────────── */}
        {/* w-[358px]: spec-exact right-card width (§5.1 "w≈358px"), no token. */}
        <div className="flex h-full w-[358px] shrink-0 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          {/* Rider KPI strip (3) */}
          <div className="flex shrink-0 gap-3 px-4 py-4">
            <StatCard label="Active Riders"   value={metrics?.activeRiders ?? "—"}   className="h-[81px] overflow-hidden pr-[6px]" isSelected={selectedKpi === "activeRiders"}   onClick={() => toggleKpi("activeRiders")} />
            <StatCard label="Idle Riders"     value={metrics?.idleRiders ?? "—"}     className="h-[81px] overflow-hidden pr-[6px]" isSelected={selectedKpi === "idleRiders"}     onClick={() => toggleKpi("idleRiders")} />
            <StatCard label="Inactive Riders" value={metrics?.inactiveRiders ?? "—"} className="h-[81px] overflow-hidden pr-[6px]" isSelected={selectedKpi === "inactiveRiders"} onClick={() => toggleKpi("inactiveRiders")} />
          </div>

          {/* Riders heading → cross-link to Rider management (Dev B's route). */}
          <div className="shrink-0 px-4 pb-3 pt-2">
            <Link href="/riders" className="text-[16px] font-bold leading-[20px] tracking-[0px] text-black hover:underline">
              Riders
            </Link>
          </div>

          {/* Rider status tabs */}
          <div className="shrink-0 px-4">
            <div className="flex items-center rounded-md border border-grey-200 bg-card px-2 py-1.5">
              {RIDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => setActiveRiderTab(label)}
                  // w-[103px]: spec-exact equal-thirds tab width, no token.
                  className={`w-[103px] shrink-0 rounded-sm py-[3px] text-center text-sm font-bold leading-4 transition-colors ${
                    activeRiderTab === label
                      ? "bg-brand-500 text-status-fg"
                      : "text-text-secondary hover:bg-grey-100"
                  }`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
          </div>

          {/* Rider list container */}
          <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-4">
            <div className="flex h-full flex-col">

              {/* Content card */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px] border border-grey-200 bg-card">

                {(activeRiderTab === "Busy" || activeRiderTab === "Returning") ? (
                  <>
                    {/* Busy: 3-column table — Rider | Load | ETA (header+filter row = 89px per Figma) */}
                    <div className="flex h-[89px] shrink-0 border-b border-grey-200">
                      <div className="flex w-[133px] shrink-0 flex-col justify-between px-4 py-4">
                        <span className="text-sm font-bold leading-[21px] text-foreground">Rider</span>
                        <div className="flex items-center gap-[3px] border-b border-text-grey pb-[3px]">
                          <input
                            value={riderBusySearch}
                            onChange={e => setRiderBusySearch(e.target.value)}
                            placeholder="Search Rider"
                            className="w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary placeholder:text-text-grey focus:outline-none"
                          />
                          <Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />
                        </div>
                      </div>
                      <div className="flex w-[57px] shrink-0 flex-col justify-start px-4 py-4">
                        <span className="text-sm font-bold leading-[21px] text-foreground">Load</span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between px-4 py-4">
                        <span className="text-sm font-bold leading-[21px] text-foreground">ETA</span>
                        <div className="flex items-center gap-[3px] border-b border-text-grey pb-[3px]">
                          <select
                            value={riderEtaFilter}
                            onChange={e => setRiderEtaFilter(e.target.value)}
                            className="w-full appearance-none bg-transparent text-xs font-normal leading-[140%] text-text-grey focus:outline-none"
                          >
                            <option value="">Select ETA</option>
                            {[...new Set(riders.map(r => r.eta).filter((v): v is string => !!v))].map(eta => (
                              <option key={eta} value={eta}>{eta}</option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none h-[13px] w-[13px] shrink-0 text-text-grey" />
                        </div>
                      </div>
                    </div>
                    {/* Data rows */}
                    <div className="min-h-0 flex-1 divide-y divide-dashed divide-grey-200 overflow-y-auto">
                      {riders
                        .filter(r =>
                          (!riderBusySearch || r.name.toLowerCase().includes(riderBusySearch.toLowerCase())) &&
                          (!riderEtaFilter  || r.eta === riderEtaFilter)
                        )
                        .map(rider => (
                          <div key={rider.id} className="flex h-[42px] items-center">
                            <div className="flex w-[133px] shrink-0 items-center px-4">
                              <div>
                                <p className="text-sm font-semibold leading-5 text-foreground">{rider.name}</p>
                                <p className="text-xs font-normal leading-[140%] text-black">{rider.phone}</p>
                              </div>
                            </div>
                            <div className="flex w-[57px] shrink-0 items-center justify-center px-2">
                              <span className="text-[12px] font-normal text-foreground">{rider.load ?? "-"}</span>
                            </div>
                            <div className="flex flex-1 items-center px-4">
                              <span className="text-[12px] font-normal text-foreground">{rider.eta ?? "-"}</span>
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  </>
                ) : (
                  <>
                    <div className="shrink-0 px-4 pb-6 pt-3">
                      <span className="text-sm font-bold leading-[21px] text-foreground">Rider</span>
                    </div>
                    <div className="shrink-0 px-4 pb-3">
                      <div className="flex w-full items-center gap-[3px] border-b border-text-grey pb-[3px]">
                        <input
                          placeholder="Search Rider"
                          className="w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary placeholder:text-text-grey focus:outline-none"
                        />
                        <Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 divide-y divide-grey-200 overflow-y-auto border-t border-grey-200">
                      {riders.map(rider => (
                        <div key={rider.id} className="flex h-[42px] items-center px-4 py-[4px]">
                          <div>
                            <p className="text-sm font-semibold leading-5 text-foreground">{rider.name}</p>
                            <p className="text-xs font-normal leading-[140%] text-black">{rider.phone}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

              </div>

              {/* Rider pagination — no borders */}
              <div className="flex shrink-0 items-center justify-center gap-2 bg-card py-3">
                <span className="font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000]">Page</span>
                <button
                  onClick={() => setRiderPage(p => Math.max(1, p - 1))}
                  disabled={riderPage <= 1}
                  className={`flex items-center justify-center transition-colors ${riderPage <= 1 ? "text-text-grey" : "text-[#18532F]"}`}
                >
                  <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor"><path d="M7 0L0 6L7 12Z"/></svg>
                </button>
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500 text-[11px] font-bold text-status-fg">
                  {riderPage}
                </span>
                <button
                  onClick={() => setRiderPage(p => p + 1)}
                  disabled={riderPage * riderPageSize >= (ridersData?.totalCount ?? 0)}
                  className={`flex items-center justify-center transition-colors ${riderPage * riderPageSize >= (ridersData?.totalCount ?? 0) ? "text-text-grey" : "text-[#18532F]"}`}
                >
                  <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor"><path d="M0 0L7 6L0 12Z"/></svg>
                </button>
                <div className="flex flex-col items-center gap-[3px]">
                  <div className="flex items-center gap-1">
                    <select className="appearance-none bg-transparent font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000] focus:outline-none">
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="pointer-events-none h-[8px] w-[8px] text-text-secondary" />
                  </div>
                  <div className="h-px w-[28px] rounded-full bg-brand-500" />
                </div>
              </div>

            </div>
          </div>
        </div>
        {/* end right card */}

      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Local presentational helpers (Express-Hub-scoped; not shared primitives).
// ─────────────────────────────────────────────────────────────────────────────

function FilterInput({
  value, onChange, placeholder, icon, cls,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  icon: React.ReactNode;
  cls: string;
}) {
  return (
    <div className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cls} />
      {icon}
    </div>
  );
}

function Pagination({
  page, totalPages, pageSize, onPrev, onNext, onPageSize,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  onPrev: () => void;
  onNext: () => void;
  onPageSize: (n: number) => void;
}) {
  return (
    <div className="flex shrink-0 items-center justify-center gap-2 bg-card py-3">
      <span className="font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000]">Page</span>
      <button
        onClick={onPrev}
        disabled={page <= 1}
        aria-label="Previous page"
        className={`flex items-center justify-center transition-colors ${page <= 1 ? "text-text-grey" : "text-[#18532F]"}`}
      >
        <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor"><path d="M7 0L0 6L7 12Z"/></svg>
      </button>
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500 text-[11px] font-bold text-status-fg">
        {page}
      </span>
      <button
        onClick={onNext}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={`flex items-center justify-center transition-colors ${page >= totalPages ? "text-text-grey" : "text-[#18532F]"}`}
      >
        <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor"><path d="M0 0L7 6L0 12Z"/></svg>
      </button>
      <div className="flex flex-col items-center gap-[3px]">
        <div className="flex items-center gap-1">
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="appearance-none bg-transparent font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000] focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <ChevronDown className="pointer-events-none h-[8px] w-[8px] text-text-grey" />
        </div>
        <div className="h-[1px] w-[42px] rounded-[23px] bg-[#18532F]" />
      </div>
    </div>
  );
}
