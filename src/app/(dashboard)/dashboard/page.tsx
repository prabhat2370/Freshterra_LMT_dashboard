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

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Download, Pause, Play, Search, Calendar, ChevronDown, MoreVertical, X,
} from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";

import type {
  DashboardMetrics,
  Order,
  OrderStatus,
  OrderTab,
  RiderShiftTab,
  OrderFilters,
  OrdersResponse,
  RidersResponse,
} from "@/types/dashboard";
import { DEFAULT_FILTERS } from "@/types/dashboard";
import { toast } from "sonner";
import { fetchMetrics, fetchOrders, fetchShiftRiders, fetchStoreList, exportOrdersCsv, fetchAutoAssignEnabled, setAutoAssignEnabled, fetchRiderOptions, reassignOrderRider } from "@/lib/services";
import { loadSession } from "@/lib/auth/session";
import { downloadBlob } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { type RawStoreListItem } from "@/lib/api/adapters";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";

// Data is fetched through the central service layer (src/lib/services.ts):
// fetchMetrics / fetchOrders / fetchShiftRiders. Those swap mock → real API via
// NEXT_PUBLIC_API_BASE_URL with no changes here.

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
  // PRD: Store Manager/Admin can toggle; Dispatcher sees it read-only (disabled + tooltip);
  // Operations/Admin (operations_manager, support_viewer) see nothing.
  const [canToggleAutoAssign, setCanToggleAutoAssign] = useState(false);
  const [autoAssignReadOnly,  setAutoAssignReadOnly]  = useState(false);
  useEffect(() => {
    const r = loadSession()?.role;
    setCanToggleAutoAssign(r === "lm_store_manager" || r === "lm_ops_admin");
    setAutoAssignReadOnly(r === "lm_dispatcher");
  }, []);

  // ── UI-only state ──────────────────────────────────────────────────────────
  const [autoAssign,     setAutoAssign]     = useState(true);
  const [autoAssignBusy, setAutoAssignBusy] = useState(false);
  // PRD: confirm dialog required for both ON→OFF and OFF→ON.
  // null = dialog closed; true/false = the requested next value waiting for confirm.
  const [pendingToggle, setPendingToggle] = useState<boolean | null>(null);

  // Load the real auto-assignment state (presence.capacity) so the toggle
  // reflects the backend, not a hardcoded default that resets on refresh.
  useEffect(() => { fetchAutoAssignEnabled().then(setAutoAssign).catch(() => {}); }, []);

  // Step 1: open confirm dialog instead of firing immediately.
  const handleToggleAutoAssign = () => setPendingToggle(!autoAssign);

  // Step 2: user confirmed — now do the actual PATCH.
  // Optimistic flip; revert + toast on failure. Refresh board on success.
  const confirmToggleAutoAssign = async () => {
    if (pendingToggle === null) return;
    const next = pendingToggle;
    setPendingToggle(null);
    setAutoAssign(next);
    setAutoAssignBusy(true);
    try {
      await setAutoAssignEnabled(next);
      toast.success(next ? "Auto-assignment enabled." : "Auto-assignment paused.");
      setOrdersLoading(true);
      Promise.all([
        fetchOrders(filters).then(setOrdersData).catch(() => {}),
        fetchShiftRiders(activeRiderTab).then(setRidersData).catch(() => {}),
        fetchMetrics().then(setMetrics).catch(() => {}),
      ]).finally(() => setOrdersLoading(false));
    } catch (e) {
      setAutoAssign(!next); // revert
      toast.error(e instanceof Error ? e.message : "Couldn't update auto-assignment.");
    } finally {
      setAutoAssignBusy(false);
    }
  };
  // Reassign/Assign rider drawer — tracks which order's action menu triggered it.
  const [reassignOrder, setReassignOrder] = useState<{
    id: string;
    contextLabel: string;
    isReassignment: boolean;
  } | null>(null);

  const [activeRiderTab, setActiveRiderTab] = useState<RiderShiftTab>("In Store");
  const [riderPage,      setRiderPage]      = useState(1);
  const [riderPageSize, setRiderPageSize]   = useState(20);
  const [riderBusySearch, setRiderBusySearch] = useState("");
  const [riderEtaFilter,  setRiderEtaFilter]  = useState("");
  const [selectedKpi,    setSelectedKpi]    = useState<string | null>(null);
  // Payment filter is amount-based and CLIENT-SIDE: the shipments API exposes no
  // amount param (verified vs the live OpenAPI), so we filter the loaded rows by
  // minimum ₹ value. Kept out of `filters` so typing doesn't refetch the server.

  const toggleKpi = (key: string) =>
    setSelectedKpi(prev => (prev === key ? null : key));

  // ── Filter state → becomes API query params on integration ─────────────────
  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_FILTERS);

  const setFilter = useCallback(
    <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) =>
      setFilters(prev => ({
        ...prev,
        [key]: value,
        // A page change keeps the requested page (so prev/next arrows work);
        // ANY other filter/pageSize change resets back to page 1.
        page: key === "page" ? (value as number) : 1,
      })),
    []
  );

  // ── Data state ─────────────────────────────────────────────────────────────
  const [metrics,       setMetrics]       = useState<DashboardMetrics | null>(null);
  const [ordersData,    setOrdersData]    = useState<OrdersResponse   | null>(null);
  const [ridersData,    setRidersData]    = useState<RidersResponse   | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [storeList,     setStoreList]     = useState<RawStoreListItem[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string>("");
  const [riderOptions,  setRiderOptions]  = useState<{ id: string; name: string }[]>([]);

  // All fetches .catch() so a down backend / expired session degrades to empty
  // state instead of crashing the page with an unhandled rejection.
  useEffect(() => { fetchMetrics().then(setMetrics).catch(() => setMetrics(null)); }, []);
  useEffect(() => { fetchRiderOptions().then(setRiderOptions).catch(() => setRiderOptions([])); }, []);
  useEffect(() => {
    fetchStoreList().then((items) => {
      setStoreList(items);
      // Default selection: keep the store from the session token.
      // (activeStoreId is "" initially; any truthy session value wins.)
      if (!activeStoreId && items.length > 0) {
        setActiveStoreId(items[0].store_id);
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setOrdersLoading(true);
    fetchOrders(filters)
      .then(setOrdersData)
      .catch(() => setOrdersData(null))
      .finally(() => setOrdersLoading(false));
  }, [filters]);

  useEffect(() => {
    fetchShiftRiders(activeRiderTab).then(setRidersData).catch(() => setRidersData(null));
  }, [activeRiderTab]);

  // Reset the rider-panel pager when the tab or its filters change (so a stale
  // page never leaves the list empty) — mirrors the orders table's page reset.
  useEffect(() => { setRiderPage(1); }, [activeRiderTab, riderBusySearch, riderEtaFilter]);

  // ── Derived values ─────────────────────────────────────────────────────────
  const orders      = ordersData?.orders     ?? [];
  // ✅ D5 — Payment is now filtered server-side by payment_mode (COD/Prepaid), so
  // no client-side narrowing is needed; rows arrive already filtered.
  const visibleOrders = orders;
  const tabCounts   = ordersData?.tabCounts;
  const riders      = ridersData?.riders     ?? [];
  const riderCounts = ridersData?.tabCounts;
  const totalOrders = ordersData?.totalCount ?? 0;
  const totalPages  = Math.max(1, Math.ceil(totalOrders / filters.pageSize));

  // Orders CSV export (B8) — server returns the CURRENT filtered/tab view.
  const [exporting, setExporting] = useState(false);
  const handleExportOrders = async () => {
    setExporting(true);
    try {
      const blob = await exportOrdersCsv(filters);
      downloadBlob(blob, "orders.csv");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't export orders.");
    } finally {
      setExporting(false);
    }
  };

  // Rider panel: filter (search + ETA) then paginate client-side, same model as
  // the orders table. `filteredRiders.length` drives the Next-button disable.
  const filteredRiders = riders.filter(r =>
    (!riderBusySearch || r.name.toLowerCase().includes(riderBusySearch.toLowerCase())) &&
    (!riderEtaFilter  || r.eta === riderEtaFilter)
  );
  const pagedRiders = filteredRiders.slice(
    (riderPage - 1) * riderPageSize,
    riderPage * riderPageSize,
  );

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
          href={`/orders/${encodeURIComponent(o.shipmentId ?? o.id)}`}
          onClick={(e) => e.stopPropagation()}
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] hover:underline"
        >
          {o.deliveryNote ?? `#${(o.shipmentId ?? o.id).slice(-4).toUpperCase()}`}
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
      // Figma: fixed 108×20px status pill, centered.
      cell: (o) => <StatusBadge status={o.status} className="w-[108px]" /> },
    { id: "class", header: "Class", width: "143px",
      cell: (o) => {
        const cls =
          o.dispatchClass === "Ambient" ? "bg-amber-50 text-amber-700 border-amber-700/30" :
          o.dispatchClass === "Frozen"  ? "bg-grey-100 text-text-secondary border-grey-200" :
                                          "bg-blue-50 text-blue-600 border-blue-600/30";
        return (
          // Figma: fixed 80×20px tint pill, 6px radius, 1px border, centered.
          <span className={`inline-flex h-5 w-[80px] items-center justify-center rounded-[6px] border px-1 text-[10px] font-semibold leading-[14px] whitespace-nowrap ${cls}`}>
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
        // gap #4 — backend sent no sla_status → neutral dash, not "On Track".
        if (o.monitoringKnown === false) {
          return <span className="text-[12px] leading-[140%] text-text-grey">—</span>;
        }
        const label =
          o.monitoringStatus === "On Time" ? "On Track" :
          o.monitoringStatus === "Breach"  ? "Delayed"  :
                                             "At Risk";
        return <StatusBadge status={o.monitoringStatus} label={label} className="w-[108px]" />;
      },
    },

    { id: "action", header: "Action", width: "91px", align: "center",
      cell: (o) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More actions"
              className="flex items-center justify-center rounded-md p-1 text-text-grey hover:bg-grey-100"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem
              onSelect={() => setReassignOrder({
                id: o.shipmentId ?? o.id,
                contextLabel: o.deliveryNote ?? `#${(o.shipmentId ?? o.id).slice(-4).toUpperCase()}`,
                isReassignment: !!o.rider,
              })}
            >
              {o.rider ? "Reassign Rider" : "Assign Rider"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  // Underline search/select filter input style (§5.1 SearchInput look).
  const filterInputClass =
    "w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary " +
    "placeholder:font-normal placeholder:text-text-grey focus:outline-none";

  const orderFilterRow: React.ReactNode[] = [
    <FilterInput key="orderId"   value={filters.orderId}   onChange={(v) => setFilter("orderId", v)}   placeholder="Search Order"            icon={<Search   className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <DateFilter key="orderDate" value={filters.orderDate} onChange={(v) => setFilter("orderDate", v)} ariaLabel="Filter by Order Time date" />,
    <FilterInput key="address"   value={filters.address}   onChange={(v) => setFilter("address", v)}   placeholder="Search Delivery Address" icon={<Search   className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <DateFilter key="etaDate" value={filters.etaDate} onChange={(v) => setFilter("etaDate", v)} ariaLabel="Filter by SLA End date" />,
    <RiderCombobox key="rider" value={filters.rider} onChange={(id) => setFilter("rider", id)} options={riderOptions} />,
    <div key="status" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.status}
        onChange={(e) => setFilter("status", e.target.value)}
        className={`w-full appearance-none bg-transparent text-xs leading-[140%] focus:outline-none ${filters.status ? "font-medium text-text-secondary" : "font-normal text-text-grey"}`}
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
        className={`w-full appearance-none bg-transparent text-xs leading-[140%] focus:outline-none ${filters.orderClass ? "font-medium text-text-secondary" : "font-normal text-text-grey"}`}
      >
        <option value="">Select Class</option>
        <option value="Ambient">Ambient</option>
        <option value="Frozen">Frozen</option>
        <option value="Chilled">Chilled</option>
      </select>
      <ChevronDown className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>,
    <div key="paymentMode" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.paymentSearch}
        onChange={(e) => setFilter("paymentSearch", e.target.value)}
        className={`w-full appearance-none bg-transparent text-xs leading-[140%] focus:outline-none ${filters.paymentSearch ? "font-medium text-text-secondary" : "font-normal text-text-grey"}`}
      >
        <option value="">Select Payment</option>
        <option value="COD">COD</option>
        <option value="Prepaid">Prepaid</option>
      </select>
      <ChevronDown className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>,
    <div key="timelineStatus" className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={filters.timelineStatus}
        onChange={(e) => setFilter("timelineStatus", e.target.value)}
        className={`w-full appearance-none bg-transparent text-xs leading-[140%] focus:outline-none ${filters.timelineStatus ? "font-medium text-text-secondary" : "font-normal text-text-grey"}`}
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
        location={(() => {
          const active = storeList.find(s => s.store_id === activeStoreId);
          if (!active) return undefined;
          const chipLabel = [active.name, active.address_line, active.city, active.pincode]
            .filter(Boolean).join(", ");
          return {
            address: chipLabel,
            dropdownContent: storeList.length <= 1 ? null : (
              <>
                <DropdownMenuLabel className="text-xs text-text-grey">Select Store</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {storeList.map(s => {
                  const label = [s.name, s.address_line, s.city].filter(Boolean).join(", ");
                  return (
                    <DropdownMenuItem
                      key={s.store_id}
                      onSelect={() => setActiveStoreId(s.store_id)}
                      className={s.store_id === activeStoreId ? "font-medium text-brand-600" : ""}
                    >
                      {label}
                    </DropdownMenuItem>
                  );
                })}
              </>
            ),
          };
        })()}
        // ?logout=1 marks this as a logout boundary so /signin clears the session
        // (vs. bouncing an already-authenticated visitor straight to /dashboard).
        onLogout={() => router.push("/signin?logout=1")}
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
                onClick={handleExportOrders}
                disabled={exporting}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-400 text-status-fg disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
              </button>
              {(canToggleAutoAssign || autoAssignReadOnly) && (
                <button
                  onClick={canToggleAutoAssign ? handleToggleAutoAssign : undefined}
                  disabled={autoAssignReadOnly || autoAssignBusy}
                  title={autoAssignReadOnly ? "Only Store Manager or Admin can change this setting" : undefined}
                  className={`flex h-8 items-center gap-1.5 rounded-md border-[1.5px] px-3 text-xs font-medium disabled:opacity-60 ${
                    canToggleAutoAssign
                      ? "border-brand-500 text-brand-500"
                      : "cursor-not-allowed border-grey-200 text-text-grey opacity-60"
                  }`}
                >
                  Auto assigning orders
                  {autoAssign
                    ? <Pause className="h-[13px] w-[13px] fill-current" />
                    : <Play  className="h-[13px] w-[13px] fill-current" />}
                </button>
              )}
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
              rows={visibleOrders}
              getRowId={(o, i) => `${o.id}-${i}`}
              onRowClick={(o) => router.push(`/orders/${encodeURIComponent(o.shipmentId ?? o.id)}`)}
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
                            className={`w-full appearance-none bg-transparent text-xs leading-[140%] focus:outline-none ${riderEtaFilter ? "font-medium text-text-secondary" : "font-normal text-text-grey"}`}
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
                      {pagedRiders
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
                      {/* Match the Busy/Returning tabs: search bar width = 133px Rider column. */}
                      <div className="flex w-[133px] items-center gap-[3px] border-b border-text-grey pb-[3px]">
                        <input
                          value={riderBusySearch}
                          onChange={e => setRiderBusySearch(e.target.value)}
                          placeholder="Search Rider"
                          className="w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary placeholder:text-text-grey focus:outline-none"
                        />
                        <Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 divide-y divide-grey-200 overflow-y-auto border-t border-grey-200">
                      {pagedRiders
                        .map(rider => (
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
                  disabled={riderPage * riderPageSize >= filteredRiders.length}
                  className={`flex items-center justify-center transition-colors ${riderPage * riderPageSize >= filteredRiders.length ? "text-text-grey" : "text-[#18532F]"}`}
                >
                  <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor"><path d="M0 0L7 6L0 12Z"/></svg>
                </button>
                <div className="flex flex-col items-center gap-[3px]">
                  <div className="flex items-center gap-1">
                    <select
                      value={riderPageSize}
                      onChange={(e) => { setRiderPageSize(Number(e.target.value)); setRiderPage(1); }}
                      className="appearance-none bg-transparent font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000] focus:outline-none"
                    >
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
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

      {/* Assign / Reassign Rider drawer — opened from the Action column menu. */}
      <ReassignRiderDrawer
        open={!!reassignOrder}
        onOpenChange={(open) => { if (!open) setReassignOrder(null); }}
        contextLabel={reassignOrder?.contextLabel}
        isReassignment={reassignOrder?.isReassignment ?? false}
        onReassigned={async (rider) => {
          if (!reassignOrder) return;
          await reassignOrderRider(reassignOrder.id, rider.id);
          fetchOrders(filters).then(setOrdersData).catch(() => {});
        }}
      />

      {/* PRD: confirm dialog for auto-assign toggle (both ON→OFF and OFF→ON). */}
      <Dialog open={pendingToggle !== null} onOpenChange={(open) => { if (!open) setPendingToggle(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>
              {pendingToggle ? "Enable auto-assignment?" : "Pause auto-assignment?"}
            </DialogTitle>
            <DialogDescription>
              {pendingToggle
                ? "The system will start auto-assigning eligible orders to available riders."
                : "Orders currently queued for auto-assign will move to Pending Manual Assignment."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <button
              onClick={() => setPendingToggle(null)}
              className="rounded-md border border-grey-200 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-grey-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmToggleAutoAssign}
              className="rounded-md bg-brand-500 px-4 py-2 text-sm font-medium text-status-fg hover:bg-brand-600"
            >
              Confirm
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

// Date filter (Order Time / SLA End): native <input type="date"> so clicking
// anywhere in the cell opens the browser's calendar dropdown — which defaults to
// today (today's month, today highlighted) when no date is set. The native
// picker indicator is hidden in favour of the design's Calendar icon; value is
// stored/round-tripped as "YYYY-MM-DD" (the API's date_from/date_to format).
function DateFilter({
  value, onChange, ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    const el = ref.current;
    if (!el) return;
    // showPicker() opens the calendar on the first click (vs. needing a second
    // click on the tiny indicator). Guarded — not in every browser/jsdom.
    if (typeof el.showPicker === "function") el.showPicker();
    else el.focus();
  };
  return (
    <div
      className="flex cursor-pointer items-center gap-1.5 border-b border-text-grey pb-1"
      onClick={openPicker}
    >
      <input
        ref={ref}
        type="date"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full cursor-pointer bg-transparent text-xs leading-[140%] focus:outline-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-date-and-time-value]:text-left ${
          value ? "font-medium text-text-secondary" : "font-normal text-text-grey"
        }`}
      />
      <Calendar className="h-[13px] w-[13px] shrink-0 text-text-grey" />
    </div>
  );
}

// Rider filter (Deliveries): a searchable combobox. The orders API filters by
// rider_id (UUID), so a name box is useless — this lists rider NAMES and sends
// the picked rider's id. The menu renders through a portal because the filter
// row lives inside the table's overflow-hidden scroll container (would clip).
function RiderCombobox({
  value, onChange, options,
}: {
  value: string;
  onChange: (id: string) => void;
  options: { id: string; name: string }[];
}) {
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState("");
  const [rect, setRect]   = useState<{ left: number; top: number; width: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === value);

  const place = () => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 200) });
  };
  const openMenu = () => { place(); setOpen(true); };
  const choose   = (id: string) => { onChange(id); setQuery(""); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    const insideMenu = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("[data-rider-menu]");
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current?.contains(e.target as Node) || insideMenu(e.target)) return;
      setOpen(false);
    };
    // Reposition would drift across the table's own scroll; close instead — but
    // ignore scrolls originating inside the menu's own list.
    const onScroll = (e: Event) => { if (!insideMenu(e.target)) setOpen(false); };
    const onResize = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  // Search-only: the menu appears only once the user types — no full list dump.
  const q = query.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.name.toLowerCase().includes(q)) : [];
  const showMenu = open && q.length > 0;

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center gap-1.5 border-b border-text-grey pb-1">
        <input
          value={open ? query : (selected?.name ?? "")}
          onChange={(e) => { setQuery(e.target.value); if (!open) openMenu(); }}
          onFocus={openMenu}
          placeholder="Search Rider"
          className={`w-full bg-transparent text-xs leading-[140%] placeholder:font-normal placeholder:text-text-grey focus:outline-none ${
            value ? "font-medium text-text-secondary" : "font-normal text-text-grey"
          }`}
        />
        {value ? (
          <button type="button" aria-label="Clear rider filter" onClick={() => choose("")}>
            <X className="h-[13px] w-[13px] shrink-0 text-text-grey" />
          </button>
        ) : (
          <Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />
        )}
      </div>
      {showMenu && rect && createPortal(
        <div
          data-rider-menu
          style={{ position: "fixed", left: rect.left, top: rect.top, width: rect.width }}
          className="z-50 max-h-56 overflow-y-auto rounded-md border border-grey-200 bg-card py-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-text-grey">No riders found</div>
          ) : (
            filtered.map((o) => (
              <button
                key={o.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o.id)}
                className={`block w-full truncate px-3 py-1.5 text-left text-xs hover:bg-grey-100 ${
                  o.id === value ? "font-medium text-brand-600" : "text-text-secondary"
                }`}
              >
                {o.name}
              </button>
            ))
          )}
        </div>,
        document.body,
      )}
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
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <ChevronDown className="pointer-events-none h-[8px] w-[8px] text-text-grey" />
        </div>
        <div className="h-[1px] w-[42px] rounded-[23px] bg-[#18532F]" />
      </div>
    </div>
  );
}
