"use client";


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

const STATUS_OPTIONS = ["Active", "Inactive", "Not Present"];
const KYC_OPTIONS = ["Verified", "Pending", "Rejected"];

const riderDetailHref = (id: string) => `/riders/${encodeURIComponent(id)}`;

interface RidersClientProps {
  filters:    RiderRosterFilters;
  metrics:    RiderRosterMetrics | null;
  rows:       RiderRow[];
  totalCount: number;
  storeList:  RawStoreListItem[];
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

  const pushFilters = React.useCallback(
    (f: RiderRosterFilters) => {
      const qs = buildRiderQuery(f);
      startTransition(() => router.push(qs ? `/riders?${qs}` : "/riders"));
    },
    [router],
  );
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

  const [riderInput, setRiderInput] = React.useState(filters.rider);
  const [phoneInput, setPhoneInput] = React.useState(filters.phone);
  React.useEffect(() => { setRiderInput(filters.rider); }, [filters.rider]);
  React.useEffect(() => { setPhoneInput(filters.phone); }, [filters.phone]);
  const searchRider = useDebouncedCallback((v: string) => setFilter("rider", v.trim()));
  const searchPhone = useDebouncedCallback((v: string) => setFilter("phone", v.trim()));

  const [reassignOpen, setReassignOpen] = React.useState(false);
  const [attendanceOpen, setAttendanceOpen] = React.useState(false);
  const [activeRider] = React.useState<RiderRow | null>(null);

  const storeNameById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const s of storeList) m.set(s.store_id, s.name);
    return m;
  }, [storeList]);

  const activeStoreId = filters.warehouse || storeList[0]?.store_id || "";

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
    null,
    null,
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AutoRefresh paused={reassignOpen || attendanceOpen} />
      <TopBar
        variant="page"
        title="Riders management"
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
