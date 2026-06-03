"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Settings, LogOut, MapPin, ChevronDown, Package, Users, Truck,
  Download, Pause, Play, Search, Calendar, ChevronLeft, ChevronRight,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// API CONTRACT TYPES
// These interfaces mirror exactly what the backend will return.
// UI components consume these types — nothing changes in the UI when you
// swap service functions from mock → real fetch().
// ─────────────────────────────────────────────────────────────────────────────

interface DashboardMetrics {
  ordersToday:    number;   // GET /api/dashboard/metrics
  completionPct:  number;   // 0–100
  ordersAtRisk:   number;
  breaches:       number;
  activeRiders:   number;
  idleRiders:     number;
  inactiveRiders: number;
}

interface TabCounts {
  packing:    number;   // orders with status in ["To be Packed"]
  toAssign:   number;   // orders with status in ["Ready"]
  inProgress: number;   // orders with status in ["Assigned","Out for Delivery","Delivery attempted"]
  done:       number;   // orders with status in ["Delivered","RTO","Pickup Completed"]
  all:        number;   // total orders
}

interface RiderTabCounts {
  inStore:   number;
  busy:      number;
  returning: number;
}

interface Order {
  id:      string;
  time:    string;
  address: string;
  sla:     string;
  rider:   { name: string; phone: string } | null;
  status:  string;
}

interface OrdersResponse {
  orders:     Order[];
  totalCount: number;
  tabCounts:  TabCounts;
}

interface Rider {
  id:    string;
  name:  string;
  phone: string;
}

interface RidersResponse {
  riders:     Rider[];
  totalCount: number;
  tabCounts:  RiderTabCounts;
}

type OrderTab    = "Packing" | "To Assign" | "In Progress" | "Done" | "All";
type RiderStatus = "In Store" | "Busy" | "Returning";

interface OrderFilters {
  tab:        OrderTab;
  orderId:    string;
  orderDate:  string;
  address:    string;
  sla:        string;
  rider:      string;
  status:     string;
  page:       number;
  pageSize:   number;
}

const DEFAULT_FILTERS: OrderFilters = {
  tab: "All", orderId: "", orderDate: "", address: "",
  sla: "", rider: "", status: "", page: 1, pageSize: 10,
};

// ─────────────────────────────────────────────────────────────────────────────
// MOCK DATA  (internal — will be removed when real API is connected)
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  "To be Packed":      "bg-amber-500 text-white",
  "Out for Delivery":  "bg-orange-500 text-white",
  "RTO":               "bg-red-600 text-white",
  "Delivery attempted":"bg-red-500 text-white",
  "Delivered":         "bg-green-600 text-white",
  "Ready":             "bg-green-500 text-white",
  "Pickup Completed":  "bg-blue-500 text-white",
  "Assigned":          "bg-blue-400 text-white",
};

const _MOCK_METRICS: DashboardMetrics = {
  ordersToday: 136, completionPct: 94.8,
  ordersAtRisk: 2,  breaches: 5,
  activeRiders: 100, idleRiders: 4, inactiveRiders: 5,
};

const _MOCK_ORDERS: Order[] = [
  { id: "#12456", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "To be Packed"       },
  { id: "#12389", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Out for Delivery"   },
  { id: "#12490", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Out for Delivery"   },
  { id: "#12491", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "RTO"                },
  { id: "#12492", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Delivery attempted"  },
  { id: "#12493", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Delivered"           },
  { id: "#12494", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Ready"               },
  { id: "#12495", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Pickup Completed"    },
  { id: "#12496", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Assigned"            },
  { id: "#12497", time: "16 July, 09:03 PM", address: "Asok Vihar, Nirsam bha...122001", sla: "16 July, 09:03 PM", rider: { name: "Rajesh Kumar", phone: "+91 9034565762" }, status: "Assigned"            },
];

const _MOCK_RIDERS: Rider[] = Array.from({ length: 10 }, (_, i) => ({
  id:    `R${i + 1}`,
  name:  "Rajesh Kumar",
  phone: "+91 9034565762",
}));

// Tab → allowed statuses mapping (used for client-side filtering in mock mode;
// server handles this via the `tab` query param in the real API)
const TAB_STATUSES: Record<OrderTab, string[]> = {
  Packing:      ["To be Packed"],
  "To Assign":  ["Ready"],
  "In Progress":["Assigned", "Out for Delivery", "Delivery attempted"],
  Done:         ["Delivered", "RTO", "Pickup Completed"],
  All:          [],
};

// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER
// Replace each function body with a real fetch() call when the API is ready.
// The function signatures (params + return types) must NOT change.
// ─────────────────────────────────────────────────────────────────────────────

/** GET /api/dashboard/metrics */
async function fetchMetrics(): Promise<DashboardMetrics> {
  // TODO: API → const res = await fetch("/api/dashboard/metrics"); return res.json();
  return _MOCK_METRICS;
}

/** GET /api/orders?tab=All&orderId=&... */
async function fetchOrders(f: OrderFilters): Promise<OrdersResponse> {
  // TODO: API → const res = await fetch(`/api/orders?${new URLSearchParams({ ...f, page: String(f.page), pageSize: String(f.pageSize) })}`); return res.json();

  // Mock: apply filters client-side
  let rows = [..._MOCK_ORDERS];
  if (f.orderId)  rows = rows.filter(o => o.id.toLowerCase().includes(f.orderId.toLowerCase()));
  if (f.address)  rows = rows.filter(o => o.address.toLowerCase().includes(f.address.toLowerCase()));
  if (f.rider)    rows = rows.filter(o => o.rider?.name.toLowerCase().includes(f.rider.toLowerCase()) ?? false);
  if (f.status)   rows = rows.filter(o => o.status === f.status);
  if (f.tab !== "All") {
    const allowed = TAB_STATUSES[f.tab];
    rows = rows.filter(o => allowed.includes(o.status));
  }

  const totalCount = rows.length;
  const start      = (f.page - 1) * f.pageSize;
  const orders     = rows.slice(start, start + f.pageSize);

  const tabCounts: TabCounts = {
    packing:    _MOCK_ORDERS.filter(o => TAB_STATUSES.Packing.includes(o.status)).length,
    toAssign:   _MOCK_ORDERS.filter(o => TAB_STATUSES["To Assign"].includes(o.status)).length,
    inProgress: _MOCK_ORDERS.filter(o => TAB_STATUSES["In Progress"].includes(o.status)).length,
    done:       _MOCK_ORDERS.filter(o => TAB_STATUSES.Done.includes(o.status)).length,
    all:        _MOCK_ORDERS.length,
  };

  return { orders, totalCount, tabCounts };
}

/** GET /api/riders?shiftStatus=In+Store */
async function fetchRiders(status: RiderStatus): Promise<RidersResponse> {
  // TODO: API → const res = await fetch(`/api/riders?shiftStatus=${encodeURIComponent(status)}`); return res.json();
  void status; // used by API param; mock returns same list for all tabs
  return {
    riders:    _MOCK_RIDERS,
    totalCount: _MOCK_RIDERS.length,
    tabCounts: { inStore: 32, busy: 28, returning: 40 },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// HEADER
// ─────────────────────────────────────────────────────────────────────────────

function Header() {
  return (
    <header className="flex h-[93px] w-full shrink-0 items-center justify-between border-b border-gray-200 bg-white px-[24px]">
      <span className="text-[24px] font-semibold leading-none text-gray-900">Deliveries</span>
      <div className="flex items-center gap-[8px]">
        <button className="flex h-[33px] items-center gap-[6px] rounded-[8px] border border-gray-200 bg-white px-[12px] text-[13px] text-gray-700 transition-colors hover:bg-gray-50">
          <MapPin className="h-[14px] w-[14px] shrink-0 text-gray-400" />
          <span className="max-w-[260px] truncate">5th Block, Koramangala, near Jyoti Niva...122002</span>
          <ChevronDown className="h-[14px] w-[14px] shrink-0 text-gray-400" />
        </button>
        <button className="flex h-[33px] w-[33px] items-center justify-center rounded-[8px] text-gray-500 transition-colors hover:bg-gray-100">
          <Settings className="h-[16px] w-[16px]" />
        </button>
        <button className="flex h-[33px] w-[33px] items-center justify-center rounded-[8px] text-gray-500 transition-colors hover:bg-gray-100">
          <LogOut className="h-[16px] w-[16px]" />
        </button>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function DashboardPage() {

  // ── UI-only state ──────────────────────────────────────────────────────────
  const [autoAssign,     setAutoAssign]     = useState(true);
  const [activeRiderTab, setActiveRiderTab] = useState<RiderStatus>("In Store");
  const [riderPage,      setRiderPage]      = useState(1);
  const [riderPageSize]                     = useState(10);

  // ── Filter state → becomes API query params on integration ────────────────
  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_FILTERS);

  const setFilter = useCallback(
    <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) =>
      setFilters(prev => ({ ...prev, [key]: value, page: 1 })),
    []
  );

  // ── Data state (all populated via service calls below) ────────────────────
  const [metrics,      setMetrics]      = useState<DashboardMetrics | null>(null);
  const [ordersData,   setOrdersData]   = useState<OrdersResponse   | null>(null);
  const [ridersData,   setRidersData]   = useState<RidersResponse   | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(true);

  // ── Fetch metrics once on mount ────────────────────────────────────────────
  useEffect(() => {
    fetchMetrics().then(setMetrics);
  }, []);

  // ── Fetch orders whenever filters change ──────────────────────────────────
  useEffect(() => {
    setOrdersLoading(true);
    fetchOrders(filters)
      .then(setOrdersData)
      .finally(() => setOrdersLoading(false));
  }, [filters]);

  // ── Fetch riders whenever tab changes ─────────────────────────────────────
  useEffect(() => {
    fetchRiders(activeRiderTab).then(setRidersData);
  }, [activeRiderTab]);

  // ── Derived values (safe defaults while loading) ──────────────────────────
  const orders      = ordersData?.orders     ?? [];
  const tabCounts   = ordersData?.tabCounts;
  const riders      = ridersData?.riders     ?? [];
  const riderCounts = ridersData?.tabCounts;
  const totalOrders = ordersData?.totalCount ?? 0;
  const totalPages  = Math.max(1, Math.ceil(totalOrders / filters.pageSize));

  const ORDER_TABS: { label: OrderTab; count: number }[] = [
    { label: "Packing",      count: tabCounts?.packing    ?? 0  },
    { label: "To Assign",    count: tabCounts?.toAssign   ?? 0  },
    { label: "In Progress",  count: tabCounts?.inProgress ?? 0  },
    { label: "Done",         count: tabCounts?.done       ?? 0  },
    { label: "All",          count: tabCounts?.all        ?? 0  },
  ];

  const RIDER_TABS: { label: RiderStatus; count: number }[] = [
    { label: "In Store",  count: riderCounts?.inStore   ?? 0 },
    { label: "Busy",      count: riderCounts?.busy      ?? 0 },
    { label: "Returning", count: riderCounts?.returning ?? 0 },
  ];

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F3F4F6]">

      {/* Sidebar */}
      <aside className="flex h-full w-[73px] shrink-0 flex-col items-center border-r border-gray-200 bg-white">
        <div className="flex h-[93px] w-full shrink-0 items-center justify-center border-b border-gray-200">
          <img src="/logo.png" alt="FreshTerra" className="h-[20px] w-[56px] object-contain" />
        </div>
        <div className="flex flex-col items-center gap-[8px] pt-[16px]">
          <button className="flex h-[40px] w-[40px] items-center justify-center rounded-[6px] bg-[#18532F] text-white">
            <Package className="h-[24px] w-[24px]" />
          </button>
          <button className="flex h-[40px] w-[40px] items-center justify-center rounded-[6px] text-gray-600 transition-colors hover:bg-gray-100">
            <Users className="h-[24px] w-[24px]" />
          </button>
          <button className="flex h-[40px] w-[40px] items-center justify-center rounded-[6px] text-gray-600 transition-colors hover:bg-gray-100">
            <Truck className="h-[24px] w-[24px]" />
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        {/* Body */}
        <div className="flex min-h-0 flex-1 gap-[16px] overflow-hidden bg-[#F3F4F6] pb-[61px] pl-[24px] pr-[24px] pt-[16px]">

          {/* ── LEFT: Orders ────────────────────────────────────────────── */}
          <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-gray-200 bg-white">

            {/* Order metric cards */}
            <div className="flex shrink-0 gap-[12px] p-[16px]">
              {[
                { label: "Orders Today",   value: metrics?.ordersToday   ?? "—",         color: "text-black"     },
                { label: "Completion",     value: metrics ? `${metrics.completionPct}%` : "—", color: "text-black" },
                { label: "Orders at Risk", value: metrics?.ordersAtRisk  ?? "—",         color: "text-amber-500" },
                { label: "Breaches",       value: metrics?.breaches      ?? "—",         color: "text-red-600"   },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex flex-1 flex-col gap-[8px] rounded-[6px] border border-gray-200 p-[12px]">
                  <span className="text-[12px] font-normal leading-[140%] text-black">{label}</span>
                  <span className={`text-[20px] font-semibold leading-[32px] ${color}`}>{String(value)}</span>
                </div>
              ))}
            </div>

            {/* Deliveries header */}
            <div className="flex shrink-0 items-center justify-between px-[16px] pb-[12px] pt-[8px]">
              <span className="text-[16px] font-bold leading-[20px] text-black">Deliveries</span>
              <div className="flex items-center gap-[8px]">
                <button className="flex h-[32px] w-[32px] items-center justify-center rounded-[6px] bg-[#467559] text-white">
                  <Download className="h-[16px] w-[16px]" />
                </button>
                <button
                  onClick={() => setAutoAssign(v => !v)}
                  className="flex h-[32px] items-center gap-[6px] rounded-[6px] border-[1.5px] border-[#18532F] px-[12px] text-[12px] font-medium text-[#18532F]"
                >
                  Auto assigning orders
                  {autoAssign
                    ? <Pause className="h-[13px] w-[13px] fill-current" />
                    : <Play  className="h-[13px] w-[13px] fill-current" />}
                </button>
              </div>
            </div>

            {/* Order type tabs */}
            <div className="shrink-0 pl-[16px] pr-[130px] pb-[16px]">
              <div className="flex w-full rounded-[6px] border border-[#E5E7EA] bg-white p-[6px]">
                {ORDER_TABS.map(({ label, count }) => (
                  <button
                    key={label}
                    onClick={() => setFilter("tab", label)}
                    className={`flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[14px] font-medium leading-[16px] transition-colors ${
                      filters.tab === label
                        ? "bg-[#18532F] text-white"
                        : "text-black hover:bg-gray-50"
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
            </div>

            {/* Table container */}
            <div className="mx-[16px] mb-[16px] flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px] border border-gray-200">
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-white">

                    {/* Column headers */}
                    <tr className="border-b border-gray-200">
                      <th className="w-[143px] px-[16px] py-[12px] text-left text-[14px] font-bold leading-[150%] text-black">Delivery Note</th>
                      <th className="w-[143px] px-[16px] py-[12px] text-left text-[14px] font-bold leading-[150%] text-black">Order Time</th>
                      <th className="w-[208px] px-[16px] py-[12px] text-left text-[14px] font-bold leading-[150%] text-black">Delivery Address</th>
                      <th className="w-[143px] px-[16px] py-[12px] text-left text-[14px] font-bold leading-[150%] text-black">SLA End</th>
                      <th className="w-[143px] px-[16px] py-[12px] text-left text-[14px] font-bold leading-[150%] text-black">Rider</th>
                      <th className="w-[127px] px-[12px] py-[10px] pr-[16px] text-left text-[14px] font-bold leading-[150%] text-black">Status</th>
                    </tr>

                    {/* Filter row */}
                    <tr className="border-b border-gray-100">
                      {[
                        { value: filters.orderId,   onChange: (v: string) => setFilter("orderId",   v), placeholder: "Search Order",            icon: <Search   className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" /> },
                        { value: filters.orderDate, onChange: (v: string) => setFilter("orderDate", v), placeholder: "DD-MM-YYYY",              icon: <Calendar className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" /> },
                        { value: filters.address,   onChange: (v: string) => setFilter("address",   v), placeholder: "Search Delivery Address", icon: <Search   className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" /> },
                        { value: filters.sla,       onChange: (v: string) => setFilter("sla",       v), placeholder: "DD-MM-YYYY",              icon: <Calendar className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" /> },
                        { value: filters.rider,     onChange: (v: string) => setFilter("rider",     v), placeholder: "Search Rider",            icon: <Search   className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" /> },
                      ].map(({ value, onChange, placeholder, icon }) => (
                        <td key={placeholder} className="px-[16px] pb-[12px] pt-[10px]">
                          <div className="flex items-center gap-[6px] border-b border-[#9EA2AE] pb-[4px]">
                            <input
                              value={value}
                              onChange={e => onChange(e.target.value)}
                              placeholder={placeholder}
                              className="w-full bg-transparent text-[12px] font-normal leading-[140%] text-gray-700 placeholder:font-normal placeholder:text-[#9EA2AE] focus:outline-none"
                            />
                            {icon}
                          </div>
                        </td>
                      ))}
                      <td className="px-[16px] pb-[12px] pt-[10px]">
                        <div className="flex items-center gap-[6px] border-b border-[#9EA2AE] pb-[4px]">
                          <select
                            value={filters.status}
                            onChange={e => setFilter("status", e.target.value)}
                            className="w-full appearance-none bg-transparent text-[12px] font-normal leading-[140%] text-[#9EA2AE] focus:outline-none"
                          >
                            <option value="">Select Status</option>
                            {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <ChevronDown className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" />
                        </div>
                      </td>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {ordersLoading ? (
                      <tr>
                        <td colSpan={6} className="py-[32px] text-center text-[13px] text-gray-400">
                          Loading…
                        </td>
                      </tr>
                    ) : orders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-[32px] text-center text-[13px] text-gray-400">
                          No orders found.
                        </td>
                      </tr>
                    ) : orders.map((order, i) => (
                      <tr key={`${order.id}-${i}`} className="cursor-pointer transition-colors hover:bg-gray-50">
                        <td className="px-[16px] py-[12px] text-[13px] font-medium text-blue-600">{order.id}</td>
                        <td className="whitespace-nowrap px-[16px] py-[12px] text-[13px] text-gray-700">{order.time}</td>
                        <td className="max-w-[180px] truncate px-[16px] py-[12px] text-[13px] text-gray-700">{order.address}</td>
                        <td className="whitespace-nowrap px-[16px] py-[12px] text-[13px] text-gray-700">{order.sla}</td>
                        <td className="px-[16px] py-[12px]">
                          {order.rider ? (
                            <>
                              <p className="text-[13px] font-medium text-gray-800">{order.rider.name}</p>
                              <p className="text-[11px] text-gray-500">{order.rider.phone}</p>
                            </>
                          ) : (
                            <span className="text-[12px] text-gray-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-[16px] py-[12px]">
                          <span className={`inline-flex items-center justify-center rounded-[4px] px-[8px] py-[3px] text-[11px] font-medium ${STATUS_COLORS[order.status] ?? "bg-gray-100 text-gray-600"}`}>
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Orders pagination */}
            <div className="flex h-[48px] shrink-0 items-center justify-center gap-[16px] bg-white">
              <span className="text-[14px] font-normal leading-[100%] text-gray-600">Page</span>
              <button
                onClick={() => setFilter("page", Math.max(1, filters.page - 1))}
                disabled={filters.page <= 1}
                className="flex items-center justify-center text-gray-400 transition-colors hover:text-gray-600 disabled:opacity-30"
              >
                <ChevronLeft className="h-[14px] w-[14px]" />
              </button>
              <span className="flex h-[24px] w-[24px] items-center justify-center rounded-full bg-[#18532F] text-[12px] font-semibold text-white">
                {filters.page}
              </span>
              <button
                onClick={() => setFilter("page", Math.min(totalPages, filters.page + 1))}
                disabled={filters.page >= totalPages}
                className="flex items-center justify-center text-gray-400 transition-colors hover:text-gray-600 disabled:opacity-30"
              >
                <ChevronRight className="h-[14px] w-[14px]" />
              </button>
              <div className="flex flex-col items-center gap-[3px]">
                <div className="flex items-center gap-[4px]">
                  <select
                    value={filters.pageSize}
                    onChange={e => { setFilter("pageSize", Number(e.target.value)); }}
                    className="appearance-none bg-transparent text-[14px] font-normal text-gray-700 focus:outline-none"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                  <ChevronDown className="pointer-events-none h-[12px] w-[12px] text-gray-500" />
                </div>
                <div className="h-[1px] w-[42px] rounded-[23px] bg-[#18532F]" />
              </div>
            </div>

          </div>
          {/* end left card */}

          {/* ── RIGHT: Riders ────────────────────────────────────────────── */}
          <div className="flex h-full w-[358px] shrink-0 flex-col overflow-hidden rounded-[12px] border border-gray-200 bg-white">

            {/* Rider metric cards */}
            <div className="flex shrink-0 gap-[12px] px-[16px] py-[16px]">
              {[
                { label: "Active Riders",   value: metrics?.activeRiders   ?? "—" },
                { label: "Idle Riders",     value: metrics?.idleRiders     ?? "—" },
                { label: "Inactive Riders", value: metrics?.inactiveRiders ?? "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex flex-1 flex-col gap-[8px] rounded-[6px] border border-gray-200 bg-white p-[12px]">
                  <span className="text-[12px] font-normal leading-[140%] text-black">{label}</span>
                  <span className="text-[20px] font-semibold leading-[32px] text-black">{String(value)}</span>
                </div>
              ))}
            </div>

            {/* Riders heading */}
            <div className="shrink-0 px-[16px] pb-[12px] pt-[8px]">
              <span className="text-[16px] font-bold leading-[20px] text-black">Riders</span>
            </div>

            {/* Rider status tabs */}
            <div className="shrink-0 px-[16px]">
              <div className="flex items-center rounded-[6px] border border-[#E5E7EA] bg-white px-[8px] py-[6px]">
                {RIDER_TABS.map(({ label, count }) => (
                  <button
                    key={label}
                    onClick={() => setActiveRiderTab(label)}
                    className={`w-[103px] shrink-0 rounded-[4px] py-[3px] text-center text-[14px] font-bold leading-[16px] transition-colors ${
                      activeRiderTab === label
                        ? "bg-[#18532F] text-white"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
            </div>

            {/* Rider list container */}
            <div className="mt-[16px] flex min-h-0 flex-1 flex-col overflow-hidden px-[16px] pb-[16px]">
              <div className="flex h-full flex-col overflow-hidden rounded-[12px] border border-gray-200 bg-white">

                {/* "Rider" heading */}
                <div className="shrink-0 px-[16px] pb-[24px] pt-[12px]">
                  <span className="text-[14px] font-bold leading-[21px] text-black">Rider</span>
                </div>

                {/* Search Rider */}
                <div className="shrink-0 px-[16px] pb-[12px]">
                  <div className="flex w-[160px] items-center gap-[3px] border-b border-[#9EA2AE] pb-[3px]">
                    <input
                      placeholder="Search Rider"
                      className="w-full bg-transparent text-[12px] font-normal leading-[140%] text-gray-700 placeholder:text-[#9EA2AE] focus:outline-none"
                    />
                    <Search className="h-[13px] w-[13px] shrink-0 text-[#9EA2AE]" />
                  </div>
                </div>

                {/* Rider list */}
                <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
                  {riders.map(rider => (
                    <div key={rider.id} className="flex items-center px-[16px] py-[12px]">
                      <div>
                        <p className="text-[14px] font-semibold leading-[20px] text-gray-900">{rider.name}</p>
                        <p className="text-[12px] leading-[16px] text-gray-500">{rider.phone}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Rider pagination */}
                <div className="flex shrink-0 items-center justify-center gap-[8px] border-t border-gray-100 py-[12px]">
                  <span className="text-[12px] text-gray-600">Page</span>
                  <button
                    onClick={() => setRiderPage(p => Math.max(1, p - 1))}
                    disabled={riderPage <= 1}
                    className="flex h-[24px] w-[24px] items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-[12px] w-[12px]" />
                  </button>
                  <span className="flex h-[24px] w-[24px] items-center justify-center rounded-md bg-[#18532F] text-[11px] font-bold text-white">
                    {riderPage}
                  </span>
                  <button
                    onClick={() => setRiderPage(p => p + 1)}
                    disabled={riderPage * riderPageSize >= (ridersData?.totalCount ?? 0)}
                    className="flex h-[24px] w-[24px] items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                  >
                    <ChevronRight className="h-[12px] w-[12px]" />
                  </button>
                  <div className="relative">
                    <select className="h-[24px] appearance-none rounded-md border border-gray-200 bg-white pl-[8px] pr-[20px] text-[11px] text-gray-600 focus:outline-none">
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-[4px] top-1/2 h-[10px] w-[10px] -translate-y-1/2 text-gray-400" />
                  </div>
                </div>

              </div>
            </div>

          </div>
          {/* end right card */}

        </div>
      </div>
    </div>
  );
}
