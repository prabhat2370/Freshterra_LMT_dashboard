"use client";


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

const ACTIVE_ORDER_STATUSES = new Set([
  "Assigned", "Picked", "Out for Delivery", "Reached Delivery",
  "Delivery in Progress", "Delivery Attempted",
]);

const MONITORING_LABEL: Record<MonitoringStatus, string> = {
  "On Time": "On Track",
  "At Risk": "At Risk",
  "Breach":  "Delayed",
};

const ORDER_STATUS_FILTER_OPTIONS: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery",
  "Delivery Attempted", "Delivered", "RTO", "Pickup Completed",
];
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
  const [editRecord, setEditRecord] = React.useState<RiderAttendanceRecord | null>(null);
  const openMarkAttendance = () => {
    const openPunch = rider.attendanceHistory.find((r) => r.checkInIso && !r.checkOutIso) ?? null;
    setEditRecord(openPunch);
    setAttendanceOpen(true);
  };
  const [canMarkAttendance, setCanMarkAttendance] = React.useState(false);

  React.useEffect(() => {
    const role = loadSession()?.role;
    setCanMarkAttendance(
      role !== null &&
      role !== undefined &&
      role !== "operations_manager" &&
      role !== "support_viewer"
    );
  }, []);

  const router = useRouter();
  const [selectedStore, setSelectedStore] = React.useState("");
  const [displayStoreId, setDisplayStoreId] = React.useState<string>(
    () => rider.homeStoreId ?? rider.homeStore ?? "",
  );
  const [changingStore, setChangingStore] = React.useState(false);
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
  const effectiveStoreId = selectedStore || displayStoreId;
  const storeName = (code: string) => stores.find((s) => s.store_id === code)?.name ?? code;
  const storeOptions = stores.filter((s) => s.active && s.store_id !== effectiveStoreId);
  const handleChangeStore = async () => {
    if (!selectedStore) return;
    setChangingStore(true);
    try {
      const res = await assignRiderToStoreAction(rider.uuid ?? rider.id, selectedStore);
      if (!res.ok) { toast.error(res.message || "Couldn't change home store."); return; }
      toast.success("Home store changed for today.");
      setDisplayStoreId(selectedStore);
      setSelectedStore("");
      router.refresh();
    } catch {
      toast.error("Couldn't change home store.");
    } finally {
      setChangingStore(false);
    }
  };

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
  const orderStatusOptions = ORDER_STATUS_FILTER_OPTIONS;
  const monitoringOptions = MONITORING_FILTER_OPTIONS;

  const filteredOrders = rider.currentOrders.filter((o) => {
    const note = orderFilters.note.trim().toLowerCase();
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

  const [orderPage, setOrderPage] = React.useState(1);
  const [orderPageSize, setOrderPageSize] = React.useState(20);
  const pagedOrders = filteredOrders.slice(
    (orderPage - 1) * orderPageSize,
    orderPage * orderPageSize,
  );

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

  const orderColumns: ColumnDef<RiderCurrentOrder>[] = [
    {
      id: "deliveryNote",
      header: "Delivery Note",
      width: "25%",
      cell: (row) => (
        <Link
          href={`/orders/${encodeURIComponent(row.orderId)}`}
          prefetch={false}
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {row.deliveryNote ?? `#${row.orderId.slice(-4).toUpperCase()}`}
        </Link>
      ),
    },
    {
      id: "orderStatus",
      header: "Order Status",
      width: "30%",
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          {row.kind === "RETURN" && (
            <span className="inline-flex h-4 items-center justify-center rounded-[4px] border border-status-pickup/40 bg-status-pickup/10 px-1 text-[9px] font-semibold uppercase leading-none tracking-wide text-status-pickup">
              Return
            </span>
          )}
          <StatusBadge status={row.status} label={row.statusLabel} className="min-w-[108px]" />
        </div>
      ),
    },
    {
      id: "date",
      header: "Date",
      width: "25%",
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
      <AutoRefresh paused={attendanceOpen || changingStore} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Deliveries" value={rider.totalDeliveries} className="h-[81px]" />
        <StatCard label="Today's Deliveries" value={rider.todaysDeliveries} className="h-[81px]" />
        <StatCard label="Success Rate" value={`${rider.successRate}%`} accent="brand" className="h-[81px]" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_371px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-3 text-sm font-bold leading-4 text-black">
              Rider profile
            </h2>
            <InfoFieldGrid
              fields={[
                { label: "Name", value: rider.name },
                { label: "Number", value: rider.phone },
                { label: "Home Store", value: rider.homeStore },
                { label: "Registration", value: rider.registration },
              ]}
            />
          </Card>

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

          <Card className="flex flex-col rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold leading-4 text-black">Management</h2>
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
                    shrinkToFit
                    hideScrollbar
                    className="rounded-[12px] border border-grey-200 bg-white"
                    pagination={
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

        <div className="flex flex-col gap-4">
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

          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">Actions</h2>
            <div className="flex flex-col gap-3">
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
                  {hasActiveOrder && (
                    <p className="text-xs text-text-grey">
                      Cannot change store while the rider has active orders.
                    </p>
                  )}
                </div>
              )}

              {!canMarkAttendance && (
                <p className="text-center text-xs text-text-grey">No actions available</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      <UpdateAttendanceDrawer
        open={attendanceOpen}
        onOpenChange={(o) => { setAttendanceOpen(o); if (!o) setEditRecord(null); }}
        riderId={rider.uuid ?? rider.id}
        riderName={rider.name}
        storeId={rider.homeStoreId}
        sessionId={editRecord?.sessionId}
        initialPunchIn={editRecord?.checkInIso}
        initialPunchOut={editRecord?.checkOutIso}
        initialReason={editRecord && editRecord.reason !== "—" ? editRecord.reason : ""}
        onUpdated={() => router.refresh()}
      />
    </main>
  );
}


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
          <dt className="text-xs font-normal text-black">{label}</dt>
          <dd className="mt-1 break-words text-xs font-bold leading-4 text-black">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function AttendanceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex h-[17px] items-center justify-between gap-3">
      <dt className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">{label}</dt>
      <dd className="text-sm font-bold text-foreground">{value}</dd>
    </div>
  );
}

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
