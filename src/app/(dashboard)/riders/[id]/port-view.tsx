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
import { Download } from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UpdateAttendanceDrawer } from "@/app/(dashboard)/riders/update-attendance-drawer";
import type { RiderDetail, RiderCurrentOrder } from "@/types/dashboard";
import { cn } from "@/lib/utils";

type ManagementTab = "orders" | "attendance";

const MANAGEMENT_TABS: { id: ManagementTab; label: string }[] = [
  { id: "orders", label: "Orders" },
  { id: "attendance", label: "Attendance" },
];

export function PortView({ rider }: { rider: RiderDetail }) {
  const [tab, setTab] = React.useState<ManagementTab>("orders");
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);

  // §5.5 Management orders sub-table — 4 columns incl. a Status Badge cell.
  // Filters are presentational per §3/§5 (server query params) — the design's
  // filter row is rendered but not wired (gap: no client filter state designed
  // for this sub-table; the roster/Express-Hub tables own the live filter UX).
  const orderColumns: ColumnDef<RiderCurrentOrder>[] = [
    {
      id: "currentOrder",
      header: "Current Order",
      width: "28%",
      // Order ids contain '#' → encode the id-bearing href (HOUSE RULE).
      cell: (row) => (
        <span className="font-medium text-status-assigned">{row.orderId}</span>
      ),
    },
    {
      id: "location",
      header: "Location",
      width: "30%",
      // VISUAL-QA (fix B, PROPOSED): design shows Location values inside a neutral
      // pill/badge in this column. Rendered as a grey-50 chip (neutral, token-only).
      cell: (row) => (
        <span className="inline-flex max-w-full items-center truncate rounded-[length:var(--radius-chip)] bg-grey-50 px-2 py-1 text-xs text-text-secondary">
          {row.location}
        </span>
      ),
    },
    {
      id: "date",
      header: "Date",
      width: "22%",
      cell: (row) => <span className="text-text-secondary">{row.date}</span>,
    },
    {
      id: "status",
      header: "Status",
      width: "20%",
      // §5.5 CORRECTED — 4th column renders a StatusBadge (not plain text).
      cell: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <main className="min-h-0 flex-1 overflow-auto bg-grey-100 p-6">
      {/* ── Region 3: KPI strip — 3 cards (§5.5 CORRECTED from 2) ──────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Deliveries" value={rider.totalDeliveries} />
        <StatCard label="Today's Deliveries" value={rider.todaysDeliveries} />
        <StatCard
          label="Success Rate"
          value={`${rider.successRate}%`}
          accent="brand"
        />
      </div>

      {/* ── Region 4: two-column body (main ~931 / aside ~371, §5.5) ───────── */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_371px]">
        {/* ── LEFT COLUMN ─────────────────────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Rider profile — 12-field InfoFieldGrid, 3 cols × 4 rows (§5.5). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            {/* VISUAL-QA (PV-08): sentence case "Rider profile". */}
            <h2 className="mb-4 text-base font-bold text-foreground">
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
            />
          </Card>

          {/* Performance (Last 30 Days) — 4 KPI cards incl. Failed (§5.5
              CORRECTED from 3). */}
          <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <h2 className="mb-4 text-base font-bold text-foreground">
              Performance (Last 30 Days)
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Total" value={rider.perfTotal} />
              <StatCard label="On Time" value={rider.perfOnTime} accent="brand" />
              <StatCard label="Late" value={rider.perfLate} accent="warn" />
              <StatCard label="Failed" value={rider.perfFailed} accent="danger" />
            </div>
          </Card>

          {/* Management — heading + Download btn + Orders/Attendance tabs +
              DataTable (§5.5). */}
          <Card className="flex flex-col rounded-[length:var(--radius-panel)] p-4 shadow-none">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">Management</h2>
              {/* §5.5 Download icon btn. gap: export action not designed/wired. */}
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Download"
                className="h-8 w-8 border-brand-500 text-brand-500 hover:bg-brand-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {/* Orders / Attendance tabs (§5.5). Keyboard-navigable tablist. */}
            <ManagementTabs value={tab} onChange={setTab} />

            <div className="mt-4 min-h-0">
              {tab === "orders" ? (
                <div
                  id="management-panel-orders"
                  role="tabpanel"
                  aria-labelledby="management-tab-orders"
                  tabIndex={0}
                >
                  <DataTable<RiderCurrentOrder>
                    columns={orderColumns}
                    rows={rider.currentOrders}
                    getRowId={(row) => row.orderId}
                    ariaLabel="Rider current orders"
                    emptySlot="No current orders."
                    pagination={
                      // §5.5 footer "Page ◄ [1] ► 5▾". Single mock page — the
                      // sub-table has no live pager (data is one canned page);
                      // rendered as a static, accurate footer (no invented state).
                      <StaticPaginationFooter />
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
                  {/* §9 Q11 GAP — the Management "Attendance" tab content was
                      NEVER designed (no frame captured). Render a labeled
                      placeholder rather than inventing a table/columns. Replace
                      when the Architect supplies the frame. */}
                  <div
                    role="note"
                    className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-grey-200 bg-grey-50 px-6 py-10 text-center"
                  >
                    <p className="text-sm font-medium text-text-secondary">
                      Attendance history
                    </p>
                    <p className="text-xs text-text-grey">
                      Not yet designed (spec §9 Q11) — content pending an Architect
                      frame.
                    </p>
                  </div>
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
            <h2 className="mb-4 text-base font-bold text-foreground">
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
                <dt className="text-sm text-text-secondary">Status</dt>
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
            <h2 className="mb-4 text-base font-bold text-foreground">Actions</h2>
            <div className="flex flex-col gap-3">
              {/* VISUAL-QA: outline-green, opens the BUILT UpdateAttendanceDrawer
                  (§5.6). Label "Mark Attendance" per design copy. */}
              <Button
                type="button"
                variant="outline"
                className="w-full border-brand-500 text-brand-500 hover:bg-brand-50"
                onClick={() => setAttendanceOpen(true)}
              >
                Mark Attendance
              </Button>

              {/* VISUAL-QA: filled brand-green primary. gap: "Change Home store
                  for today" interaction not designed → no-op. */}
              <Button
                type="button"
                className="w-full bg-brand-500 text-status-fg hover:bg-brand-400"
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
        riderId={rider.id}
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
}: {
  fields: { label: string; value: string }[];
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          {/* VISUAL-QA (PV-09): Rider-profile field labels are BLACK (the
              design's black/grey asymmetry vs the grey Attendance labels). */}
          <dt className="text-xs font-normal text-black">{label}</dt>
          <dd className="mt-1 break-words text-sm font-bold text-foreground">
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
    <div className="flex items-center justify-between gap-3">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="text-sm font-bold text-foreground">{value}</dd>
    </div>
  );
}

/**
 * Static pagination footer for the single-page mock orders sub-table (§5.5
 * "Page ◄ [1] ► 5▾"). The roster/Express-Hub tables own the live pager; this
 * sub-table has one canned page, so the footer is accurate-but-static (no
 * invented multi-page state — §3/§5).
 */
function StaticPaginationFooter() {
  return (
    <div className="flex items-center justify-end gap-2 px-4 py-3 text-sm text-text-secondary">
      <span>Page</span>
      <span
        className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-500 px-2 text-xs font-medium text-status-fg"
        aria-current="page"
      >
        1
      </span>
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
      className="inline-flex items-center gap-1 rounded-md border border-grey-200 bg-grey-50 p-1"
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
              "rounded-sm px-4 py-1.5 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              active
                ? "bg-brand-500 text-status-fg"
                : "text-text-secondary hover:bg-grey-100",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
