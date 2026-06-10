/**
 * MOCK DATA — replace with real API client calls on backend integration.
 *
 * Integration pattern per export:
 *  MOCK_METRICS       →  GET /api/dashboard/metrics
 *  MOCK_TAB_COUNTS    →  included in GET /api/orders response headers/meta
 *  MOCK_RIDER_COUNTS  →  included in GET /api/riders response headers/meta
 *  MOCK_ORDERS        →  GET /api/orders?{OrderFilters as URLSearchParams}
 *  MOCK_SHIFT_RIDERS  →  GET /api/riders?shiftStatus={RiderShiftTab}
 *  MOCK_ELIGIBLE      →  GET /api/riders/eligible
 *  MOCK_DISPATCH_SETTINGS → GET /api/settings (PUT to save)
 *  signIn()           →  POST /api/auth/signin (mock-only, no real auth — §9 Q10)
 */

import type {
  DashboardMetrics,
  TabCounts,
  RiderTabCounts,
  Order,
  OrderStatus,
  OrderTab,
  OrderFilters,
  OrdersResponse,
  RidersResponse,
  RosterResponse,
  RiderShiftTab,
  MonitoringStatus,
  DispatchClass,
  ShiftRider,
  EligibleRider,
  RiderRow,
  KycStatus,
  RiderPresenceStatus,
  RiderRosterMetrics,
  RiderRosterFilters,
  RiderDetail,
  AttendanceDraft,
  LogEntry,
  DispatchSettings,
  SignInForm,
} from "@/types/dashboard";

// ─── Metrics ──────────────────────────────────────────────────────────────────

export const MOCK_METRICS: DashboardMetrics = {
  ordersToday:    136,
  completionPct:  94.8,
  ordersAtRisk:   2,
  breaches:       5,
  activeRiders:   100,
  idleRiders:     4,
  inactiveRiders: 5,
};

// ─── Tab Counts ───────────────────────────────────────────────────────────────

export const MOCK_TAB_COUNTS: TabCounts = {
  packing:    50,
  toAssign:   250,
  inProgress: 250,
  done:       734,
  all:        1234,
};

export const MOCK_RIDER_COUNTS: RiderTabCounts = {
  inStore:   32,
  busy:      28,
  returning: 40,
};

// ─── Orders ───────────────────────────────────────────────────────────────────

const BASE_ORDERS: Order[] = [
  {
    id: "#12456", customerName: "Amit Sharma", customerPhone: "+91 9811122233",
    orderTime: "16 Jul, 09:03 PM",
    merchant: "Fresh Mart", deliverySlot: "16 Jul, 09:15–09:45 PM",
    deliveryAddress: "Asok Vihar, Nirman Bha...122001",
    fullAddress: "B-204, Asok Vihar Phase II, Nirman Bhawan, New Delhi 122001",
    eta: "16 Jul, 09:45 PM", delayMinutes: 27, orderValue: 840,
    totalWeight: "8.5 kgs", deliveryOtp: "4821",
    dispatchClass: "Frozen", monitoringStatus: "Breach",
    rider: { id: "R01", name: "Rajesh Kumar", phone: "+91 9034565762" },
    payment: { type: "COD", amount: 840 },
    status: "To be Packed",
    items: [
      { name: "Fresh Vegetables",   qty: 2, unit: "kg",   price: 120 },
      { name: "Organic Rice (5kg)", qty: 1, unit: "item", price: 350 },
      { name: "Farm Eggs (12 pcs)", qty: 1, unit: "item", price: 350 },
    ],
    // VISUAL-QA (fix E): enriched to the design's filled timeline steps — Order
    // Placed / Packing Started / Assigned to Rider / Out for Delivery (with
    // plausible times). The trailing "Expected Delivery" hollow/future step is
    // rendered separately by the page from `eta` (16 Jul, 09:45 PM). Types unchanged.
    timeline: [
      { event: "Order Placed",     time: "09:03 PM", actor: "system" },
      { event: "Packing Started",  time: "09:07 PM", actor: "system" },
      { event: "Assigned to Rider", time: "09:14 PM", actor: "system" },
      { event: "Out for Delivery", time: "09:21 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12389", customerName: "Priya Singh", customerPhone: "+91 9820098765",
    orderTime: "16 Jul, 09:10 PM",
    merchant: "Fresh Mart", deliverySlot: "16 Jul, 09:25–09:55 PM",
    deliveryAddress: "DLF Phase 3, Gurugram...122001",
    fullAddress: "Tower A, DLF Phase 3, Sector 24, Gurugram, Haryana 122001",
    eta: "16 Jul, 09:55 PM", delayMinutes: 15, orderValue: 1250,
    totalWeight: "3.2 kgs", deliveryOtp: "7193",
    dispatchClass: "Chilled", monitoringStatus: "At Risk",
    rider: { id: "R02", name: "Suresh Yadav", phone: "+91 9876543210" },
    payment: { type: "Prepaid", amount: 1250 },
    status: "Out for Delivery",
    items: [{ name: "Yogurt 400g", qty: 3 }, { name: "Fresh Milk 1L", qty: 2 }],
    timeline: [
      { event: "Order Placed",     time: "09:10 PM", actor: "system" },
      { event: "Ready",            time: "09:18 PM", actor: "system" },
      { event: "Assigned",         time: "09:20 PM", actor: "system" },
      { event: "Out for Delivery", time: "09:28 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12490", customerName: "Rahul Verma", customerPhone: "+91 9899011223",
    orderTime: "16 Jul, 08:50 PM",
    merchant: "Daily Basket", deliverySlot: "16 Jul, 09:05–09:35 PM",
    deliveryAddress: "Sector 18, Noida...201301",
    fullAddress: "C-12, Sector 18, Atta Market, Noida, UP 201301",
    eta: "16 Jul, 09:35 PM", delayMinutes: 1, orderValue: 320,
    totalWeight: "1.4 kgs", deliveryOtp: "5046",
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R03", name: "Vikram Das", phone: "+91 9123456780" },
    payment: { type: "COD", amount: 320 },
    status: "Out for Delivery",
    items: [{ name: "Chips 150g", qty: 4 }, { name: "Cookies 250g", qty: 2 }],
    timeline: [
      { event: "Order Placed",     time: "08:50 PM", actor: "system" },
      { event: "Ready",            time: "08:58 PM", actor: "system" },
      { event: "Assigned",         time: "09:00 PM", actor: "system" },
      { event: "Out for Delivery", time: "09:08 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12491", customerName: "Neha Gupta", customerPhone: "+91 9810044556",
    orderTime: "16 Jul, 07:30 PM",
    merchant: "Fresh Mart", deliverySlot: "16 Jul, 07:45–08:15 PM",
    deliveryAddress: "Vasant Kunj, New Delhi...110070",
    fullAddress: "H-5/28, Vasant Kunj Sector C, New Delhi 110070",
    eta: "16 Jul, 08:15 PM", delayMinutes: 33, orderValue: 2100,
    totalWeight: "2.0 kgs", deliveryOtp: "8260",
    dispatchClass: "Frozen", monitoringStatus: "Breach",
    rider: { id: "R04", name: "Arun Mishra", phone: "+91 9988776655" },
    payment: { type: "Prepaid", amount: 2100 },
    status: "RTO",
    items: [{ name: "Frozen Fish 1kg", qty: 1 }, { name: "Frozen Chicken 500g", qty: 2 }],
    timeline: [
      { event: "Order Placed",       time: "07:30 PM", actor: "system"     },
      { event: "Delivery Attempted", time: "08:22 PM", actor: "rider"      },
      { event: "RTO",                time: "08:35 PM", actor: "dispatcher" },
    ],
  },
  {
    id: "#12492", customerName: "Kavita Reddy", customerPhone: "+91 9844556677",
    orderTime: "16 Jul, 08:00 PM",
    merchant: "Green Grocer", deliverySlot: "16 Jul, 08:15–08:45 PM",
    deliveryAddress: "Koramangala 5th Block...560095",
    fullAddress: "Flat 302, Sri Datta Apartments, 5th Block, Koramangala, Bengaluru 560095",
    eta: "16 Jul, 08:45 PM", delayMinutes: 12, orderValue: 680,
    totalWeight: "0.9 kgs", deliveryOtp: "3375",
    dispatchClass: "Chilled", monitoringStatus: "At Risk",
    rider: { id: "R05", name: "Ravi Teja", phone: "+91 9012345678" },
    payment: { type: "COD", amount: 680 },
    status: "Delivery Attempted",
    items: [{ name: "Paneer 200g", qty: 2 }, { name: "Curd 500ml", qty: 1 }],
    timeline: [
      { event: "Order Placed",       time: "08:00 PM", actor: "system" },
      { event: "Assigned",           time: "08:10 PM", actor: "system" },
      { event: "Out for Delivery",   time: "08:18 PM", actor: "rider"  },
      { event: "Reached Delivery",   time: "08:40 PM", actor: "rider"  },
      { event: "Delivery Attempted", time: "08:50 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12493", customerName: "Ankit Joshi", customerPhone: "+91 9920033445",
    orderTime: "16 Jul, 06:30 PM",
    merchant: "Daily Basket", deliverySlot: "16 Jul, 06:45–07:15 PM",
    deliveryAddress: "Powai, Mumbai...400076",
    fullAddress: "B-103, Hiranandani Gardens, Powai, Mumbai 400076",
    eta: "16 Jul, 07:15 PM", delayMinutes: 0, orderValue: 450,
    totalWeight: "2.6 kgs", deliveryOtp: "1902",
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R06", name: "Santosh Kumar", phone: "+91 9876012345" },
    payment: { type: "Prepaid", amount: 450 },
    status: "Delivered",
    items: [{ name: "Biscuits 400g", qty: 3 }, { name: "Juice 1L", qty: 2 }],
    timeline: [
      { event: "Order Placed",     time: "06:30 PM", actor: "system" },
      { event: "Assigned",         time: "06:40 PM", actor: "system" },
      { event: "Out for Delivery", time: "06:48 PM", actor: "rider"  },
      { event: "Delivered",        time: "07:10 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12494", customerName: "Divya Nair", customerPhone: "+91 9886677889",
    orderTime: "16 Jul, 09:00 PM",
    merchant: "Fresh Mart", deliverySlot: "16 Jul, 09:20–09:50 PM",
    deliveryAddress: "Indiranagar, Bengaluru...560038",
    fullAddress: "12th Cross, Indiranagar Stage 2, Bengaluru 560038",
    eta: "16 Jul, 09:50 PM", delayMinutes: 0, orderValue: 930,
    totalWeight: "0.5 kgs", deliveryOtp: null,
    dispatchClass: "Chilled", monitoringStatus: "On Time",
    rider: null,
    payment: { type: "COD", amount: 930 },
    status: "Ready",
    items: [{ name: "Cheese Slices 200g", qty: 1 }, { name: "Butter 100g", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "09:00 PM", actor: "system" },
      { event: "Ready",        time: "09:08 PM", actor: "system" },
    ],
  },
  {
    id: "#12495", customerName: "Mohan Pillai", customerPhone: "+91 9701122334",
    orderTime: "16 Jul, 08:45 PM",
    merchant: "Green Grocer", deliverySlot: "16 Jul, 09:00–09:30 PM",
    deliveryAddress: "Madhapur, Hyderabad...500081",
    fullAddress: "Plot 22, Kavuri Hills, Madhapur, Hyderabad 500081",
    eta: "16 Jul, 09:30 PM", delayMinutes: 2, orderValue: 760,
    totalWeight: "7.0 kgs", deliveryOtp: "6614",
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R07", name: "Ganesh Rao", phone: "+91 9812345670" },
    payment: { type: "Prepaid", amount: 760 },
    status: "Assigned",
    items: [{ name: "Rice 5kg", qty: 1 }, { name: "Dal 1kg", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "08:45 PM", actor: "system" },
      { event: "Ready",        time: "08:53 PM", actor: "system" },
      { event: "Assigned",     time: "08:55 PM", actor: "system" },
    ],
  },
  {
    id: "#12496", customerName: "Sunita Mehta", customerPhone: "+91 9930044556",
    orderTime: "16 Jul, 07:00 PM",
    merchant: "Fresh Mart", deliverySlot: "16 Jul, 07:15–07:45 PM",
    deliveryAddress: "Bandra West, Mumbai...400050",
    fullAddress: "8th Road, Khar West, Mumbai 400052",
    eta: "16 Jul, 07:45 PM", delayMinutes: 0, orderValue: 1480,
    totalWeight: "2.5 kgs", deliveryOtp: "2748",
    dispatchClass: "Frozen", monitoringStatus: "On Time",
    rider: { id: "R08", name: "Deepak Singh", phone: "+91 9034567891" },
    payment: { type: "COD", amount: 1480 },
    status: "Delivered",
    items: [{ name: "Frozen Prawns 500g", qty: 2 }, { name: "Ice Cream 500ml", qty: 3 }],
    timeline: [
      { event: "Order Placed",     time: "07:00 PM", actor: "system" },
      { event: "Assigned",         time: "07:12 PM", actor: "system" },
      { event: "Out for Delivery", time: "07:20 PM", actor: "rider"  },
      { event: "Delivered",        time: "07:42 PM", actor: "rider"  },
    ],
  },
  {
    id: "#12497", customerName: "Kiran Rao", customerPhone: "+91 9844011998",
    orderTime: "16 Jul, 09:15 PM",
    merchant: "Daily Basket", deliverySlot: "16 Jul, 09:30–10:00 PM",
    deliveryAddress: "HSR Layout, Bengaluru...560102",
    fullAddress: "Sector 3, HSR Layout, Bengaluru 560102",
    eta: "16 Jul, 10:00 PM", delayMinutes: 0, orderValue: 580,
    totalWeight: "1.5 kgs", deliveryOtp: null,
    dispatchClass: "Chilled", monitoringStatus: "On Time",
    rider: null,
    payment: { type: "Prepaid", amount: 580 },
    status: "To be Packed",
    items: [{ name: "Greek Yogurt 200g", qty: 4 }, { name: "Smoothie 330ml", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "09:15 PM", actor: "system" },
      { event: "To be Packed", time: "09:15 PM", actor: "system" },
    ],
  },
];

// The Express Hub orders table paginates over many orders. The 10 hand-authored
// BASE_ORDERS are augmented with generated orders (unique ids + VARIED visible
// fields: customer, address, status, class, value) so the list spans multiple
// pages of distinct-looking rows and the Prev/Next pager is exercised.
// TODO(api): the real GET /api/orders returns the full paged list — drop this then.
const GEN_NAMES = [
  "Rohan Mehta", "Anjali Verma", "Karan Singh", "Pooja Nair", "Vivek Sharma",
  "Sneha Iyer", "Manish Gupta", "Deepa Rao", "Aakash Jain", "Ritu Desai",
];
const GEN_ADDRESSES: [string, string][] = [
  ["Salt Lake, Kolkata...700091",     "AE-22, Salt Lake Sector 1, Kolkata 700091"],
  ["Aundh, Pune...411007",            "Flat 7, Sanewadi, Aundh, Pune 411007"],
  ["Banjara Hills, Hyderabad...500034","Road 12, Banjara Hills, Hyderabad 500034"],
  ["Anna Nagar, Chennai...600040",    "B-9, 2nd Ave, Anna Nagar, Chennai 600040"],
  ["Viman Nagar, Pune...411014",      "Lane 5, Viman Nagar, Pune 411014"],
];
const GEN_STATUSES: OrderStatus[] = [
  "To be Packed", "Ready", "Assigned", "Out for Delivery", "Delivered",
  "Delivery Attempted", "RTO", "Pickup Completed",
];
const GEN_MONITORING: MonitoringStatus[] = ["On Time", "At Risk", "Breach"];
const GEN_CLASSES: DispatchClass[] = ["Frozen", "Chilled", "Ambient"];

export const MOCK_ORDERS: Order[] = [
  ...BASE_ORDERS,
  ...Array.from({ length: 30 }, (_, i) => {
    const base = BASE_ORDERS[i % BASE_ORDERS.length];
    const [deliveryAddress, fullAddress] = GEN_ADDRESSES[i % GEN_ADDRESSES.length];
    const orderValue = 300 + ((i * 137) % 1900);
    return {
      ...base,
      id: `#${12498 + i}`,
      customerName: GEN_NAMES[i % GEN_NAMES.length],
      customerPhone: `+91 90${String(10000000 + i * 31337).slice(0, 8)}`,
      deliveryAddress,
      fullAddress,
      status: GEN_STATUSES[i % GEN_STATUSES.length],
      monitoringStatus: GEN_MONITORING[i % GEN_MONITORING.length],
      dispatchClass: GEN_CLASSES[i % GEN_CLASSES.length],
      orderValue,
      payment: { type: base.payment.type, amount: orderValue },
    };
  }),
];

// ─── Riders on Shift ──────────────────────────────────────────────────────────

const BASE_SHIFT_RIDERS: ShiftRider[] = [
  { id: "R01", name: "Rajesh Kumar",  phone: "+91 9034565762", initials: "RK", load: null, eta: "07:23 PM" },
  { id: "R02", name: "Suresh Yadav",  phone: "+91 9876543210", initials: "SY", load: 2,    eta: "07:23 PM" },
  { id: "R03", name: "Vikram Das",    phone: "+91 9123456780", initials: "VD", load: 1,    eta: "07:45 PM" },
  { id: "R04", name: "Arun Mishra",   phone: "+91 9988776655", initials: "AM", load: 3,    eta: "08:00 PM" },
  { id: "R05", name: "Ravi Teja",     phone: "+91 9012345678", initials: "RT", load: null, eta: "08:00 PM" },
  { id: "R06", name: "Santosh Kumar", phone: "+91 9876012345", initials: "SK", load: 2,    eta: "08:15 PM" },
  { id: "R07", name: "Ganesh Rao",    phone: "+91 9812345670", initials: "GR", load: 1,    eta: "08:15 PM" },
  { id: "R08", name: "Deepak Singh",  phone: "+91 9034567891", initials: "DS", load: 4,    eta: "08:30 PM" },
  { id: "R09", name: "Ramesh Patil",  phone: "+91 9765432100", initials: "RP", load: null, eta: "08:30 PM" },
  { id: "R10", name: "Sanjay Gupta",  phone: "+91 9654321090", initials: "SG", load: 2,    eta: "08:45 PM" },
];

// Augmented with generated riders (unique ids + varied name/load/eta) so the
// Express Hub rider panel spans multiple pages. TODO(api): GET /api/riders.
const GEN_RIDER_ETAS = ["07:30 PM", "07:50 PM", "08:05 PM", "08:20 PM", "08:40 PM", "09:00 PM"];
export const MOCK_SHIFT_RIDERS: ShiftRider[] = [
  ...BASE_SHIFT_RIDERS,
  ...Array.from({ length: 20 }, (_, i) => {
    const name = GEN_NAMES[i % GEN_NAMES.length];
    return {
      id: `R${String(11 + i).padStart(2, "0")}`,
      name,
      phone: `+91 90${String(20000000 + i * 41719).slice(0, 8)}`,
      initials: name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
      load: i % 3 === 0 ? null : (i % 4) + 1,
      eta: GEN_RIDER_ETAS[i % GEN_RIDER_ETAS.length],
    };
  }),
];

// ─── Eligible Riders for Assignment ──────────────────────────────────────────

export const MOCK_ELIGIBLE_RIDERS: EligibleRider[] = [
  { id: "R01", name: "Rajesh Kumar",  phone: "+91 9034565762", initials: "RK", idleSinceMinutes: 12, idleSinceDisplay: "12 min" },
  { id: "R02", name: "Suresh Yadav",  phone: "+91 9876543210", initials: "SY", idleSinceMinutes:  8, idleSinceDisplay:  "8 min" },
  { id: "R03", name: "Vikram Das",    phone: "+91 9123456780", initials: "VD", idleSinceMinutes: 25, idleSinceDisplay: "25 min" },
  { id: "R04", name: "Arun Mishra",   phone: "+91 9988776655", initials: "AM", idleSinceMinutes:  5, idleSinceDisplay:  "5 min" },
  { id: "R05", name: "Ravi Teja",     phone: "+91 9012345678", initials: "RT", idleSinceMinutes: 18, idleSinceDisplay: "18 min" },
  { id: "R06", name: "Santosh Kumar", phone: "+91 9876012345", initials: "SK", idleSinceMinutes:  3, idleSinceDisplay:  "3 min" },
  { id: "R07", name: "Ganesh Rao",    phone: "+91 9812345670", initials: "GR", idleSinceMinutes: 31, idleSinceDisplay: "31 min" },
  { id: "R08", name: "Deepak Singh",  phone: "+91 9034567891", initials: "DS", idleSinceMinutes:  9, idleSinceDisplay:  "9 min" },
  { id: "R09", name: "Ramesh Patil",  phone: "+91 9765432100", initials: "RP", idleSinceMinutes: 15, idleSinceDisplay: "15 min" },
  { id: "R10", name: "Sanjay Gupta",  phone: "+91 9654321090", initials: "SG", idleSinceMinutes: 22, idleSinceDisplay: "22 min" },
];

// ─── Rider Management roster (spec §5.4) ──────────────────────────────────────

export const MOCK_RIDER_ROSTER_METRICS: RiderRosterMetrics = {
  totalRiders:  1247,
  onboarded:    43,
  pending:      47,
  presentToday: 700,
  active:       510,
};

const BASE_RIDER_ROWS: RiderRow[] = [
  { id: "R-1001", name: "Rajesh Kumar",  phone: "+91 9034565762", warehouse: "Koramangala DC", lastPresentOn: "16 Jul 2026 · 09:03 PM", kycStatus: "Verified", currentStatus: "Active",      punchIn: "09:03 AM", punchOut: "-"       },
  { id: "R-1002", name: "Suresh Yadav",  phone: "+91 9876543210", warehouse: "HSR Layout DC",  lastPresentOn: "16 Jul 2026 · 08:41 PM", kycStatus: "Verified", currentStatus: "Active",      punchIn: "08:41 AM", punchOut: "17:05 PM" },
  { id: "R-1003", name: "Vikram Das",    phone: "+91 9123456780", warehouse: "Indiranagar DC", lastPresentOn: "15 Jul 2026 · 07:12 PM", kycStatus: "Pending",  currentStatus: "Inactive",    punchIn: "07:12 AM", punchOut: "17:05 PM" },
  { id: "R-1004", name: "Arun Mishra",   phone: "+91 9988776655", warehouse: "Koramangala DC", lastPresentOn: "16 Jul 2026 · 06:55 PM", kycStatus: "Verified", currentStatus: "Not Present", punchIn: "-",        punchOut: "-"        },
  { id: "R-1005", name: "Ravi Teja",     phone: "+91 9012345678", warehouse: "Whitefield DC",  lastPresentOn: "16 Jul 2026 · 09:20 PM", kycStatus: "Verified", currentStatus: "Active",      punchIn: "09:20 AM", punchOut: "-"        },
  { id: "R-1006", name: "Santosh Kumar", phone: "+91 9876012345", warehouse: "HSR Layout DC",  lastPresentOn: "14 Jul 2026 · 05:30 PM", kycStatus: "Rejected", currentStatus: "Inactive",    punchIn: "05:30 AM", punchOut: "17:05 PM" },
  { id: "R-1007", name: "Ganesh Rao",    phone: "+91 9812345670", warehouse: "Indiranagar DC", lastPresentOn: "16 Jul 2026 · 08:02 PM", kycStatus: "Verified", currentStatus: "Active",      punchIn: "08:02 AM", punchOut: "-"        },
  { id: "R-1008", name: "Deepak Singh",  phone: "+91 9034567891", warehouse: "Whitefield DC",  lastPresentOn: "16 Jul 2026 · 07:48 PM", kycStatus: "Pending",  currentStatus: "Not Present", punchIn: "-",        punchOut: "-"        },
  { id: "R-1009", name: "Ramesh Patil",  phone: "+91 9765432100", warehouse: "Koramangala DC", lastPresentOn: "16 Jul 2026 · 09:11 PM", kycStatus: "Verified", currentStatus: "Active",      punchIn: "09:11 AM", punchOut: "-"        },
  { id: "R-1010", name: "Sanjay Gupta",  phone: "+91 9654321090", warehouse: "HSR Layout DC",  lastPresentOn: "13 Jul 2026 · 04:15 PM", kycStatus: "Verified", currentStatus: "Inactive",    punchIn: "04:15 AM", punchOut: "17:05 PM" },
];

// Augmented with generated rows (unique ids + varied warehouse/kyc/status) so the
// roster spans multiple pages. fetchRiderDetail also resolves these ids, so a
// generated rider's detail page works too. TODO(api): GET /api/riders/roster.
const GEN_WAREHOUSES = ["Koramangala DC", "HSR Layout DC", "Indiranagar DC", "Whitefield DC"];
const GEN_KYC: KycStatus[] = ["Verified", "Pending", "Rejected"];
const GEN_PRESENCE: RiderPresenceStatus[] = ["Active", "Inactive", "Not Present"];
export const MOCK_RIDER_ROWS: RiderRow[] = [
  ...BASE_RIDER_ROWS,
  ...Array.from({ length: 30 }, (_, i) => {
    const name = GEN_NAMES[i % GEN_NAMES.length];
    const present = GEN_PRESENCE[i % GEN_PRESENCE.length];
    return {
      id: `R-${1011 + i}`,
      name,
      phone: `+91 90${String(30000000 + i * 27361).slice(0, 8)}`,
      warehouse: GEN_WAREHOUSES[i % GEN_WAREHOUSES.length],
      lastPresentOn: `${10 + (i % 7)} Jul 2026 · 0${1 + (i % 9)}:${String(10 + (i % 50)).padStart(2, "0")} PM`,
      kycStatus: GEN_KYC[i % GEN_KYC.length],
      currentStatus: present,
      punchIn: present === "Not Present" ? "-" : `0${1 + (i % 9)}:${String(10 + (i % 50)).padStart(2, "0")} AM`,
      punchOut: present === "Active" ? "-" : "17:05 PM",
    };
  }),
];

// ─── Rider Detail / Port View (spec §5.5) ─────────────────────────────────────

export const MOCK_RIDER_DETAIL: RiderDetail = {
  id: "R-1001", name: "Rajesh Kumar", initials: "RK",
  phone: "+91 9034565762", status: "Active", rating: 4.8,
  totalDeliveries: 1247, todaysDeliveries: 12,
  vehicleType: "Two Wheeler", registration: "KA 01 AB 1234",
  pan: "ABCDE1234F", aadhar: "XXXX XXXX 1234",
  accountHolder: "Rajesh Kumar", accountNumber: "XXXXXX7890",
  homeStore: "Megamart Store, Jagdeep nagar",
  brand: "Honda", drivingLicense: "KA0120190012345", ifscCode: "SBIN0001234",
  successRate: 98.5,
  perfTotal: 160, perfOnTime: 156, perfLate: 3, perfFailed: 1,
  todayAttendance: {
    checkIn: "9:02 AM", checkOut: "—", hoursWorked: "5h 30m", status: "Active",
  },
  currentOrders: [
    { orderId: "#12456", location: "Out for Delivery", date: "April 27, 2026", status: "At Risk"        },
    { orderId: "#12456", location: "In Store",         date: "April 26, 2026", status: "On Track"       },
    { orderId: "#12490", location: "Out for Delivery", date: "April 25, 2026", status: "On Track"       },
    { orderId: "#12456", location: "In Store",         date: "April 24, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
    { orderId: "#12492", location: "In Store",         date: "April 23, 2026", status: "On Track"       },
  ],
  attendanceHistory: [
    { date: "16 July, 6 PM", checkIn: "9:02 AM",  checkOut: "6:05 PM", hoursWorked: "9h 3m",  breakTime: "15m", inactiveTime: "15m", manualMark: true,  reason: "Rider's device location problem" },
    { date: "16 July, 6 PM", checkIn: "8:45 AM",  checkOut: "5:30 PM", hoursWorked: "9h 3m",  breakTime: "15m", inactiveTime: "15m", manualMark: false, reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "—",        checkOut: "—",       hoursWorked: "—",      breakTime: "—",   inactiveTime: "—",   manualMark: true,  reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "9:25 AM",  checkOut: "—",       hoursWorked: "—",      breakTime: "—",   inactiveTime: "—",   manualMark: true,  reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "—",        checkOut: "—",       hoursWorked: "—",      breakTime: "—",   inactiveTime: "—",   manualMark: false, reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "8:45 AM",  checkOut: "4:55 PM", hoursWorked: "8h 10m", breakTime: "15m", inactiveTime: "15m", manualMark: true,  reason: "Rider's device location problem" },
    { date: "16 July, 6 PM", checkIn: "—",        checkOut: "—",       hoursWorked: "—",      breakTime: "—",   inactiveTime: "—",   manualMark: false, reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "10:10 AM", checkOut: "6:10 PM", hoursWorked: "8h 0m",  breakTime: "15m", inactiveTime: "15m", manualMark: false, reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "10:10 AM", checkOut: "—",       hoursWorked: "—",      breakTime: "—",   inactiveTime: "—",   manualMark: false, reason: "N/A" },
    { date: "16 July, 6 PM", checkIn: "8:45 AM",  checkOut: "4:55 PM", hoursWorked: "8h 10m", breakTime: "15m", inactiveTime: "15m", manualMark: true,  reason: "Rider's device location problem" },
  ],
};

// ─── Dispatch Settings (spec §5.7) ────────────────────────────────────────────

export const MOCK_DISPATCH_SETTINGS: DispatchSettings = {
  dispatchEnabled:          true,
  breachThresholdPct:       NaN,  // empty by default — user fills in
  secondBreachThresholdPct: NaN,
  autoAssignTimeoutPct:     NaN,
  otpEnabled:               true,
  valueBasedOtpAmount:      NaN,
  geofenceEnabled:          true,
  geofenceRadiusMeters:     NaN,
};

// ─── Attendance draft (spec §5.6) ─────────────────────────────────────────────

export const MOCK_ATTENDANCE_DRAFT: AttendanceDraft = {
  riderId: "R-1001", riderName: "Pankaj Kumar",
  punchInTime: "", punchOutTime: "", reason: "",
};

// ─── Logs timeline (spec §5.8) ────────────────────────────────────────────────

export const MOCK_LOG_ENTRIES: LogEntry[] = [
  { id: "L1", orderId: "#12456", actor: "Pankaj Jain (Store Manager)", riderName: "Rajesh Kumar", timestamp: "June 10th, 2026 · 2:30 PM", status: "Order Assigned" },
  { id: "L2", orderId: "#12456", actor: "System",                       riderName: "Rajesh Kumar", reason: "ETA +5 mins", timestamp: "June 10th, 2026 · 2:42 PM", status: "At Risk" },
  { id: "L3", orderId: "#12456", actor: "Rajesh Kumar (Rider)",         riderName: "Rajesh Kumar", reason: "Customer not reachable", timestamp: "June 10th, 2026 · 3:05 PM", status: "Delivery Attempted" },
  { id: "L4", orderId: "#12456", actor: "System",                       riderName: "Rajesh Kumar", timestamp: "June 10th, 2026 · 3:10 PM", status: "Delayed" },
  { id: "L5", orderId: "#12456", actor: "Rajesh Kumar (Rider)",         riderName: "Rajesh Kumar", timestamp: "June 10th, 2026 · 3:18 PM", status: "Delivered" },
  { id: "L6", orderId: "#12456", actor: "Pankaj Jain (Store Manager)",  riderName: "Suresh Yadav", reason: "Rider reassigned", timestamp: "June 10th, 2026 · 3:25 PM", status: "Order Assigned" },
  { id: "L7", orderId: "#12456", actor: "System",                       riderName: "Suresh Yadav", reason: "ETA +8 mins", timestamp: "June 10th, 2026 · 3:33 PM", status: "At Risk" },
  { id: "L8", orderId: "#12456", actor: "System",                       riderName: "Suresh Yadav", timestamp: "June 10th, 2026 · 3:41 PM", status: "Delayed" },
  { id: "L9", orderId: "#12456", actor: "Suresh Yadav (Rider)",         riderName: "Suresh Yadav", timestamp: "June 10th, 2026 · 3:52 PM", status: "Delivered" },
];

// ─── Service accessors (TODO(api): swap mock → fetch()) ───────────────────────
// Same pattern as page.tsx fetch*: signatures stay stable, only bodies change.

/** GET /api/riders/roster/metrics */
export async function fetchRiderRosterMetrics(): Promise<RiderRosterMetrics> {
  // TODO(api): const res = await fetch("/api/riders/roster/metrics"); return res.json();
  return MOCK_RIDER_ROSTER_METRICS;
}

/** GET /api/riders/roster?{RiderRosterFilters as URLSearchParams} */
export async function fetchRiderRoster(
  f: RiderRosterFilters = { rider: "", phone: "", warehouse: "", lastDate: "", onboarding: "", status: "", page: 1, pageSize: 10 }
): Promise<RosterResponse> {
  // TODO(api): const res = await fetch(`/api/riders/roster?${new URLSearchParams(...)}`); return res.json();
  let rows = [...MOCK_RIDER_ROWS];
  if (f.rider)     rows = rows.filter(r => r.name.toLowerCase().includes(f.rider.toLowerCase()));
  if (f.phone)     rows = rows.filter(r => r.phone.includes(f.phone));
  if (f.warehouse) rows = rows.filter(r => r.warehouse === f.warehouse);
  if (f.status)    rows = rows.filter(r => r.currentStatus === f.status);
  const totalCount = rows.length;
  const start = (f.page - 1) * f.pageSize;
  return { rows: rows.slice(start, start + f.pageSize), totalCount };
}

/** GET /api/riders/:id — null on unknown id (404 contract, review finding). */
export async function fetchRiderDetail(id: string): Promise<RiderDetail | null> {
  // TODO(api): const res = await fetch(`/api/riders/${encodeURIComponent(id)}`);
  //            return res.ok ? res.json() : null;
  const row = MOCK_RIDER_ROWS.find((r) => r.id === id);
  if (!row) return null;
  // Mock: thread the roster row's identity through the canned profile so each
  // rider's detail page shows their own name/status.
  return {
    ...MOCK_RIDER_DETAIL,
    id: row.id,
    name: row.name,
    initials: row.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
    phone: row.phone,
    status: row.currentStatus,
  };
}

/** GET /api/riders/eligible — reassign drawer candidate list */
export async function fetchEligibleRiders(): Promise<EligibleRider[]> {
  // TODO(api): const res = await fetch("/api/riders/eligible"); return res.json();
  return MOCK_ELIGIBLE_RIDERS;
}

/** PUT /api/riders/:id/attendance */
export async function submitAttendance(draft: AttendanceDraft): Promise<{ ok: true }> {
  // TODO(api): await fetch(`/api/riders/${draft.riderId}/attendance`, { method: "PUT", body: JSON.stringify(draft) });
  void draft;
  return { ok: true };
}

/** GET /api/orders/:id/logs */
export async function fetchOrderLogs(orderId: string): Promise<LogEntry[]> {
  // TODO(api): const res = await fetch(`/api/orders/${orderId}/logs`); return res.json();
  void orderId; // mock returns one canned log set
  return MOCK_LOG_ENTRIES;
}

/** GET /api/settings (spec §5.7) */
export async function fetchDispatchSettings(): Promise<DispatchSettings> {
  // TODO(api): const res = await fetch("/api/settings"); return res.json();
  return MOCK_DISPATCH_SETTINGS;
}

/** PUT /api/settings (spec §5.7) */
export async function saveDispatchSettings(settings: DispatchSettings): Promise<{ ok: true }> {
  // TODO(api): await fetch("/api/settings", { method: "PUT", body: JSON.stringify(settings) });
  void settings;
  return { ok: true };
}

/**
 * POST /api/auth/signin (spec §5.9) — MOCK-ONLY, no real auth/session (§9 Q10).
 * Presentational stub: accepts any non-empty email + password, returns { ok }.
 */
export async function signIn(form: SignInForm): Promise<{ ok: boolean }> {
  // TODO(api): const res = await fetch("/api/auth/signin", { method: "POST", body: JSON.stringify(form) }); return res.json();
  return { ok: Boolean(form.email && form.password) };
}

// ─── Express Hub accessors (moved here from dashboard/page.tsx so ALL mock impls
//     live in one place; the public service layer in src/lib/services.ts wraps them). ──

/** Tab → allowed OrderStatus values (the real API resolves this server-side). */
const TAB_STATUSES: Record<OrderTab, OrderStatus[]> = {
  Packing:       ["To be Packed"],
  "To Assign":   ["Ready"],
  "In Progress": ["Assigned", "Out for Delivery", "Delivery Attempted"],
  Done:          ["Delivered", "RTO", "Pickup Completed"],
  All:           [],
};

/** GET /api/dashboard/metrics */
export async function fetchMetrics(): Promise<DashboardMetrics> {
  // TODO(api): const res = await fetch("/api/dashboard/metrics"); return res.json();
  return MOCK_METRICS;
}

/** GET /api/orders?{OrderFilters as URLSearchParams} */
export async function fetchOrders(f: OrderFilters): Promise<OrdersResponse> {
  // TODO(api): const res = await fetch(`/api/orders?${new URLSearchParams(...)}`); return res.json();
  let rows = [...MOCK_ORDERS];
  if (f.orderId)        rows = rows.filter(o => o.id.toLowerCase().includes(f.orderId.toLowerCase()));
  if (f.address)        rows = rows.filter(o => o.deliveryAddress.toLowerCase().includes(f.address.toLowerCase()));
  if (f.rider)          rows = rows.filter(o => o.rider?.name.toLowerCase().includes(f.rider.toLowerCase()) ?? false);
  if (f.status)         rows = rows.filter(o => o.status === f.status);
  if (f.orderClass)     rows = rows.filter(o => o.dispatchClass === f.orderClass);
  if (f.paymentSearch)  rows = rows.filter(o => o.payment.type.toLowerCase().includes(f.paymentSearch.toLowerCase()) || String(o.payment.amount).includes(f.paymentSearch));
  if (f.timelineStatus) rows = rows.filter(o => o.monitoringStatus === f.timelineStatus);
  if (f.tab !== "All") {
    const allowed = TAB_STATUSES[f.tab];
    rows = rows.filter(o => allowed.includes(o.status));
  }
  const totalCount = rows.length;
  const start = (f.page - 1) * f.pageSize;
  return { orders: rows.slice(start, start + f.pageSize), totalCount, tabCounts: MOCK_TAB_COUNTS };
}

/** GET /api/riders?shiftStatus={tab} (the §5.1 right-panel shift roster). */
export async function fetchShiftRiders(status: RiderShiftTab): Promise<RidersResponse> {
  // TODO(api): const res = await fetch(`/api/riders?shiftStatus=${encodeURIComponent(status)}`); return res.json();
  void status; // mock returns the same shift roster for every tab
  return { riders: MOCK_SHIFT_RIDERS, totalCount: MOCK_SHIFT_RIDERS.length, tabCounts: MOCK_RIDER_COUNTS };
}

/** Online-rider shift counts for the sidebar footer (In Store / Busy / Returning). */
export async function fetchRiderShiftCounts(): Promise<RiderTabCounts> {
  // TODO(api): these ride along with GET /api/riders (response.tabCounts).
  return MOCK_RIDER_COUNTS;
}

/** GET /api/orders/:id — null on unknown id (404 contract). */
export async function fetchOrderById(id: string): Promise<Order | null> {
  // TODO(api): const res = await fetch(`/api/orders/${encodeURIComponent(id)}`); return res.ok ? res.json() : null;
  return MOCK_ORDERS.find((o) => o.id === id) ?? null;
}

/** POST /api/orders/:id/reassign — assign a new rider to an order. */
export async function reassignOrderRider(orderId: string, riderId: string): Promise<{ ok: true }> {
  // TODO(api): await fetch(`/api/orders/${orderId}/reassign`, { method: "POST", body: JSON.stringify({ riderId }) });
  void orderId; void riderId;
  return { ok: true };
}
