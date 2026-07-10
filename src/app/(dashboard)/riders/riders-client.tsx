"use client";

/**
 * RidersClient — Rider management screen CLIENT view (spec §5.4), URL-driven SSR.
 *
 * All roster DATA arrives as props from the server page (page.tsx). This component
 * only renders + drives navigation: every filter / pagination change calls
 * router.push("/riders?…") (wrapped in useTransition for a pending state), which
 * re-runs the server fetch. Text filters (rider / phone) navigate on Enter.
 *
 * Composes the shared primitives: TopBar, StatCard ×5 (KPI strip), DataTable<RiderRow>
 * (roster + §5.4 filter row + screen-local pagination), StatusBadge. The reassign /
 * attendance drawers are mounted for parity but have no trigger on this screen
 * (their canonical entry points are §5.3/§5.5/§5.6).
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DataTable, type ColumnDef } from "@/components/dashboard/data-table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { exportRidersCsvAction } from "@/lib/server-actions";
import { type RawStoreListItem } from "@/lib/api/adapters";
import { setSelectedStore } from "@/lib/selected-store";
import { downloadBlob } from "@/lib/utils";
import { useDebouncedCallback } from "@/lib/use-debounced-callback";
import {
  type RiderRow,
  type RiderRosterFilters,
  type RiderRosterMetrics,
} from "@/types/dashboard";
import { FilterTextInput, FilterSelect, FilterDateInput } from "./roster-filters";
import { RosterPagination } from "./roster-pagination";
import { ReassignRiderDrawer } from "./reassign-rider-drawer";
import { UpdateAttendanceDrawer } from "./update-attendance-drawer";
import { buildRiderQuery } from "./url-state";

// §5.4 filter dropdown option sets.
const STATUS_OPTIONS = ["Active", "Inactive", "Not Present"];
const KYC_OPTIONS = ["Verified", "Pending", "Rejected"];

const riderDetailHref = (id: string) => `/riders/${encodeURIComponent(id)}`;

interface RidersClientProps {
  filters:    RiderRosterFilters;   // parsed from the URL by the server page
  metrics:    RiderRosterMetrics | null;
  rows:       RiderRow[];
  totalCount: number;
  storeList:  RawStoreListItem[];    // stores for the navbar store switcher (= Warehouse filter)
  loadFailed: boolean;
}

export function RidersClient({
  filters,
  metrics,
  rows,
  totalCount,
  storeList,
  loadFailed,
}: RidersClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // ── URL navigation (replaces the old setFilters/state) ─────────────────────
  const pushFilters = React.useCallback(
    (f: RiderRosterFilters) => {
      const qs = buildRiderQuery(f);
      startTransition(() => router.push(qs ? `/riders?${qs}` : "/riders"));
    },
    [router],
  );
  // Mirrors the old setFilter: any change except page/pageSize resets to page 1.
  const setFilter = React.useCallback(
    <K extends keyof RiderRosterFilters>(key: K, value: RiderRosterFilters[K]) => {
      const next: RiderRosterFilters = {
        ...filters,
        [key]: value,
        ...(key === "page" || key === "pageSize" ? {} : { page: 1 }),
      };
      pushFilters(next);
    },
    [filters, pushFilters],
  );

  // ── Text-filter inputs: local value + search-as-you-type (FRES-867) ────────
  // Local value updates per keystroke; the navigating commit is debounced so we
  // don't refetch per character. Enter still commits instantly.
  const [riderInput, setRiderInput] = React.useState(filters.rider);
  const [phoneInput, setPhoneInput] = React.useState(filters.phone);
  React.useEffect(() => { setRiderInput(filters.rider); }, [filters.rider]);
  React.useEffect(() => { setPhoneInput(filters.phone); }, [filters.phone]);
  const searchRider = useDebouncedCallback((v: string) => setFilter("rider", v.trim()));
  const searchPhone = useDebouncedCallback((v: string) => setFilter("phone", v.trim()));

  // Drawer state — mounted for parity; no trigger on this screen (see header note).
  const [reassignOpen, setReassignOpen] = React.useState(false);
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);
  const [activeRider] = React.useState<RiderRow | null>(null);

  // store CODE → display NAME (Warehouse column resolves the name from the store
  // list; falls back to the code when a store isn't listed).
  const storeNameById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const s of storeList) m.set(s.store_id, s.name);
    return m;
  }, [storeList]);

  // The store the navbar chip + roster are scoped to. Warehouse filter = store
  // filter (same store CODE as the Deliveries board); the navbar switcher sets it.
  const activeStoreId = filters.warehouse || storeList[0]?.store_id || "";

  // §5.4 directory CSV export (B8) — server returns the CURRENT filtered view.
  const [exporting, setExporting] = React.useState(false);
  const handleExport = React.useCallback(async () => {
    setExporting(true);
    try {
      const res = await exportRidersCsvAction(filters);
      if (!res.ok) { toast.error(res.message || "Couldn't export riders."); return; }
      downloadBlob(new Blob([res.data], { type: "text/csv;charset=utf-8" }), "riders.csv");
    } catch {
      toast.error("Couldn't export riders.");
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

  const columns: ColumnDef<RiderRow>[] = [
    {
      id: "rider",
      header: "Rider Name",
      width: "218.4px",
      cell: (r) => (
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
      header: "Store",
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
      header: "Last Punch In",
      width: "193px",
      cell: (r) => <span className="text-[13px] text-text-secondary">{r.punchIn}</span>,
    },
    {
      id: "punchOut",
      header: "Last Punch Out",
      width: "193px",
      cell: (r) => <span className="text-[13px] text-text-secondary">{r.punchOut}</span>,
    },
  ];

  const filterRow: (React.ReactNode | null)[] = [
    <FilterTextInput
      key="f-rider"
      value={riderInput}
      onChange={(v) => { setRiderInput(v); searchRider(v); }}
      onEnter={() => setFilter("rider", riderInput.trim())}
      placeholder="Search Rider"
      ariaLabel="Search by rider name"
    />,
    <FilterTextInput
      key="f-phone"
      value={phoneInput}
      onChange={(v) => { setPhoneInput(v); searchPhone(v); }}
      onEnter={() => setFilter("phone", phoneInput.trim())}
      placeholder="Search Phone Number"
      ariaLabel="Search by phone number"
    />,
    // Warehouse column keeps no filter input — store selection moved to the navbar
    // store switcher (Warehouse filter = the Deliveries store filter).
    null,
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
      {/* FRES-812: 2-min background poll; paused while a reassign/attendance drawer is open. */}
      <AutoRefresh paused={reassignOpen || attendanceOpen} />
      <TopBar
        variant="page"
        title="Riders management"
        // Match the Deliveries board's compressed 48px page header (was h-[93px])
        // so the roster shows more rows and the top navbar gap is consistent.
        className="h-[48px]"
        location={(() => {
          const active = storeList.find((s) => s.store_id === activeStoreId);
          if (!active) return undefined;
          const chipLabel = [active.name, active.address_line, active.city, active.pincode]
            .filter(Boolean).join(", ");
          return {
            address: chipLabel,
            dropdownContent: storeList.length <= 1 ? null : (
              <>
                <DropdownMenuLabel className="text-xs text-text-grey">Select Store</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {storeList.map((s) => {
                  const label = [s.name, s.address_line, s.city].filter(Boolean).join(", ");
                  return (
                    <DropdownMenuItem
                      key={s.store_id}
                      onSelect={() => { setSelectedStore(s.store_id); setFilter("warehouse", s.store_id); }}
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

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden px-6 pb-4 pt-4">
        {/* KPI strip (§5.4) — fixed; never scrolls with the roster. Compact cards
            in a flex row, matching the Deliveries board KPI strip UI, at 60px tall. */}
        <div className="flex shrink-0 gap-3">
          {kpis.map((k) => (
            <StatCard
              key={k.label}
              compact
              className="h-[60px] items-center justify-center gap-0 overflow-hidden p-1 text-center"
              label={k.label}
              value={k.value}
            />
          ))}
        </div>

        {/* Roster card: header (Download) + table. Fills remaining height so only
            the table body scrolls (KPI strip + header + pagination stay put). */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[length:var(--radius-panel)] border border-grey-200 bg-card">
          <div className="flex shrink-0 items-center justify-end px-4 py-1">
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

          <div className="mx-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-grey-200">
            <DataTable<RiderRow>
              columns={columns}
              rows={rows}
              getRowId={(r) => r.id}
              stickyHeader
              filterRow={filterRow}
              loading={isPending}
              emptySlot={loadFailed ? "Couldn't load riders. Please try again." : "No riders found."}
              ariaLabel="Rider roster"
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

      {/* Drawers — mounted for parity; opened from a per-row actions menu on host screens. */}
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
