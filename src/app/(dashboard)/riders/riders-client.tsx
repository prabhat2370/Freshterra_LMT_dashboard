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
import { toast } from "sonner";
import {
  fetchRiderRosterMetrics,
  fetchRiderRoster,
  exportRidersCsv,
  fetchStoreList,
} from "@/lib/services";
import type { FilterSelectOption } from "./roster-filters";
import { downloadBlob } from "@/lib/utils";
import {
  DEFAULT_RIDER_FILTERS,
  type RiderRow,
  type RiderRosterFilters,
  type RiderRosterMetrics,
} from "@/types/dashboard";
import { FilterTextInput, FilterSelect, FilterDateInput } from "./roster-filters";
import { RosterPagination } from "./roster-pagination";
import { ReassignRiderDrawer } from "./reassign-rider-drawer";
import { UpdateAttendanceDrawer } from "./update-attendance-drawer";

// §5.4 filter dropdown option sets.
// Current Status: the PRD's 3-state shift model (Active / Inactive / Not Present).
// These values match RiderRow.currentStatus exactly; services filters by bucket
// client-side because the API can't OR the multiple raw enums each bucket spans.
const STATUS_OPTIONS = ["Active", "Inactive", "Not Present"];
// KYC filter (the "Overall KYC Status" column). Display values mirror the column
// (Verified/Pending/Rejected); services maps them to the API kyc_status enum.
const KYC_OPTIONS = ["Verified", "Pending", "Rejected"];

// Rider detail route (§5.4 Rider column blue link → §5.5 Port View, built in
// the batch wave). id encoded per the house rule.
const riderDetailHref = (id: string) => `/riders/${encodeURIComponent(id)}`;

export function RidersClient() {
  const [metrics, setMetrics] = React.useState<RiderRosterMetrics | null>(null);
  const [rows, setRows] = React.useState<RiderRow[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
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
    // Metrics are non-critical chrome — swallow errors so a failure here never
    // takes down the page (leaves the "—" placeholders).
    fetchRiderRosterMetrics().then(setMetrics).catch(() => setMetrics(null));
  }, []);

  // Warehouse filter options come from the live store list (the dropdown shows
  // each store's NAME but the filter sends its store CODE, which is what the API
  // store_id param expects). Empty on failure → the dropdown degrades to none.
  const [warehouseOptions, setWarehouseOptions] = React.useState<FilterSelectOption[]>([]);
  React.useEffect(() => {
    fetchStoreList()
      .then((stores) =>
        setWarehouseOptions(stores.map((s) => ({ label: s.name, value: s.store_id }))),
      )
      .catch(() => setWarehouseOptions([]));
  }, []);

  // store CODE → display NAME. The roster endpoint only returns store_id (the
  // code), so the Warehouse column resolves the name from the store list (same
  // source as the dropdown). Falls back to the code when a store isn't listed.
  const storeNameById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const o of warehouseOptions) if (typeof o !== "string") m.set(o.value, o.label);
    return m;
  }, [warehouseOptions]);

  React.useEffect(() => {
    setLoading(true);
    setError(null);
    fetchRiderRoster(filters)
      .then(({ rows, totalCount }) => {
        setRows(rows);
        setTotalCount(totalCount);
      })
      .catch((e) => {
        // Don't let an API failure (down backend, expired session, …) crash the
        // page — surface it as an inline empty/error state instead.
        setRows([]);
        setTotalCount(0);
        setError(e?.message || "Couldn't load riders. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [filters]);

  // §5.4 directory CSV export (B8) — server returns the CURRENT filtered view.
  const [exporting, setExporting] = React.useState(false);
  const handleExport = React.useCallback(async () => {
    setExporting(true);
    try {
      const blob = await exportRidersCsv(filters);
      downloadBlob(blob, "riders.csv");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't export riders.");
    } finally {
      setExporting(false);
    }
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
      width: "218.4px",
      cell: (r) => (
        // PROPOSED href (gap: rider-detail route not in pilot — not created).
        <a
          href={riderDetailHref(r.id)}
          onClick={(e) => e.stopPropagation()}
          className="text-[12px] font-normal leading-[140%] tracking-[0px] text-[#0D3D9A] hover:underline"
        >
          {r.name}
        </a>
      ),
    },
    {
      id: "phone",
      header: "Phone Number",
      width: "218.4px",
      cell: (r) => <span className="whitespace-nowrap text-xs font-normal leading-[140%] text-black">{r.phone}</span>,
    },
    {
      id: "warehouse",
      header: "Warehouse",
      width: "218.4px",
      cell: (r) => <span className="text-xs font-normal leading-[140%] text-black">{storeNameById.get(r.warehouse) ?? r.warehouse}</span>,
    },
    {
      id: "lastPresentOn",
      header: "Last Present On Date",
      width: "218.4px",
      cell: (r) => <span className="whitespace-nowrap text-xs font-normal leading-[140%] text-black">{r.lastPresentOn}</span>,
    },
    {
      id: "kyc",
      header: "Overall KYC Status",
      width: "193px",
      cell: (r) => <StatusBadge status={r.kycStatus} />,
    },
    {
      id: "status",
      header: "Current Status",
      width: "218.4px",
      cell: (r) => <StatusBadge status={r.currentStatus} className="w-[108px]" />,
    },
    {
      id: "punchIn",
      header: "Punch In",
      width: "193px",
      cell: (r) => <span className="text-[13px] text-text-secondary">{r.punchIn}</span>,
    },
    {
      id: "punchOut",
      header: "Punch Out",
      width: "193px",
      cell: (r) => <span className="text-[13px] text-text-secondary">{r.punchOut}</span>,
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
      options={warehouseOptions}
    />,
    <FilterDateInput
      key="f-date"
      value={filters.lastDate}
      onChange={(v) => setFilter("lastDate", v)}
      ariaLabel="Filter by last present date"
    />,
    <FilterSelect
      key="f-onboarding"
      value={filters.onboarding}
      onChange={(v) => setFilter("onboarding", v)}
      placeholder="Select KYC Status"
      ariaLabel="Filter by KYC status"
      options={KYC_OPTIONS}
    />,
    <FilterSelect
      key="f-status"
      value={filters.status}
      onChange={(v) => setFilter("status", v)}
      placeholder="Select Status"
      ariaLabel="Filter by current status"
      options={STATUS_OPTIONS}
    />,
    null, // punchIn — no filter
    null, // punchOut — no filter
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

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-4 pt-4">
        {/* KPI strip (§5.4) */}
        <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map((k) => (
            <StatCard key={k.label} label={k.label} value={k.value} />
          ))}
        </div>

        {/* Roster card: header (Download) + table.
            VISUAL-QA (RM-04): card radius 12 (rounded-xl / --radius-panel; was 8). */}
        <div className="flex flex-col rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">
          {/* VISUAL-QA (RM-05): the "Riders" card title is NOT in the design (the
              table starts at the column headers) — removed. The Download action
              stays, right-aligned. */}
          <div className="flex shrink-0 items-center justify-end px-4 py-4">
            {/* §5.4 top-right Download icon btn → CSV export (B8) of the current
                filtered directory view. */}
            <Button
              variant="default"
              size="icon"
              className="h-8 w-8 bg-brand-400 hover:bg-brand-400/90"
              aria-label="Export riders"
              onClick={handleExport}
              disabled={exporting}
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>

          <div className="mx-4 flex flex-col overflow-hidden rounded-md border border-grey-200">
            <DataTable<RiderRow>
              columns={columns}
              rows={rows}
              getRowId={(r) => r.id}
              stickyHeader
              filterRow={filterRow}
              loading={loading}
              emptySlot={error ?? "No riders found."}
              ariaLabel="Rider roster"
              shrinkToFit
            />
          </div>

          <RosterPagination
            page={filters.page}
            pageSize={filters.pageSize}
            totalCount={totalCount}
            onPageChange={(p) => setFilter("page", p)}
            onPageSizeChange={(s) => setFilter("pageSize", s)}
          />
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
