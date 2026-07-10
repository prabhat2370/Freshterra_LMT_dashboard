"use client";

// ─────────────────────────────────────────────────────────────────────────────
// PortView — interactive body of the Rider detail / Port View screen (§5.5).
// DEV D. Boundary: src/app/(dashboard)/riders/[id]/** ONLY.
//
// Renders the §5.5 body regions IN SPEC ORDER:
//   3. KPI strip — 3 StatCards (Total Deliveries · Today's Deliveries · Success Rate).
//   4. Two-column body:
//      LEFT  — Rider profile (12-field InfoFieldGrid, 3-col) ·
//              Performance (Last 30 Days, 4 StatCards incl. Failed) ·
//              Management (Orders / Attendance tabs; Orders = 4-col DataTable
//              with a Status StatusBadge cell; Attendance tab = §9 Q11 GAP →
//              labeled placeholder).
//      RIGHT — Today's Attendance card · Actions card hosting the "Mark
//              Attendance" drawer trigger (§5.6) + "Change Home store" action.
//
// The Update Attendance drawer is the BUILT shared component
// (riders/update-attendance-drawer.tsx, 719px preset already applied) — imported,
// NOT forked (CONSTRAINTS).
//
// a11y: tabs are a keyboard-navigable tablist (Arrow/Home/End, roving tabindex,
// aria-selected/controls/labelledby); profile grid is a <dl>; headings are
// semantic. Tokens only — no hex.
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import Link from "next/link";
import { Download } from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { FilterTextInput, FilterSelect, FilterDateInput, type FilterSelectOption } from "@/app/(dashboard)/riders/roster-filters";
import { RosterPagination } from "@/app/(dashboard)/riders/roster-pagination";
import { UpdateAttendanceDrawer } from "@/app/(dashboard)/riders/update-attendance-drawer";
import type { RiderDetail, RiderCurrentOrder, RiderAttendanceRecord, MonitoringStatus, OrderStatus } from "@/types/dashboard";
import { cn, downloadBlob } from "@/lib/utils";
import { loadSession } from "@/lib/auth/session";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  assignRiderToStoreAction,
  exportRiderShipmentsCsvAction,
  exportRiderAttendanceCsvAction,
} from "@/lib/server-actions";
import type { RawStoreListItem } from "@/lib/api/adapters";

// Order lifecycle states that block a same-day store change (PRD §5.5): a rider
// mid-delivery can't be reassigned. Terminal/idle states are safe.
const ACTIVE_ORDER_STATUSES = new Set([
  "Assigned", "Picked", "Out for Delivery", "Reached Delivery",
  "Delivery in Progress", "Delivery Attempted",
]);

// SLA/monitoring value → the Orders sub-table's display label (matches the
// dashboard board: On Time→"On Track", Breach→"Delayed").
const MONITORING_LABEL: Record<MonitoringStatus, string> = {
  "On Time": "On Track",
  "At Risk": "At Risk",
  "Breach":  "Delayed",
};

// Full option lists for the Orders sub-table filter dropdowns — every selectable
// status is offered regardless of what's on the current page (not derived from the
// loaded rows). "Order Status" mirrors the dashboard board's canonical list.
const ORDER_STATUS_FILTER_OPTIONS: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery",
  "Delivery Attempted", "Delivered", "RTO", "Pickup Completed",
];
// "Status" (SLA) filter — all three monitoring values, shown with display labels.
const MONITORING_FILTER_OPTIONS: FilterSelectOption[] = (
  ["On Time", "At Risk", "Breach"] as MonitoringStatus[]
).map((s) => ({ label: MONITORING_LABEL[s], value: s }));

type ManagementTab = "orders" | "attendance";

const MANAGEMENT_TABS: { id: ManagementTab; label: string }[] = [
  { id: "orders", label: "Orders" },
  { id: "attendance", label: "Attendance" },
];

export function PortView({ rider, stores }: { rider: RiderDetail; stores: RawStoreListItem[] }) {
  const [tab, setTab] = React.useState<ManagementTab>("orders");
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);
  // Today's latest entry — used only to PREFILL the drawer (so the admin can add a
  // punch-out to the current punch-in without retyping). Each save APPENDS a new
  // attendance entry (append-only history); we never edit in place.
  const [editRecord, setEditRecord] = React.useState<RiderAttendanceRecord | null>(null);
  const openMarkAttendance = () => {
    const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const todaySession = rider.attendanceHistory.find((r) => r.dateDay === todayKey) ?? null;
    setEditRecord(todaySession); // newest-first → most recent entry for today
    setAttendanceOpen(true);
  };
  const [canMarkAttendance, setCanMarkAttendance] = React.useState(false);

  React.useEffect(() => {
    const role = loadSession()?.role;
    // PRD: Dispatcher = can act; Operations/Admin (operations_manager, support_viewer) = view-only NO CTAs
    setCanMarkAttendance(
      role !== null &&
      role !== undefined &&
      role !== "operations_manager" &&
      role !== "support_viewer"
    );
  }, []);

  // Change Home store for today (B5/C3). Stores come from GET /rider/stores;
  // omitting valid_until on assign-to-store makes the change auto-revert at IST
  // EOD ("for today"). PRD: disabled while the rider has an active order.
  const router = useRouter();
  // Stores for the "Change Home store" dropdown — fetched SERVER-side (passed in).
  const [selectedStore, setSelectedStore] = React.useState("");
  // The store shown in the Home Store field — defaults to the rider's current
  // (home) store; updated to the newly-picked store after a successful "for today"
  // change so the field reflects today's store. Client-side only: the read
  // endpoints return the permanent home store, so this reverts on a full reload
  // until the backend surfaces the active day-assignment (see backend-gaps).
  const [displayStoreId, setDisplayStoreId] = React.useState<string>(
    () => rider.homeStoreId ?? rider.homeStore ?? "",
  );
  const [changingStore, setChangingStore] = React.useState(false);
  // ✅ RP5/RP6 — Management "Download" exports the ACTIVE tab as CSV (Orders →
  // shipments report, Attendance → attendance report).
  const [downloading, setDownloading] = React.useState(false);
  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      const riderId = rider.uuid ?? rider.id;
      const res = tab === "orders"
        ? await exportRiderShipmentsCsvAction(riderId)
        : await exportRiderAttendanceCsvAction(riderId);
      if (!res.ok) { toast.error(res.message || "Couldn't download the report."); return; }
      const name = tab === "orders" ? `rider-${rider.id}-orders.csv` : `rider-${rider.id}-attendance.csv`;
      downloadBlob(new Blob([res.data], { type: "text/csv;charset=utf-8" }), name);
    } catch {
      toast.error("Couldn't download the report.");
    } finally {
      setDownloading(false);
    }
  };

  const hasActiveOrder = rider.currentOrders.some((o) => ACTIVE_ORDER_STATUSES.has(o.status));
  // The store currently shown in the field: a pending pick, else the effective
  // store (home by default; today's pick after a successful change).
  const effectiveStoreId = selectedStore || displayStoreId;
  const storeName = (code: string) => stores.find((s) => s.store_id === code)?.name ?? code;
  // Active stores the rider can switch TO — the one already in the field is excluded.
  const storeOptions = stores.filter((s) => s.active && s.store_id !== effectiveStoreId);
  const handleChangeStore = async () => {
    if (!selectedStore) return;
    setChangingStore(true);
    try {
      const res = await assignRiderToStoreAction(rider.uuid ?? rider.id, selectedStore); // no valid_until → today only
      if (!res.ok) { toast.error(res.message || "Couldn't change home store."); return; }
      toast.success("Home store changed for today.");
      setDisplayStoreId(selectedStore); // reflect today's store in the field
      setSelectedStore("");
      router.refresh();
    } catch {
      toast.error("Couldn't change home store.");
    } finally {
      setChangingStore(false);
    }
  };

  // Orders sub-table filters. The order list is fetched whole (rider.currentOrders),
  // so all four filters apply client-side (Delivery Note substring, Order Status /
  // Status exact, Date by IST day). Any filter change resets to page 1.
  const [orderFilters, setOrderFilters] = React.useState({
    note: "",
    orderStatus: "",
    date: "",
    monitoring: "",
  });
  const setOrderFilter = (key: keyof typeof orderFilters, value: string) => {
    setOrderFilters((prev) => ({ ...prev, [key]: value }));
    setOrderPage(1);
  };
  // Both filter dropdowns list every selectable status (module-level canonical
  // lists) rather than only the values present on the current page.
  const orderStatusOptions = ORDER_STATUS_FILTER_OPTIONS;
  const monitoringOptions = MONITORING_FILTER_OPTIONS;

  const filteredOrders = rider.currentOrders.filter((o) => {
    const note = orderFilters.note.trim().toLowerCase();
    // Match what the column DISPLAYS: the ERP delivery note first (e.g.
    // "DN-BIG-2392103-10"), then the orderId / #XXXX fallback for older rows.
    const noteHit =
      !note ||
      (o.deliveryNote?.toLowerCase().includes(note) ?? false) ||
      o.orderId.toLowerCase().includes(note) ||
      o.orderId.slice(-4).toLowerCase().includes(note.replace(/^#/, ""));
    return (
      noteHit &&
      (!orderFilters.orderStatus || o.status === orderFilters.orderStatus) &&
      (!orderFilters.monitoring ||
        (o.monitoringKnown && o.monitoringStatus === orderFilters.monitoring)) &&
      (!orderFilters.date || o.dateDay === orderFilters.date)
    );
  });

  // Client-side pagination for the orders sub-table (matches the Rider-management
  // RosterPagination control).
  const [orderPage, setOrderPage] = React.useState(1);
  const [orderPageSize, setOrderPageSize] = React.useState(20);
  const pagedOrders = filteredOrders.slice(
    (orderPage - 1) * orderPageSize,
    orderPage * orderPageSize,
  );

  // Attendance sub-table: date filter (by IST day) + client-side pagination.
  const [attDateFilter, setAttDateFilterRaw] = React.useState("");
  const [attPage, setAttPage] = React.useState(1);
  const [attPageSize, setAttPageSize] = React.useState(20);
  const setAttDateFilter = (v: string) => {
    setAttDateFilterRaw(v);
    setAttPage(1);
  };
  const filteredAttendance = rider.attendanceHistory.filter(
    (a) => !attDateFilter || a.dateDay === attDateFilter,
  );
  const pagedAttendance = filteredAttendance.slice(
    (attPage - 1) * attPageSize,
    attPage * attPageSize,
  );

  // §5.5 Management attendance sub-table — Date(144px) + six 130px columns.
  const attCell = "text-[13px] text-black";
  const attendanceColumns: ColumnDef<RiderAttendanceRecord>[] = [
    { id: "date", header: "Date", width: "144px", cell: (r) => <span className={attCell}>{r.date}</span> },
    { id: "checkIn", header: "Check-in time", width: "130px", cell: (r) => <span className={attCell}>{r.checkIn}</span> },
    { id: "checkOut", header: "Check-out time", width: "130px", cell: (r) => <span className={attCell}>{r.checkOut}</span> },
    {
      id: "hoursWorked",
      header: (
        <span className="flex flex-col leading-[1.2]">
          <span>Hours Worked</span>
          <span className="text-[11px] font-normal text-text-grey">(Excluding Break)</span>
        </span>
      ),
      width: "130px",
      cell: (r) => <span className={attCell}>{r.hoursWorked}</span>,
    },
    { id: "breakTime", header: "Break Time", width: "130px", cell: (r) => <span className={attCell}>{r.breakTime}</span> },
    { id: "inactiveTime", header: "Inactive Time", width: "130px", cell: (r) => <span className={attCell}>{r.inactiveTime}</span> },
    { id: "manualMark", header: "Manual Mark", width: "130px", cell: (r) => <span className={attCell}>{r.manualMark ? "Yes" : "No"}</span> },
    { id: "reason", header: "Reason", width: "138px", cell: (r) => <span className={cn(attCell, "whitespace-normal")}>{r.reason}</span> },
  ];

  // Only the Date column carries a filter input (DD-MM-YYYY); the rest are null.
  const attendanceFilterRow: (React.ReactNode | null)[] = [
    <FilterDateInput
      key="a-date"
      value={attDateFilter}
      onChange={setAttDateFilter}
      ariaLabel="Filter attendance by date"
    />,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ];

  // §5.5 Management orders sub-table — 4 columns: Delivery Note, Order Status
  // (order lifecycle), Date, Status (SLA/monitoring). Both status columns render
  // as pills; the filter row below is wired client-side against filteredOrders.
  const orderColumns: ColumnDef<RiderCurrentOrder>[] = [
    {
      id: "deliveryNote",
      header: "Delivery Note",
      width: "25%",
      // Clicking the delivery-note id opens that order's detail page. Order ids
      // contain '#' → encode the segment (HOUSE RULE).
      cell: (row) => (
        <Link
          href={`/orders/${encodeURIComponent(row.orderId)}`}
          // FRES-796: disable route prefetch. App Router prefetches every in-view
          // <Link> target, and /orders/[id]'s server component runs fetchOrderById
          // → GET /shipments/:id — so each order row in this rider's table silently
          // fired a per-order detail call. prefetch={false} defers that fetch to the
          // click, matching the dashboard listing fix.
          prefetch={false}
          // Caption / Manrope Regular 12px / 140% / #0D3D9A per Figma.
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {/* Match the Dashboard board: show the ERP delivery note, #XXXX fallback. */}
          {row.deliveryNote ?? `#${row.orderId.slice(-4).toUpperCase()}`}
        </Link>
      ),
    },
    {
      id: "orderStatus",
      header: "Order Status",
      width: "30%",
      // Order lifecycle from the backend `state` field (e.g. Out for Delivery,
      // Delivered), rendered as a solid status pill per Figma.
      cell: (row) => <StatusBadge status={row.status} className="w-[108px]" />,
    },
    {
      id: "date",
      header: "Date",
      width: "25%",
      // Caption / Manrope Regular 12px / 140% / #000000 per Figma.
      cell: (row) => (
        <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
          {row.date}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      width: "20%",
      // SLA/monitoring health (On Track=green, At Risk=amber, Delayed=red) —
      // Figma: fixed 108×20px pill. BACKEND GAP: the rider-shipments payload does
      // not send sla_status yet, so monitoringKnown is false and we render a
      // neutral "—" until the backend adds it (mirrors the dashboard board).
      cell: (row) =>
        row.monitoringKnown ? (
          <StatusBadge
            status={row.monitoringStatus}
            label={MONITORING_LABEL[row.monitoringStatus]}
            className="w-[108px]"
          />
        ) : (
          <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
            —
          </span>
        ),
    },
  ];

  // Underlined filter inputs — same style as the Rider-management roster
  // (FilterTextInput / FilterSelect). Aligned to the columns: Delivery Note
  // search, Order Status select, Date, Status (SLA) select.
  const orderFilterRow = [
    <FilterTextInput
      key="f-note"
      value={orderFilters.note}
      onChange={(v) => setOrderFilter("note", v)}
      placeholder="Search Delivery Note"
      ariaLabel="Search by delivery note"
    />,
    <FilterSelect
      key="f-order-status"
      value={orderFilters.orderStatus}
      onChange={(v) => setOrderFilter("orderStatus", v)}
      placeholder="Select"
      ariaLabel="Filter by order status"
      options={orderStatusOptions}
    />,
    <FilterDateInput
      key="f-date"
      value={orderFilters.date}
      onChange={(v) => setOrderFilter("date", v)}
      ariaLabel="Filter orders by date"
    />,
    <FilterSelect
      key="f-status"
      value={orderFilters.monitoring}
      onChange={(v) => setOrderFilter("monitoring", v)}
      placeholder="Status"
      ariaLabel="Filter by status"
      options={monitoringOptions}
    />,
  ];

  return (
    <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 py-4">
      {/* FRES-812: 2-min background poll; paused during an attendance edit / store change. */}
      <AutoRefresh paused={attendanceOpen || changingStore} />
      {/* ── Region 3: KPI strip — 3 cards (§5.5 CORRECTED from 2) ──────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Deliveries" value={rider.totalDeliveries} className="h-[81px]" />
        <StatCard label="Today's Deliveries" value={rider.todaysDeliveries} className="h-[81px]" />
        <StatCard label="Success Rate" value={`${rider.successRate}%`} accent="brand" className="h-[81px]" />
      </div>

      {/* ── Region 4: two-column body (main ~931 / aside ~371, §5.5) ───────── */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_371px]">
        {/* ── LEFT COLUMN ─────────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Rider profile — 12-field InfoFieldGrid, 3 cols × 4 rows (§5.5). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            {/* VISUAL-QA (PV-08): sentence case "Rider profile". */}
            <h2 className="mb-3 text-sm font-bold leading-4 text-black">
              Rider profile
            </h2>
            {/* Client feedback: show only Name, Number, Home Store & Registration.
                The vehicle/identity/bank fields (Type, Brand, PAN, Aadhar, DL, bank)
                were removed — most are backend "—" on stage anyway (see backend-gaps). */}
            <InfoFieldGrid
              fields={[
                { label: "Name", value: rider.name },
                { label: "Number", value: rider.phone },
                { label: "Home Store", value: rider.homeStore },
                { label: "Registration", value: rider.registration },
              ]}
            />
          </Card>

          {/* Performance (Last 30 Days) — 4 KPI cards incl. Failed (§5.5
              CORRECTED from 3). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-sm font-bold leading-4 text-black">
              Performance (Last 30 Days)
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Total" value={rider.perfTotal} className="h-[81px]" />
              <StatCard label="On Time" value={rider.perfOnTime} accent="brand" className="h-[81px]" />
              <StatCard label="Late" value={rider.perfLate} accent="warn" className="h-[81px]" />
              <StatCard label="Failed" value={rider.perfFailed} accent="danger" className="h-[81px]" />
            </div>
          </Card>

          {/* Management — heading + Download btn + Orders/Attendance tabs +
              DataTable (§5.5). */}
          <Card className="flex flex-col rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold leading-4 text-black">Management</h2>
              {/* ✅ RP5/RP6 — exports the active tab (Orders / Attendance) as CSV. */}
              <Button
                type="button"
                variant="default"
                size="icon"
                aria-label={tab === "orders" ? "Download order report" : "Download attendance report"}
                disabled={downloading}
                onClick={handleDownloadReport}
                className="h-8 w-8 bg-brand-400 hover:bg-brand-400/90"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {/* Orders / Attendance tabs (§5.5). Keyboard-navigable tablist. */}
            <ManagementTabs value={tab} onChange={setTab} />

            <div className="mt-3 min-h-0">
              {tab === "orders" ? (
                <div
                  id="management-panel-orders"
                  role="tabpanel"
                  aria-labelledby="management-tab-orders"
                  tabIndex={0}
                >
                  <DataTable<RiderCurrentOrder>
                    columns={orderColumns}
                    rows={pagedOrders}
                    getRowId={(row, i) => `${row.orderId}-${i}`}
                    ariaLabel="Rider current orders"
                    emptySlot="No current orders."
                    filterRow={orderFilterRow}
                    // Figma: the orders table sits in a white, 1px-bordered,
                    // 12px-radius container that hugs its content height. No
                    // horizontal scrollbar (the 4 columns never overflow).
                    shrinkToFit
                    hideScrollbar
                    className="rounded-[12px] border border-grey-200 bg-white"
                    pagination={
                      // §5.5 footer "Page ◄ [1] ► 5▾" — same control as the Rider
                      // Management roster (RosterPagination), 5/10 rows per page.
                      <RosterPagination
                        page={orderPage}
                        pageSize={orderPageSize}
                        totalCount={filteredOrders.length}
                        onPageChange={setOrderPage}
                        onPageSizeChange={(s) => {
                          setOrderPageSize(s);
                          setOrderPage(1);
                        }}
                        pageSizeOptions={[20, 50, 100]}
                        ariaLabel="Rider orders pagination"
                      />
                    }
                  />
                </div>
              ) : (
                <div
                  id="management-panel-attendance"
                  role="tabpanel"
                  aria-labelledby="management-tab-attendance"
                  tabIndex={0}
                >
                  {/* Attendance history table (§5.5): Date(144px) + six 130px
                      columns, white 1px-bordered 12px-radius container that hugs
                      its content; horizontal scrollbar kept (columns overflow). */}
                  <DataTable<RiderAttendanceRecord>
                    columns={attendanceColumns}
                    rows={pagedAttendance}
                    getRowId={(row, i) => `${row.date}-${i}`}
                    ariaLabel="Rider attendance history"
                    emptySlot="No attendance records."
                    filterRow={attendanceFilterRow}
                    shrinkToFit
                    rowHeightPx={45}
                    headerHeightPx={45}
                    className="rounded-[12px] border border-grey-200 bg-white"
                    pagination={
                      <RosterPagination
                        page={attPage}
                        pageSize={attPageSize}
                        totalCount={filteredAttendance.length}
                        onPageChange={setAttPage}
                        onPageSizeChange={(s) => {
                          setAttPageSize(s);
                          setAttPage(1);
                        }}
                        pageSizeOptions={[20, 50, 100]}
                        ariaLabel="Rider attendance pagination"
                      />
                    }
                  />
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          {/* Today's Attendance card (§5.5 NEW) — label/value rows (NOT
              StatCard, per §5.5 component mapping). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">
              Today&apos;s Attendance
            </h2>
            <dl className="flex flex-col gap-3">
              <AttendanceRow label="Check-in" value={rider.todayAttendance.checkIn} />
              <AttendanceRow label="Check-out" value={rider.todayAttendance.checkOut} />
              <AttendanceRow
                label="Hours Worked"
                value={rider.todayAttendance.hoursWorked}
              />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">Status</dt>
                <dd>
                  {/* VISUAL-QA (fix B): design copy shows "Present" in this badge.
                      gap: the data model uses presence status "Active" (green) for
                      a rider who is on shift today — map Active→"Present" for DISPLAY
                      only (keeps the green treatment + the central status map intact). */}
                  <StatusBadge
                    status={rider.todayAttendance.status}
                    label={
                      rider.todayAttendance.status === "Active"
                        ? "Present"
                        : undefined
                    }
                    className="w-[66px]"
                  />
                </dd>
              </div>
            </dl>
          </Card>

          {/* Actions card (§5.5 NEW) — VISUAL-QA (fix B): two buttons per design,
              NO black fills:
                • outline-green "Mark Attendance" → opens the §5.6 drawer (was a
                  black-filled "Update Attendance" — label + treatment corrected
                  by screenshot QA).
                • filled brand-green primary "Change Home store for today" (no-op
                  — interaction not designed; gap-commented).
              The prior pure-display Home Store chevron selector + secondary "View
              Full History" button were not in the design and are removed. */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">Actions</h2>
            <div className="flex flex-col gap-3">
              {/* Mark Attendance — lm_store_manager | lm_ops_admin only */}
              {canMarkAttendance && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-full rounded-md border-[1.5px] border-[#18532F] text-[14px] font-bold leading-[16px] tracking-[0%] text-[#18532F] hover:bg-[#18532F]/5"
                  onClick={openMarkAttendance}
                >
                  Mark Attendance
                </Button>
              )}

              {/* Home Store selector — lm_store_manager | lm_ops_admin only */}
              {canMarkAttendance && (
                <div className="flex flex-col gap-2">
                  <span className="text-[14px] font-medium leading-[16px] text-black">
                    Home Store:
                  </span>
                  <Select value={effectiveStoreId || undefined} onValueChange={setSelectedStore} disabled={hasActiveOrder}>
                    <SelectTrigger
                      className="h-10 w-full text-[14px]"
                      title={hasActiveOrder ? "Cannot change store while rider has active orders." : undefined}
                    >
                      {/* Show the rider's current store in the field (not a placeholder);
                          after a "for today" change it shows the newly-selected store. */}
                      <span className={effectiveStoreId ? "text-black" : "text-text-grey"}>
                        {effectiveStoreId ? storeName(effectiveStoreId) : "Select home store"}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      {storeOptions.map((s) => (
                        <SelectItem key={s.store_id} value={s.store_id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    onClick={handleChangeStore}
                    disabled={!selectedStore || changingStore || hasActiveOrder}
                    title={hasActiveOrder ? "Cannot change store while rider has active orders." : undefined}
                    className="h-10 w-full rounded-md bg-[#18532F] text-[14px] font-bold leading-[16px] tracking-[0%] text-white hover:bg-[#18532F]/90 disabled:opacity-60"
                  >
                    {changingStore ? "Changing…" : "Change Home store for today"}
                  </Button>
                  {/* §5.5: explain WHY the control is disabled (was silent — only
                      the button carried a hover tooltip). */}
                  {hasActiveOrder && (
                    <p className="text-xs text-text-grey">
                      Cannot change store while the rider has active orders.
                    </p>
                  )}
                </div>
              )}

              {/* Fallback — no actions available for this role */}
              {!canMarkAttendance && (
                <p className="text-center text-xs text-text-grey">No actions available</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* §5.6 Update Attendance drawer — BUILT shared component (719px preset),
          hosted here per §5.5. Triggered by the Actions-card button. */}
      <UpdateAttendanceDrawer
        open={attendanceOpen}
        onOpenChange={(o) => { setAttendanceOpen(o); if (!o) setEditRecord(null); }}
        // mark-present keys on the backend uuid, not the display code.
        riderId={rider.uuid ?? rider.id}
        riderName={rider.name}
        // mark-present requires store_id — use the rider's store (the dispatcher's
        // session store is empty for cross-store ops-admin).
        storeId={rider.homeStoreId}
        // Prefill from today's latest entry (so the punch-out can be added to the
        // current punch-in); submit APPENDS a new entry rather than editing.
        initialPunchIn={editRecord?.checkInIso}
        initialPunchOut={editRecord?.checkOutIso}
        initialReason={editRecord && editRecord.reason !== "—" ? editRecord.reason : ""}
        // Re-pull the profile so Today's Attendance + history reflect the change.
        onUpdated={() => router.refresh()}
      />
    </main>
  );
}

// ─── Local composites (Port-View only; not shared primitives) ────────────────

/**
 * InfoFieldGrid (§3, used by §5.2/§5.5): small grey label over bold value.
 * 4-col on desktop — the Rider profile now shows Name · Number · Home Store ·
 * Registration on a single evenly-divided row. Semantic <dl> (a11y).
 */
function InfoFieldGrid({
  fields,
  rowBreakAt,
}: {
  fields: { label: string; value: string }[];
  rowBreakAt?: number[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
      {fields.map(({ label, value }, i) => (
        <div key={label} className={cn("min-w-0", rowBreakAt?.includes(i) && "mt-[17px]")}>
          {/* VISUAL-QA (PV-09): Rider-profile field labels are BLACK (the
              design's black/grey asymmetry vs the grey Attendance labels). */}
          <dt className="text-xs font-normal text-black">{label}</dt>
          <dd className="mt-1 break-words text-xs font-bold leading-4 text-black">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A label/value row in the Today's Attendance card (§5.5). */
function AttendanceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex h-[17px] items-center justify-between gap-3">
      {/* Caption / Manrope Regular 12px / 140% / #9EA2AE (text-grey) per Figma. */}
      <dt className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">{label}</dt>
      <dd className="text-sm font-bold text-foreground">{value}</dd>
    </div>
  );
}

/**
 * ManagementTabs — keyboard-navigable Orders/Attendance tablist (§5.5).
 * Roving tabindex, Arrow/Home/End navigation, aria-selected; active tab gets the
 * forest-green fill per the §3 TabSegment pattern.
 */
function ManagementTabs({
  value,
  onChange,
}: {
  value: ManagementTab;
  onChange: (t: ManagementTab) => void;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const last = MANAGEMENT_TABS.length - 1;
    let next = index;
    if (e.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    onChange(MANAGEMENT_TABS[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Management view"
      className="flex h-9 w-full items-center gap-[10px] rounded-md border border-grey-200 px-1.5"
    >
      {MANAGEMENT_TABS.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`management-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`management-panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "flex-1 rounded px-3 py-1 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              active
                ? "bg-brand-500 text-status-fg"
                : "text-text-secondary hover:bg-transparent",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
