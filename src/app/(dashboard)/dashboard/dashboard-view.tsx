"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Deliveries board — CLIENT view (URL-driven SSR).
//
// All board DATA arrives as props from the server page (page.tsx). This component
// only renders + drives navigation: every filter / tab / pagination / store change
// calls router.push("/dashboard?…") (wrapped in useTransition for a pending state),
// which re-runs the server fetch. Text filters (order / address) navigate on Enter.
// Mutations (auto-assign toggle, reassign) stay client and call router.refresh().
//
// Client-only state that is NOT in the URL: the rider panel's search / ETA / page
// (client-side slicing of the fetched rider list — the API has no rider-search
// param) and the cosmetic KPI-card highlight.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Download, Pause, Play, Search, Calendar, ChevronDown, MoreVertical, X,
} from "lucide-react";

import { useDebouncedCallback } from "@/lib/use-debounced-callback";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { PageSizeSelect } from "@/components/dashboard/page-size-select";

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
import { toast } from "sonner";
import {
  exportOrdersCsvAction,
  setAutoAssignEnabledAction,
  reassignOrderRiderAction,
} from "@/lib/server-actions";
import { ApiError } from "@/lib/api/client";
import { loadSession } from "@/lib/auth/session";
import { downloadBlob } from "@/lib/utils";
import { buildDashboardQuery } from "./url-state";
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
import { setSelectedStore } from "@/lib/selected-store";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";
import { FilterSelect } from "@/app/(dashboard)/riders/roster-filters";

// Status options for the "Select Status" filter. Restricted to the states the
// shipments API actually accepts for its `state=` query param (verified live
// 2026-07-09): AWAITING_PACK_CONFIRM | PACKED | ASSIGNED | PICKED |
// OUT_FOR_DELIVERY | DELIVERED | FAILED | RTO. "Pickup Completed" was removed —
// it has no filterable API state (PICKUP_COMPLETED is not in the enum), so
// selecting it sent an invalid state= and the API rejected it with
// VALIDATION_FAILED, silently emptying the board.
const STATUS_FILTER_OPTIONS: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery",
  "Delivery Attempted", "Delivered", "RTO",
];

// PRD Epic 12: assign/reassign is only valid pre-dispatch — Ready (→ Assign) and
// Assigned (→ Reassign). The row Action menu is hidden for any other lifecycle state.
const ASSIGNABLE_STATUSES: readonly OrderStatus[] = ["Ready", "Assigned"];

interface DashboardViewProps {
  filters:           OrderFilters;           // parsed from the URL by the server page
  riderTab:          RiderShiftTab;           // rider panel tab (URL-driven)
  ordersData:        OrdersResponse | null;
  metrics:           DashboardMetrics | null;
  ridersData:        RidersResponse | null;
  storeList:         RawStoreListItem[];
  riderOptions:      { id: string; name: string }[];
  autoAssignEnabled: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// VIEW
// ─────────────────────────────────────────────────────────────────────────────

export function DashboardView({
  filters,
  riderTab: initialRiderTab,
  ordersData,
  metrics,
  ridersData,
  storeList,
  riderOptions,
  autoAssignEnabled,
}: DashboardViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Rider-panel tab is CLIENT state, not URL-driven: switching In Store / Busy /
  // Returning must NOT navigate (that re-runs the server page and reloads the
  // orders table). The server returns all three buckets (ridersData.sections) in
  // one fetch, so the tab switch just re-slices the data locally. Initialised from
  // the URL-parsed value so a deep-link / reload still opens the right tab.
  const [riderTab, setRiderTab] = useState<RiderShiftTab>(initialRiderTab);

  // ── URL navigation (replaces the old setFilters/state) ─────────────────────
  const pushState = useCallback(
    (f: OrderFilters, rt: RiderShiftTab) => {
      const qs = buildDashboardQuery(f, rt);
      startTransition(() => router.push(qs ? `/dashboard?${qs}` : "/dashboard"));
    },
    [router],
  );
  // Mirrors the old setFilter: any change except `page` resets back to page 1.
  const setFilter = useCallback(
    <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) => {
      const next: OrderFilters = {
        ...filters,
        [key]: value,
        page: key === "page" ? (value as number) : 1,
      };
      pushState(next, riderTab);
    },
    [filters, riderTab, pushState],
  );
  // ── Role gating (client session) ───────────────────────────────────────────
  const [canToggleAutoAssign, setCanToggleAutoAssign] = useState(false);
  const [autoAssignReadOnly,  setAutoAssignReadOnly]  = useState(false);
  // PRD role gating: Dispatcher + Store Manager + Ops Admin may assign/reassign a
  // rider; Operations Manager + Support Viewer are view-only (no Action menu).
  const [canAssignRider, setCanAssignRider] = useState(false);
  useEffect(() => {
    const r = loadSession()?.role;
    setCanToggleAutoAssign(r === "lm_store_manager" || r === "lm_ops_admin");
    setAutoAssignReadOnly(r === "lm_dispatcher");
    setCanAssignRider(r === "lm_dispatcher" || r === "lm_store_manager" || r === "lm_ops_admin");
  }, []);

  // ── Auto-assign toggle (mutation → router.refresh) ─────────────────────────
  const [autoAssign,     setAutoAssign]     = useState(autoAssignEnabled);
  const [autoAssignBusy, setAutoAssignBusy] = useState(false);
  const [pendingToggle,  setPendingToggle]  = useState<boolean | null>(null);
  // Keep the toggle in sync if the server value changes (e.g. store switch).
  useEffect(() => { setAutoAssign(autoAssignEnabled); }, [autoAssignEnabled]);

  const handleToggleAutoAssign = () => setPendingToggle(!autoAssign);
  const confirmToggleAutoAssign = async () => {
    if (pendingToggle === null) return;
    const next = pendingToggle;
    setPendingToggle(null);
    setAutoAssign(next);
    setAutoAssignBusy(true);
    try {
      const res = await setAutoAssignEnabledAction(next, filters.storeId || undefined);
      if (!res.ok) {
        setAutoAssign(!next); // revert
        toast.error(res.message || "Couldn't update auto-assignment.");
        return;
      }
      toast.success(next ? "Auto-assignment enabled." : "Auto-assignment paused.");
      startTransition(() => router.refresh());
    } catch {
      setAutoAssign(!next); // revert
      toast.error("Couldn't update auto-assignment.");
    } finally {
      setAutoAssignBusy(false);
    }
  };

  // ── Reassign/Assign rider drawer ───────────────────────────────────────────
  const [reassignOrder, setReassignOrder] = useState<{
    id: string;
    contextLabel: string;
    isReassignment: boolean;
  } | null>(null);

  // ── Rider panel: client-only state (search/ETA/page slice the fetched list) ─
  const [riderPage,       setRiderPage]       = useState(1);
  const [riderPageSize,   setRiderPageSize]   = useState(20);
  const [riderBusySearch, setRiderBusySearch] = useState("");
  const [riderEtaFilter,  setRiderEtaFilter]  = useState("");

  // ── Cosmetic KPI-card highlight (filters nothing; client-only) ─────────────
  const [selectedKpi, setSelectedKpi] = useState<string | null>(null);
  const toggleKpi = (key: string) => setSelectedKpi(prev => (prev === key ? null : key));

  // ── Text-filter inputs: local value + search-as-you-type (FRES-867) ────────
  // Each input updates its local value immediately; the (navigating) search
  // commit is debounced so we don't fire a request per keystroke. Enter still
  // commits instantly.
  const [orderIdInput, setOrderIdInput] = useState(filters.orderId);
  const [addressInput, setAddressInput] = useState(filters.address);
  useEffect(() => { setOrderIdInput(filters.orderId); }, [filters.orderId]);
  useEffect(() => { setAddressInput(filters.address); }, [filters.address]);
  const searchOrderId = useDebouncedCallback((v: string) => setFilter("orderId", v.trim()));
  const searchAddress = useDebouncedCallback((v: string) => setFilter("address", v.trim()));

  // ── Derived values ─────────────────────────────────────────────────────────
  const orders      = ordersData?.orders     ?? [];
  const visibleOrders = orders;
  const tabCounts   = ordersData?.tabCounts;
  // Slice the current rider tab from the all-buckets payload (client-side switch,
  // no refetch). Falls back to the server-selected `riders` if `sections` is absent.
  const riderSectionKey = riderTab === "Assigned" ? "assigned" : riderTab === "In Route" ? "inRoute" : riderTab === "Returning" ? "returning" : "available";
  const riders      = ridersData?.sections?.[riderSectionKey] ?? ridersData?.riders ?? [];
  const riderCounts = ridersData?.tabCounts;
  const totalOrders = ordersData?.totalCount ?? 0;
  const totalPages  = Math.max(1, Math.ceil(totalOrders / filters.pageSize));
  const activeStoreId = filters.storeId || storeList[0]?.store_id || "";

  // Reset the rider-panel pager when the tab or its client filters change.
  useEffect(() => { setRiderPage(1); }, [riderTab, riderBusySearch, riderEtaFilter]);

  // ── FRES-812: auto-poll the Deliveries board every 2 minutes ───────────────
  // Client feedback: the board should refresh on its own so dispatchers see
  // near-real-time data without navigating. router.refresh() re-runs the server
  // page with the SAME URL → re-fetches all board data (orders/metrics/riders/
  // auto-assign) and reconciles it into props, preserving filters, scroll, open
  // drawers and local input state — the same mechanism the mutation handlers
  // already use. We skip a tick when the tab is backgrounded (no point polling an
  // unseen tab) or when the user is mid-action — a navigation/refresh is already
  // in flight (isPending), or the reassign / auto-assign confirm dialog is open —
  // so a refresh can't yank data out from under them. A ref holds the latest
  // skip-state so the 2-min timer isn't reset every time a filter changes.
  const pollSkipRef = useRef(false);
  useEffect(() => {
    pollSkipRef.current = isPending || reassignOrder !== null || pendingToggle !== null;
  }, [isPending, reassignOrder, pendingToggle]);
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (pollSkipRef.current) return;
      startTransition(() => router.refresh());
    }, 120_000);
    return () => clearInterval(id);
  }, [router]);

  // Orders CSV export (B8) — server returns the CURRENT filtered/tab view.
  const [exporting, setExporting] = useState(false);
  const handleExportOrders = async () => {
    setExporting(true);
    try {
      const res = await exportOrdersCsvAction(filters);
      if (!res.ok) { toast.error(res.message || "Couldn't export orders."); return; }
      downloadBlob(new Blob([res.data], { type: "text/csv;charset=utf-8" }), "orders.csv");
    } catch {
      toast.error("Couldn't export orders.");
    } finally {
      setExporting(false);
    }
  };

  // Rider panel: filter (search + ETA) then paginate client-side.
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
    // Return tab: wired to tab=return; shows return shipments once the backend
    // adds support (currently 422 → empty board, count 0). See docs/backend-gaps.md.
    { label: "Return",      count: tabCounts?.return     ?? 0 },
    { label: "All",         count: tabCounts?.all        ?? 0 },
  ];

  const RIDER_TABS: { label: RiderShiftTab; count: number }[] = [
    { label: "Available", count: riderCounts?.available ?? 0 },
    { label: "Assigned",  count: riderCounts?.assigned  ?? 0 },
    { label: "In Route",  count: riderCounts?.inRoute   ?? 0 },
    { label: "Returning", count: riderCounts?.returning ?? 0 },
  ];

  // ── Orders table column defs (§5.1) ───────────────────────────────────────
  const orderColumns: ColumnDef<Order>[] = [
    {
      id: "id", header: "Delivery Note", width: "143px",
      cell: (o) => (
        <Link
          href={`/orders/${encodeURIComponent(o.shipmentId ?? o.id)}`}
          // FRES-796: disable route prefetch. App Router prefetches every in-view
          // <Link> target, and /orders/[id]'s server component runs fetchOrderById
          // → GET /shipments/:id — so each visible row silently fired a per-shipment
          // detail call. prefetch={false} makes the list issue only its own 2 calls;
          // the detail fetch happens on click (row/link), which is the intended UX.
          prefetch={false}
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
      cell: (o) => <StatusBadge status={o.status} className="w-[108px]" /> },
    { id: "class", header: "Class", width: "143px",
      cell: (o) => {
        const cls =
          o.dispatchClass === "Ambient" ? "bg-amber-50 text-amber-700 border-amber-700/30" :
          o.dispatchClass === "Frozen"  ? "bg-grey-100 text-text-secondary border-grey-200" :
                                          "bg-blue-50 text-blue-600 border-blue-600/30";
        return (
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
      // The Action menu is shown for roles that may act (view-only roles get none);
      // the Assign/Reassign item is DISABLED when the order's lifecycle no longer
      // allows (re)assignment (only Ready → Assign, Assigned → Reassign; §5.2/§5.3).
      cell: (o) => canAssignRider ? (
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
              disabled={!ASSIGNABLE_STATUSES.includes(o.status)}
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
      ) : null,
    },
  ];

  const filterInputClass =
    "w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary " +
    "placeholder:font-normal placeholder:text-text-grey focus:outline-none";

  const orderFilterRow: React.ReactNode[] = [
    <FilterInput key="orderId"   value={orderIdInput} onChange={(v) => { setOrderIdInput(v); searchOrderId(v); }} onEnter={() => setFilter("orderId", orderIdInput.trim())} placeholder="Search Order"            icon={<Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <DateFilter key="orderDate" value={filters.orderDate} onChange={(v) => setFilter("orderDate", v)} ariaLabel="Filter by Order Time date" />,
    <FilterInput key="address"   value={addressInput} onChange={(v) => { setAddressInput(v); searchAddress(v); }} onEnter={() => setFilter("address", addressInput.trim())} placeholder="Search Delivery Address" icon={<Search className="h-[13px] w-[13px] shrink-0 text-text-grey" />} cls={filterInputClass} />,
    <DateFilter key="etaDate" value={filters.etaDate} onChange={(v) => setFilter("etaDate", v)} ariaLabel="Filter by SLA End date" />,
    <RiderCombobox key="rider" value={filters.rider} onChange={(id) => setFilter("rider", id)} options={riderOptions} />,
    <FilterSelect
      key="status"
      value={filters.status}
      onChange={(v) => setFilter("status", v)}
      placeholder="Select Status"
      ariaLabel="Filter by status"
      options={[...STATUS_FILTER_OPTIONS]}
    />,
    <FilterSelect
      key="orderClass"
      value={filters.orderClass}
      onChange={(v) => setFilter("orderClass", v)}
      placeholder="Select Class"
      ariaLabel="Filter by dispatch class"
      options={["Ambient", "Frozen", "Chilled"]}
    />,
    <FilterSelect
      key="paymentMode"
      value={filters.paymentSearch}
      onChange={(v) => setFilter("paymentSearch", v)}
      placeholder="Select Payment"
      ariaLabel="Filter by payment mode"
      options={["COD", "Prepaid"]}
    />,
    <FilterSelect
      key="timelineStatus"
      value={filters.timelineStatus}
      onChange={(v) => setFilter("timelineStatus", v)}
      placeholder="Select Timelines"
      ariaLabel="Filter by timelines"
      // Display labels differ from the API values sent (On Track→On Time, Delayed→Breach).
      options={[
        { label: "On Track", value: "On Time" },
        { label: "At Risk", value: "At Risk" },
        { label: "Delayed", value: "Breach" },
      ]}
    />,
    null,
  ];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <TopBar
        variant="page"
        title="Dashboard"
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
                      onSelect={() => { setSelectedStore(s.store_id); setFilter("storeId", s.store_id); }}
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
        onLogout={() => router.push("/signin?logout=1")}
      />

      {/* Body — two cards side by side over the grey-100 page bg (§5.1). */}
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden bg-grey-100 px-6 pb-4 pt-3">

        {/* ── LEFT: Orders ──────────────────────────────────────────────── */}
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          {/* Order KPI strip (4) */}
          <div className="flex shrink-0 gap-3 px-4 py-3">
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Orders Today"   value={metrics?.ordersToday ?? "—"}                   isSelected={selectedKpi === "ordersToday"}   onClick={() => toggleKpi("ordersToday")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Completion"     value={metrics ? `${metrics.completionPct}%` : "—"}   isSelected={selectedKpi === "completion"}    onClick={() => toggleKpi("completion")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Orders at Risk" value={metrics?.ordersAtRisk ?? "—"} accent="warn"    isSelected={selectedKpi === "ordersAtRisk"}  onClick={() => toggleKpi("ordersAtRisk")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Breaches"       value={metrics?.breaches ?? "—"}     accent="danger"  isSelected={selectedKpi === "breaches"}      onClick={() => toggleKpi("breaches")} />
          </div>

          {/* Deliveries header */}
          <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-0">
            <span className="text-base font-bold leading-5 text-black">Dashboard</span>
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

          {/* Order type tabs — full-width segmented pills (§5.1). */}
          <div className="shrink-0 pb-2 pl-4 pr-[130px]">
            <div className="flex w-full rounded-md border border-grey-200 bg-card p-1.5">
              {ORDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => setFilter("tab", label)}
                  className={`flex h-6 flex-1 items-center justify-center rounded-sm text-xs font-medium leading-4 transition-colors ${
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
          <div className="mx-4 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border-t border-grey-200">
            <DataTable<Order>
              ariaLabel="Deliveries"
              columns={orderColumns}
              rows={visibleOrders}
              getRowId={(o, i) => `${o.id}-${i}`}
              onRowClick={(o) => router.push(`/orders/${encodeURIComponent(o.shipmentId ?? o.id)}`)}
              stickyHeader
              filterRow={orderFilterRow}
              loading={isPending}
              loadingSlot="Loading…"
              emptySlot="No orders found."
              // [&_th]:text-xs — client feedback: 14px→12px column headers, scoped
              // to THIS table so the shared DataTable / Riders roster stay 14px.
              // [&_th]:py-2 — 8px header top/bottom padding (was py-3/12px), same scope.
              className="border-x border-b border-grey-200 rounded-b-[6px] [&_th]:text-xs [&_th]:py-2"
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
        <div className="flex h-full w-[358px] shrink-0 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          {/* Rider KPI strip (2) — Idle Riders card removed per product (2026-07-09). */}
          <div className="flex shrink-0 gap-3 px-4 pb-1 pt-3">
            <StatCard compact label="Active Riders"   value={metrics?.activeRiders ?? "—"}   className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" isSelected={selectedKpi === "activeRiders"}   onClick={() => toggleKpi("activeRiders")} />
            <StatCard compact label="Inactive Riders" value={metrics?.inactiveRiders ?? "—"} className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" isSelected={selectedKpi === "inactiveRiders"} onClick={() => toggleKpi("inactiveRiders")} />
          </div>

          {/* Riders heading → cross-link to Rider management. */}
          <div className="shrink-0 px-4 pb-3 pt-0">
            <Link href="/riders" prefetch={false} className="text-[16px] font-bold leading-[20px] tracking-[0px] text-black hover:underline">
              Riders
            </Link>
          </div>

          {/* Rider status tabs */}
          <div className="shrink-0 px-4">
            <div className="flex items-center rounded-md border border-grey-200 bg-card px-1 py-1.5">
              {RIDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => setRiderTab(label)}
                  className={`flex-1 min-w-0 whitespace-nowrap rounded-sm px-0.5 py-[3px] text-center text-[11px] font-bold leading-4 transition-colors ${
                    riderTab === label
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

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px] border border-grey-200 bg-card">

                {(riderTab === "In Route" || riderTab === "Returning") ? (
                  <>
                    {/* Busy: 3-column table — Rider | Load | ETA */}
                    <div className="flex h-[89px] shrink-0 border-b border-grey-200">
                      <div className="flex w-[133px] shrink-0 flex-col justify-between px-4 py-4">
                        <span className="text-xs font-bold leading-[21px] text-foreground">Rider</span>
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
                        <span className="text-xs font-bold leading-[21px] text-foreground">Load</span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between px-4 py-4">
                        <span className="text-xs font-bold leading-[21px] text-foreground">ETA</span>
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
                      {pagedRiders.map(rider => (
                        <div key={rider.id} className="flex min-h-[42px] items-center py-2">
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
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="shrink-0 px-4 py-2">
                      <span className="text-xs font-bold leading-[21px] text-foreground">Rider</span>
                    </div>
                    <div className="shrink-0 px-4 pb-3">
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
                      {pagedRiders.map(rider => (
                        <div key={rider.id} className="flex min-h-[42px] items-center px-4 py-2">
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
              <div className="flex shrink-0 items-center justify-center gap-2 bg-card py-1">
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
                <PageSizeSelect
                  value={riderPageSize}
                  onChange={(n) => { setRiderPageSize(n); setRiderPage(1); }}
                  options={[20, 50, 100]}
                />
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
        storeId={activeStoreId || undefined}
        isReassignment={reassignOrder?.isReassignment ?? false}
        onReassigned={async (rider) => {
          if (!reassignOrder) return;
          const res = await reassignOrderRiderAction(reassignOrder.id, rider.id);
          // Re-throw so the drawer's CONFLICT handling fires (see order-actions).
          if (!res.ok) throw new ApiError(res.code, res.status, res.message);
          startTransition(() => router.refresh());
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
  value, onChange, onEnter, placeholder, icon, cls,
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  placeholder: string;
  icon: React.ReactNode;
  cls: string;
}) {
  return (
    <div className="flex items-center gap-1.5 border-b border-text-grey pb-1">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter?.(); } }}
        placeholder={placeholder}
        className={cls}
      />
      {icon}
    </div>
  );
}

// Date filter (Order Time / SLA End): native <input type="date">. Selecting a
// date navigates (URL-driven SSR). Value round-trips as "YYYY-MM-DD".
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

// Rider filter: a searchable combobox that sends the picked rider's id. Selecting
// navigates (URL-driven SSR). Menu renders through a portal (filter row lives in
// the table's overflow-hidden scroll container).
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
    <div className="flex shrink-0 items-center justify-center gap-2 bg-card py-1">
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
      <PageSizeSelect
        value={pageSize}
        onChange={onPageSize}
        options={[20, 50, 100]}
      />
    </div>
  );
}
