"use client";

/**
 * RidersClient — Rider management screen client view (spec §5.4).
 *
 * Composes the merged shared primitives:
 *  - TopBar (variant="page") — title "Riders management" (§5.4).
 *  - StatCard ×5 — KPI strip (§5.4: Total Riders / Onboarded / Pending /
 *    Present Today / Active).
 *  - DataTable<RiderRow> — roster table with the §5.4 columns + the §5.4 filter
 *    row (caller-supplied inputs) + screen-local pagination in the pagination slot.
 *  - StatusBadge — Current Status (presence) + Overall KYC Status (KYC text).
 *  - ReassignRiderDrawer / UpdateAttendanceDrawer — screen-local drawers.
 *
 * Data via fetchRiderRosterMetrics + fetchRiderRoster(filters) (server-shaped:
 * filters become query params; pagination + filtering done server-side, mocked
 * client-side for now).
 *
 * Tokens only; no hex. <Toaster /> is mounted by Dev A in the layout — we only
 * call toast() from inside the drawers.
 */

import * as React from "react";
import { Download, MoreVertical } from "lucide-react";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  fetchRiderRosterMetrics,
  fetchRiderRoster,
} from "@/lib/dashboard-mock";
import {
  DEFAULT_RIDER_FILTERS,
  type RiderRow,
  type RiderRosterFilters,
  type RiderRosterMetrics,
} from "@/types/dashboard";
import { FilterTextInput, FilterSelect } from "./roster-filters";
import { RosterPagination } from "./roster-pagination";
import { ReassignRiderDrawer } from "./reassign-rider-drawer";
import { UpdateAttendanceDrawer } from "./update-attendance-drawer";

// §5.4 filter dropdown option sets. Derived from mock warehouses + the spec's
// presence taxonomy. Onboarding options are PROPOSED (the spec lists a "Select
// Onboarding" filter but not its values → OQ-5/OQ-6).
const WAREHOUSE_OPTIONS = [
  "Koramangala DC",
  "HSR Layout DC",
  "Indiranagar DC",
  "Whitefield DC",
];
const STATUS_OPTIONS = ["Active", "Inactive", "Not Present"];
const ONBOARDING_OPTIONS = ["Onboarded", "Pending"]; // PROPOSED — OQ-6.

// Rider detail route (§5.4 Rider column blue link → §5.5 Port View, built in
// the batch wave). id encoded per the house rule.
const riderDetailHref = (id: string) => `/riders/${encodeURIComponent(id)}`;

export function RidersClient() {
  const [metrics, setMetrics] = React.useState<RiderRosterMetrics | null>(null);
  const [rows, setRows] = React.useState<RiderRow[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [filters, setFilters] = React.useState<RiderRosterFilters>(
    DEFAULT_RIDER_FILTERS,
  );

  // Drawer state. NOTE (supervisor / boundary): the CANONICAL triggers for both
  // drawers live OUTSIDE this screen — reassign on Order details / Rider detail
  // (§5.3/§5.5), attendance on Rider detail (§5.6). The §5.4 roster design shows
  // no drawer trigger, so we expose them via a per-row actions menu as a usable
  // entry point on this screen and keep the drawers importable for the host
  // screens. (gap: confirm whether the roster row should open these at all.)
  const [reassignOpen, setReassignOpen] = React.useState(false);
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);
  const [activeRider, setActiveRider] = React.useState<RiderRow | null>(null);

  // Filter setter — resets to page 1 on any non-page change (matches Express Hub).
  const setFilter = React.useCallback(
    <K extends keyof RiderRosterFilters>(key: K, value: RiderRosterFilters[K]) =>
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        ...(key === "page" || key === "pageSize" ? {} : { page: 1 }),
      })),
    [],
  );

  React.useEffect(() => {
    fetchRiderRosterMetrics().then(setMetrics);
  }, []);

  React.useEffect(() => {
    setLoading(true);
    fetchRiderRoster(filters)
      .then(({ rows, totalCount }) => {
        setRows(rows);
        setTotalCount(totalCount);
      })
      .finally(() => setLoading(false));
  }, [filters]);

  // KPI strip (§5.4, 5 cards).
  const kpis: { label: string; value: React.ReactNode }[] = [
    { label: "Total Riders", value: metrics?.totalRiders ?? "—" },
    { label: "Onboarded", value: metrics?.onboarded ?? "—" },
    { label: "Pending", value: metrics?.pending ?? "—" },
    { label: "Present Today", value: metrics?.presentToday ?? "—" },
    { label: "Active", value: metrics?.active ?? "—" },
  ];

  // §5.4 columns. Rider = blue link; KYC = green "Verified" text (StatusBadge
  // text-kind); Current Status = presence badge. Actions column is screen-local
  // (drawer entry points) — not in §5.4, gap-commented.
  const columns: ColumnDef<RiderRow>[] = [
    {
      id: "rider",
      header: "Rider",
      width: "180px",
      cell: (r) => (
        // PROPOSED href (gap: rider-detail route not in pilot — not created).
        <a
          href={riderDetailHref(r.id)}
          onClick={(e) => e.stopPropagation()}
          className="text-sm font-medium text-status-pickup hover:underline"
        >
          {r.name}
        </a>
      ),
    },
    {
      id: "phone",
      header: "Phone Number",
      width: "160px",
      cell: (r) => <span className="whitespace-nowrap">{r.phone}</span>,
    },
    {
      id: "warehouse",
      header: "Warehouse",
      width: "160px",
      cell: (r) => r.warehouse,
    },
    {
      id: "lastPresentOn",
      header: "Last Present On Date",
      width: "200px",
      cell: (r) => <span className="whitespace-nowrap">{r.lastPresentOn}</span>,
    },
    {
      id: "kyc",
      header: "Overall KYC Status",
      width: "160px",
      cell: (r) => <StatusBadge status={r.kycStatus} />,
    },
    {
      id: "status",
      header: "Current Status",
      width: "150px",
      cell: (r) => <StatusBadge status={r.currentStatus} />,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      width: "56px",
      align: "right",
      // Screen-local drawer entry points (not in §5.4 design — gap above).
      cell: (r) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Actions for ${r.name}`}
              onClick={(e) => e.stopPropagation()}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setActiveRider(r);
                setReassignOpen(true);
              }}
            >
              Reassign rider
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setActiveRider(r);
                setAttendanceOpen(true);
              }}
            >
              Update attendance
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  // §5.4 filter row — one node per column (null for KYC + actions, which have no
  // designed filter). Caller-supplied inputs per the DataTable contract.
  const filterRow: (React.ReactNode | null)[] = [
    <FilterTextInput
      key="f-rider"
      value={filters.rider}
      onChange={(v) => setFilter("rider", v)}
      placeholder="Search Rider"
      ariaLabel="Search by rider name"
    />,
    <FilterTextInput
      key="f-phone"
      value={filters.phone}
      onChange={(v) => setFilter("phone", v)}
      placeholder="Search Phone Number"
      ariaLabel="Search by phone number"
    />,
    <FilterSelect
      key="f-warehouse"
      value={filters.warehouse}
      onChange={(v) => setFilter("warehouse", v)}
      placeholder="Select warehouse"
      ariaLabel="Filter by warehouse"
      options={WAREHOUSE_OPTIONS}
    />,
    <FilterTextInput
      key="f-date"
      value={filters.lastDate}
      onChange={(v) => setFilter("lastDate", v)}
      placeholder="DD-MM-YYYY"
      ariaLabel="Filter by last present date"
      icon="calendar"
    />,
    <FilterSelect
      key="f-onboarding"
      value={filters.onboarding}
      onChange={(v) => setFilter("onboarding", v)}
      placeholder="Select Onboarding"
      ariaLabel="Filter by onboarding status"
      options={ONBOARDING_OPTIONS}
    />,
    <FilterSelect
      key="f-status"
      value={filters.status}
      onChange={(v) => setFilter("status", v)}
      placeholder="Select Status"
      ariaLabel="Filter by current status"
      options={STATUS_OPTIONS}
    />,
    null, // actions column — no filter
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* §5.4 TopBar. location/logout are pure-display per OQ-4; the canonical
          control set is owned by the shell — we pass the page title only and a
          display-only location chip to match §5.4. */}
      <TopBar
        variant="page"
        title="Riders management"
        location={{
          address: "5th Block, Koramangala, near Jyoti Niva...122002",
        }}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-6 pb-6 pt-4">
        {/* KPI strip (§5.4) */}
        <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map((k) => (
            <StatCard key={k.label} label={k.label} value={k.value} />
          ))}
        </div>

        {/* Roster card: header (Download) + table.
            VISUAL-QA (RM-04): card radius 12 (rounded-xl / --radius-panel; was 8). */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">
          {/* VISUAL-QA (RM-05): the "Riders" card title is NOT in the design (the
              table starts at the column headers) — removed. The Download action
              stays, right-aligned. */}
          <div className="flex shrink-0 items-center justify-end px-4 py-3">
            {/* §5.4 top-right Download icon btn. (gap: export action not wired —
                OQ-5; no export behavior designed.) */}
            <Button
              variant="default"
              size="icon"
              className="h-8 w-8 bg-brand-400 hover:bg-brand-400/90"
              aria-label="Export riders"
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>

          <div className="mx-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-grey-200">
            <DataTable<RiderRow>
              columns={columns}
              rows={rows}
              getRowId={(r) => r.id}
              stickyHeader
              filterRow={filterRow}
              loading={loading}
              emptySlot="No riders found."
              ariaLabel="Rider roster"
            />
          </div>

          {/* Pagination outside the bordered table, at the bottom of the card */}
          <div className="shrink-0">
            <RosterPagination
              page={filters.page}
              pageSize={filters.pageSize}
              totalCount={totalCount}
              onPageChange={(p) => setFilter("page", p)}
              onPageSizeChange={(s) => setFilter("pageSize", s)}
            />
          </div>
        </div>
      </div>

      {/* Drawers — mounted here; opened from the per-row actions menu. */}
      <ReassignRiderDrawer
        open={reassignOpen}
        onOpenChange={setReassignOpen}
        contextLabel={activeRider ? `Rider ${activeRider.name}` : undefined}
      />
      <UpdateAttendanceDrawer
        open={attendanceOpen}
        onOpenChange={setAttendanceOpen}
        riderId={activeRider?.id ?? ""}
        riderName={activeRider?.name ?? ""}
      />
    </div>
  );
}

export default RidersClient;
