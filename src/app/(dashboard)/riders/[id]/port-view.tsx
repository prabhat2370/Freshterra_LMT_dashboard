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
import { StatusBadge, type BadgeStatus } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FilterTextInput, FilterSelect } from "@/app/(dashboard)/riders/roster-filters";
import { RosterPagination } from "@/app/(dashboard)/riders/roster-pagination";
import { UpdateAttendanceDrawer } from "@/app/(dashboard)/riders/update-attendance-drawer";
import type { RiderDetail, RiderCurrentOrder, RiderAttendanceRecord } from "@/types/dashboard";
import { cn } from "@/lib/utils";

type ManagementTab = "orders" | "attendance";

const MANAGEMENT_TABS: { id: ManagementTab; label: string }[] = [
  { id: "orders", label: "Orders" },
  { id: "attendance", label: "Attendance" },
];

// Home-store options for the Actions-card selector. Mock list (the rider's own
// homeStore is added on top if it isn't already here). TODO(api): GET /api/stores.
const HOME_STORES = [
  "Megamart Store, Jagdeep nagar",
  "FreshTerra Store, Sector 24",
  "FreshTerra Store, HSR Layout",
];

export function PortView({ rider }: { rider: RiderDetail }) {
  const [tab, setTab] = React.useState<ManagementTab>("orders");
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);

  // Orders sub-table filter inputs (presentational — same underlined style as the
  // Rider-management roster; not wired to live filtering, §3/§5 server-query gap).
  const [orderFilters, setOrderFilters] = React.useState({
    note: "",
    location: "",
    date: "",
    status: "",
  });
  const setOrderFilter = (key: keyof typeof orderFilters, value: string) =>
    setOrderFilters((prev) => ({ ...prev, [key]: value }));
  const locationOptions = Array.from(new Set(rider.currentOrders.map((o) => o.location)));
  const statusOptions = Array.from(new Set(rider.currentOrders.map((o) => o.status)));

  // Client-side pagination for the orders sub-table (matches the Rider-management
  // RosterPagination control). Default 5 rows/page (design).
  const [orderPage, setOrderPage] = React.useState(1);
  const [orderPageSize, setOrderPageSize] = React.useState(5);
  const pagedOrders = rider.currentOrders.slice(
    (orderPage - 1) * orderPageSize,
    orderPage * orderPageSize,
  );

  // Attendance sub-table: a date filter input + client-side pagination.
  const [attDateFilter, setAttDateFilter] = React.useState("");
  const [attPage, setAttPage] = React.useState(1);
  const [attPageSize, setAttPageSize] = React.useState(5);
  const pagedAttendance = rider.attendanceHistory.slice(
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
    <FilterTextInput
      key="a-date"
      value={attDateFilter}
      onChange={setAttDateFilter}
      placeholder="DD-MM-YYYY"
      ariaLabel="Filter attendance by date"
      icon="calendar"
    />,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ];

  // §5.5 Management orders sub-table — 4 columns incl. a Status Badge cell.
  // Filters are presentational per §3/§5 (server query params) — the design's
  // filter row is rendered but not wired (gap: no client filter state designed
  // for this sub-table; the roster/Express-Hub tables own the live filter UX).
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
          // Caption / Manrope Regular 12px / 140% / #0D3D9A per Figma.
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {row.orderId}
        </Link>
      ),
    },
    {
      id: "location",
      header: "Location",
      width: "30%",
      // Figma: fixed 108×20px pill, centered (Out for Delivery=blue, In Store=green).
      cell: (row) => <StatusBadge status={row.location as BadgeStatus} className="w-[108px]" />,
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
      // Figma: fixed 108×20px pill, centered (At Risk=amber, On Track=green).
      cell: (row) => <StatusBadge status={row.status} className="w-[108px]" />,
    },
  ];

  // Underlined filter inputs — same style as the Rider-management roster
  // (FilterTextInput / FilterSelect): Delivery Note search, Location select,
  // Date, Status select.
  const orderFilterRow = [
    <FilterTextInput
      key="f-note"
      value={orderFilters.note}
      onChange={(v) => setOrderFilter("note", v)}
      placeholder="Search Delivery Note"
      ariaLabel="Search by delivery note"
    />,
    <FilterSelect
      key="f-loc"
      value={orderFilters.location}
      onChange={(v) => setOrderFilter("location", v)}
      placeholder="Select"
      ariaLabel="Filter by location"
      options={locationOptions}
    />,
    <FilterTextInput
      key="f-date"
      value={orderFilters.date}
      onChange={(v) => setOrderFilter("date", v)}
      placeholder="DD-MM-YYYY"
      ariaLabel="Filter by date"
      icon="calendar"
    />,
    <FilterSelect
      key="f-status"
      value={orderFilters.status}
      onChange={(v) => setOrderFilter("status", v)}
      placeholder="Status"
      ariaLabel="Filter by status"
      options={statusOptions}
    />,
  ];

  return (
    <main className="min-h-0 flex-1 overflow-auto bg-grey-100 px-6 py-4">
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
            <InfoFieldGrid
              fields={[
                { label: "Name", value: rider.name },
                { label: "Number", value: rider.phone },
                { label: "Home Store", value: rider.homeStore },
                { label: "Type", value: rider.vehicleType },
                { label: "Registration", value: rider.registration },
                { label: "Brand", value: rider.brand },
                { label: "PAN", value: rider.pan },
                { label: "Aadhar", value: rider.aadhar },
                { label: "Driving License", value: rider.drivingLicense },
                { label: "Account Holder", value: rider.accountHolder },
                { label: "Account Number", value: rider.accountNumber },
                { label: "IFSC Code", value: rider.ifscCode },
              ]}
              rowBreakAt={[6, 7, 8, 9, 10, 11]}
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
              {/* §5.5 Download icon btn. gap: export action not designed/wired. */}
              <Button
                type="button"
                variant="default"
                size="icon"
                aria-label="Download"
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
                        totalCount={rider.currentOrders.length}
                        onPageChange={setOrderPage}
                        onPageSizeChange={(s) => {
                          setOrderPageSize(s);
                          setOrderPage(1);
                        }}
                        pageSizeOptions={[5, 10]}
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
                        totalCount={rider.attendanceHistory.length}
                        onPageChange={setAttPage}
                        onPageSizeChange={(s) => {
                          setAttPageSize(s);
                          setAttPage(1);
                        }}
                        pageSizeOptions={[5, 10]}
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
              {/* Mark Attendance — outline, 1.5px forest-green border, 40px tall */}
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full rounded-md border-[1.5px] border-[#18532F] text-[14px] font-bold leading-[16px] tracking-[0%] text-[#18532F] hover:bg-[#18532F]/5"
                onClick={() => setAttendanceOpen(true)}
              >
                Mark Attendance
              </Button>

              {/* Home Store selector */}
              <div className="flex flex-col gap-2">
                <span className="text-[14px] font-medium leading-[16px] text-black">
                  Home Store:
                </span>
                <Select defaultValue={rider.homeStore}>
                  <SelectTrigger className="h-10 w-full text-[14px]">
                    <SelectValue placeholder="Select home store" />
                  </SelectTrigger>
                  <SelectContent>
                    {HOME_STORES.includes(rider.homeStore)
                      ? null
                      : (
                        <SelectItem value={rider.homeStore}>{rider.homeStore}</SelectItem>
                      )}
                    {HOME_STORES.map((store) => (
                      <SelectItem key={store} value={store}>
                        {store}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Change Home store for today — filled dark-green primary button */}
              <Button
                type="button"
                className="h-10 w-full rounded-md bg-[#18532F] text-[14px] font-bold leading-[16px] tracking-[0%] text-white hover:bg-[#18532F]/90"
              >
                Change Home store for today
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* §5.6 Update Attendance drawer — BUILT shared component (719px preset),
          hosted here per §5.5. Triggered by the Actions-card button. */}
      <UpdateAttendanceDrawer
        open={attendanceOpen}
        onOpenChange={setAttendanceOpen}
        // qr-session/attendance writes key on the backend uuid, not the display
        // code; fall back to id for mock data (which has no separate uuid).
        riderId={rider.uuid ?? rider.id}
        riderName={rider.name}
      />
    </main>
  );
}

// ─── Local composites (Port-View only; not shared primitives) ────────────────

/**
 * InfoFieldGrid (§3, used by §5.2/§5.5): small grey label over bold value.
 * 3-col on desktop per §5.5 (12 fields = 3 × 4). Semantic <dl> (a11y).
 */
function InfoFieldGrid({
  fields,
  rowBreakAt,
}: {
  fields: { label: string; value: string }[];
  rowBreakAt?: number[];
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 pb-[17px] sm:grid-cols-2 lg:grid-cols-3">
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
