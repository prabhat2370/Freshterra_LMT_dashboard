"use client";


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
import { buildDashboardQuery, applyStatusFilter, applyTabFilter } from "./url-state";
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

const STATUS_FILTER_OPTIONS: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery",
  "Delivery Attempted", "Delivered", "RTO", "RTO Complete",
];

const ASSIGNABLE_STATUSES: readonly OrderStatus[] = ["Ready", "Assigned"];

interface DashboardViewProps {
  filters:           OrderFilters;
  riderTab:          RiderShiftTab;
  ordersData:        OrdersResponse | null;
  metrics:           DashboardMetrics | null;
  ridersData:        RidersResponse | null;
  storeList:         RawStoreListItem[];
  riderOptions:      { id: string; name: string }[];
  autoAssignEnabled: boolean;
}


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

  const [riderTab, setRiderTab] = useState<RiderShiftTab>(initialRiderTab);

  const pushState = useCallback(
    (f: OrderFilters, rt: RiderShiftTab) => {
      const qs = buildDashboardQuery(f, rt);
      startTransition(() => router.push(qs ? `/dashboard?${qs}` : "/dashboard"));
    },
    [router],
  );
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
  const [canToggleAutoAssign, setCanToggleAutoAssign] = useState(false);
  const [autoAssignReadOnly,  setAutoAssignReadOnly]  = useState(false);
  const [canAssignRider, setCanAssignRider] = useState(false);
  useEffect(() => {
    const r = loadSession()?.role;
    setCanToggleAutoAssign(r === "lm_store_manager" || r === "lm_ops_admin");
    setAutoAssignReadOnly(r === "lm_dispatcher");
    setCanAssignRider(r === "lm_dispatcher" || r === "lm_store_manager" || r === "lm_ops_admin");
  }, []);

  const [autoAssign,     setAutoAssign]     = useState(autoAssignEnabled);
  const [autoAssignBusy, setAutoAssignBusy] = useState(false);
  const [pendingToggle,  setPendingToggle]  = useState<boolean | null>(null);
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
        setAutoAssign(!next);
        toast.error(res.message || "Couldn't update auto-assignment.");
        return;
      }
      toast.success(next ? "Auto-assignment enabled." : "Auto-assignment paused.");
      startTransition(() => router.refresh());
    } catch {
      setAutoAssign(!next);
      toast.error("Couldn't update auto-assignment.");
    } finally {
      setAutoAssignBusy(false);
    }
  };

  const [reassignOrder, setReassignOrder] = useState<{
    id: string;
    contextLabel: string;
    isReassignment: boolean;
  } | null>(null);

  const [riderPage,       setRiderPage]       = useState(1);
  const [riderPageSize,   setRiderPageSize]   = useState(20);
  const [riderBusySearch, setRiderBusySearch] = useState("");
  const [riderEtaFilter,  setRiderEtaFilter]  = useState("");

  const [selectedKpi, setSelectedKpi] = useState<string | null>(null);
  const toggleKpi = (key: string) => setSelectedKpi(prev => (prev === key ? null : key));

  const [orderIdInput, setOrderIdInput] = useState(filters.orderId);
  const [addressInput, setAddressInput] = useState(filters.address);
  useEffect(() => { setOrderIdInput(filters.orderId); }, [filters.orderId]);
  useEffect(() => { setAddressInput(filters.address); }, [filters.address]);
  const searchOrderId = useDebouncedCallback((v: string) => setFilter("orderId", v.trim()));
  const searchAddress = useDebouncedCallback((v: string) => setFilter("address", v.trim()));

  const orders      = ordersData?.orders     ?? [];
  const visibleOrders = orders;
  const tabCounts   = ordersData?.tabCounts;
  const riderSectionKey = riderTab === "Assigned" ? "assigned" : riderTab === "In Route" ? "inRoute" : riderTab === "Returning" ? "returning" : riderTab === "On Break" ? "onBreak" : "available";
  const riders      = ridersData?.sections?.[riderSectionKey] ?? ridersData?.riders ?? [];
  const riderCounts = ridersData?.tabCounts;
  const totalOrders = ordersData?.totalCount ?? 0;
  const totalPages  = Math.max(1, Math.ceil(totalOrders / filters.pageSize));
  const activeStoreId = filters.storeId || storeList[0]?.store_id || "";

  useEffect(() => { setRiderPage(1); }, [riderTab, riderBusySearch, riderEtaFilter]);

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
    { label: "Return",      count: tabCounts?.return     ?? 0 },
    { label: "All",         count: tabCounts?.all        ?? 0 },
  ];

  const RIDER_TABS: { label: RiderShiftTab; count: number }[] = [
    { label: "Available", count: riderCounts?.available ?? 0 },
    { label: "Assigned",  count: riderCounts?.assigned  ?? 0 },
    { label: "In Route",  count: riderCounts?.inRoute   ?? 0 },
    { label: "Returning", count: riderCounts?.returning ?? 0 },
    { label: "On Break",  count: riderCounts?.onBreak   ?? 0 },
  ];

  const orderColumns: ColumnDef<Order>[] = [
    {
      id: "id", header: "Delivery Note", width: "143px",
      cell: (o) => (
        <Link
          href={`/orders/${encodeURIComponent(o.shipmentId ?? o.id)}`}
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
    { id: "status", header: "Status", width: "172px",
      cell: (o) => (
        <div className="flex flex-col items-start gap-1">
          {o.kind === "RETURN" && (
            <span className="inline-flex h-4 items-center justify-center rounded-[4px] border border-status-pickup/40 bg-status-pickup/10 px-1 text-[9px] font-semibold uppercase leading-none tracking-wide text-status-pickup">
              Return
            </span>
          )}
          <StatusBadge status={o.status} label={o.statusLabel} className="min-w-[108px]" />
        </div>
      ) },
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
      onChange={(v) => pushState(applyStatusFilter(filters, v), riderTab)}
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
      options={[
        { label: "On Track", value: "On Time" },
        { label: "At Risk", value: "At Risk" },
        { label: "Delayed", value: "Breach" },
      ]}
    />,
    null,
  ];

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

      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden bg-grey-100 px-6 pb-4 pt-3">

        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          <div className="flex shrink-0 gap-3 px-4 py-3">
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Orders Today"   value={metrics?.ordersToday ?? "—"}                   isSelected={selectedKpi === "ordersToday"}   onClick={() => toggleKpi("ordersToday")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Completion"     value={metrics ? `${metrics.completionPct}%` : "—"}   isSelected={selectedKpi === "completion"}    onClick={() => toggleKpi("completion")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Orders at Risk" value={metrics?.ordersAtRisk ?? "—"} accent="warn"    isSelected={selectedKpi === "ordersAtRisk"}  onClick={() => toggleKpi("ordersAtRisk")} />
            <StatCard compact className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" label="Breaches"       value={metrics?.breaches ?? "—"}     accent="danger"  isSelected={selectedKpi === "breaches"}      onClick={() => toggleKpi("breaches")} />
          </div>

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

          <div className="shrink-0 pb-2 pl-4 pr-[130px]">
            <div className="flex w-full rounded-md border border-grey-200 bg-card p-1.5">
              {ORDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => pushState(applyTabFilter(filters, label), riderTab)}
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

        <div className="flex h-full w-[460px] shrink-0 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">

          <div className="flex shrink-0 gap-3 px-4 pb-1 pt-3">
            <StatCard compact label="Active Riders"   value={metrics?.activeRiders ?? "—"}   className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" isSelected={selectedKpi === "activeRiders"}   onClick={() => toggleKpi("activeRiders")} />
            <StatCard compact label="Inactive Riders" value={metrics?.inactiveRiders ?? "—"} className="h-[40px] p-1 gap-0 justify-center items-center text-center overflow-hidden" isSelected={selectedKpi === "inactiveRiders"} onClick={() => toggleKpi("inactiveRiders")} />
          </div>

          <div className="shrink-0 px-4 pb-3 pt-0">
            <Link href="/riders" prefetch={false} className="text-[16px] font-bold leading-[20px] tracking-[0px] text-black hover:underline">
              Riders
            </Link>
          </div>

          <div className="shrink-0 px-4">
            <div className="flex items-center rounded-md border border-grey-200 bg-card px-1 py-1.5">
              {RIDER_TABS.map(({ label, count }) => (
                <button
                  key={label}
                  onClick={() => setRiderTab(label)}
                  className={`flex-1 min-w-0 whitespace-nowrap rounded-sm px-1 py-[3px] text-center text-[11px] font-bold leading-4 transition-colors ${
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

          <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-4">
            <div className="flex h-full flex-col">

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px] border border-grey-200 bg-card">

                {(riderTab === "In Route" || riderTab === "Returning") ? (
                  <>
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

      </div>

      <ReassignRiderDrawer
        open={!!reassignOrder}
        onOpenChange={(open) => { if (!open) setReassignOrder(null); }}
        contextLabel={reassignOrder?.contextLabel}
        storeId={activeStoreId || undefined}
        isReassignment={reassignOrder?.isReassignment ?? false}
        onReassigned={async (rider) => {
          if (!reassignOrder) return;
          const res = await reassignOrderRiderAction(reassignOrder.id, rider.id);
          if (!res.ok) throw new ApiError(res.code, res.status, res.message);
          startTransition(() => router.refresh());
        }}
      />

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
