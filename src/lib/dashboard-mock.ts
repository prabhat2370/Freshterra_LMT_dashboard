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
 */

import type {
  DashboardMetrics,
  TabCounts,
  RiderTabCounts,
  Order,
  ShiftRider,
  EligibleRider,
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

export const MOCK_ORDERS: Order[] = [
  {
    id: "#12456", customerName: "Amit Sharma",
    orderTime: "16 Jul, 09:03 PM",
    deliveryAddress: "Asok Vihar, Nirman Bha...122001",
    fullAddress: "B-204, Asok Vihar Phase II, Nirman Bhawan, New Delhi 122001",
    eta: "16 Jul, 09:45 PM", orderValue: 840,
    dispatchClass: "Frozen", monitoringStatus: "Breach",
    rider: { id: "R01", name: "Rajesh Kumar", phone: "+91 9034565762" },
    status: "To be Packed",
    items: [{ name: "Frozen Peas 500g", qty: 2 }, { name: "Ice Cream 1L", qty: 1 }],
    timeline: [
      { event: "Order Placed", time: "09:03 PM", actor: "system" },
      { event: "To be Packed", time: "09:03 PM", actor: "system" },
    ],
  },
  {
    id: "#12389", customerName: "Priya Singh",
    orderTime: "16 Jul, 09:10 PM",
    deliveryAddress: "DLF Phase 3, Gurugram...122001",
    fullAddress: "Tower A, DLF Phase 3, Sector 24, Gurugram, Haryana 122001",
    eta: "16 Jul, 09:55 PM", orderValue: 1250,
    dispatchClass: "Chilled", monitoringStatus: "At Risk",
    rider: { id: "R02", name: "Suresh Yadav", phone: "+91 9876543210" },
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
    id: "#12490", customerName: "Rahul Verma",
    orderTime: "16 Jul, 08:50 PM",
    deliveryAddress: "Sector 18, Noida...201301",
    fullAddress: "C-12, Sector 18, Atta Market, Noida, UP 201301",
    eta: "16 Jul, 09:35 PM", orderValue: 320,
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R03", name: "Vikram Das", phone: "+91 9123456780" },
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
    id: "#12491", customerName: "Neha Gupta",
    orderTime: "16 Jul, 07:30 PM",
    deliveryAddress: "Vasant Kunj, New Delhi...110070",
    fullAddress: "H-5/28, Vasant Kunj Sector C, New Delhi 110070",
    eta: "16 Jul, 08:15 PM", orderValue: 2100,
    dispatchClass: "Frozen", monitoringStatus: "Breach",
    rider: { id: "R04", name: "Arun Mishra", phone: "+91 9988776655" },
    status: "RTO",
    items: [{ name: "Frozen Fish 1kg", qty: 1 }, { name: "Frozen Chicken 500g", qty: 2 }],
    timeline: [
      { event: "Order Placed",       time: "07:30 PM", actor: "system"     },
      { event: "Delivery Attempted", time: "08:22 PM", actor: "rider"      },
      { event: "RTO",                time: "08:35 PM", actor: "dispatcher" },
    ],
  },
  {
    id: "#12492", customerName: "Kavita Reddy",
    orderTime: "16 Jul, 08:00 PM",
    deliveryAddress: "Koramangala 5th Block...560095",
    fullAddress: "Flat 302, Sri Datta Apartments, 5th Block, Koramangala, Bengaluru 560095",
    eta: "16 Jul, 08:45 PM", orderValue: 680,
    dispatchClass: "Chilled", monitoringStatus: "At Risk",
    rider: { id: "R05", name: "Ravi Teja", phone: "+91 9012345678" },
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
    id: "#12493", customerName: "Ankit Joshi",
    orderTime: "16 Jul, 06:30 PM",
    deliveryAddress: "Powai, Mumbai...400076",
    fullAddress: "B-103, Hiranandani Gardens, Powai, Mumbai 400076",
    eta: "16 Jul, 07:15 PM", orderValue: 450,
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R06", name: "Santosh Kumar", phone: "+91 9876012345" },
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
    id: "#12494", customerName: "Divya Nair",
    orderTime: "16 Jul, 09:00 PM",
    deliveryAddress: "Indiranagar, Bengaluru...560038",
    fullAddress: "12th Cross, Indiranagar Stage 2, Bengaluru 560038",
    eta: "16 Jul, 09:50 PM", orderValue: 930,
    dispatchClass: "Chilled", monitoringStatus: "On Time",
    rider: null,
    status: "Ready",
    items: [{ name: "Cheese Slices 200g", qty: 1 }, { name: "Butter 100g", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "09:00 PM", actor: "system" },
      { event: "Ready",        time: "09:08 PM", actor: "system" },
    ],
  },
  {
    id: "#12495", customerName: "Mohan Pillai",
    orderTime: "16 Jul, 08:45 PM",
    deliveryAddress: "Madhapur, Hyderabad...500081",
    fullAddress: "Plot 22, Kavuri Hills, Madhapur, Hyderabad 500081",
    eta: "16 Jul, 09:30 PM", orderValue: 760,
    dispatchClass: "Ambient", monitoringStatus: "On Time",
    rider: { id: "R07", name: "Ganesh Rao", phone: "+91 9812345670" },
    status: "Assigned",
    items: [{ name: "Rice 5kg", qty: 1 }, { name: "Dal 1kg", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "08:45 PM", actor: "system" },
      { event: "Ready",        time: "08:53 PM", actor: "system" },
      { event: "Assigned",     time: "08:55 PM", actor: "system" },
    ],
  },
  {
    id: "#12496", customerName: "Sunita Mehta",
    orderTime: "16 Jul, 07:00 PM",
    deliveryAddress: "Bandra West, Mumbai...400050",
    fullAddress: "8th Road, Khar West, Mumbai 400052",
    eta: "16 Jul, 07:45 PM", orderValue: 1480,
    dispatchClass: "Frozen", monitoringStatus: "On Time",
    rider: { id: "R08", name: "Deepak Singh", phone: "+91 9034567891" },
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
    id: "#12497", customerName: "Kiran Rao",
    orderTime: "16 Jul, 09:15 PM",
    deliveryAddress: "HSR Layout, Bengaluru...560102",
    fullAddress: "Sector 3, HSR Layout, Bengaluru 560102",
    eta: "16 Jul, 10:00 PM", orderValue: 580,
    dispatchClass: "Chilled", monitoringStatus: "On Time",
    rider: null,
    status: "To be Packed",
    items: [{ name: "Greek Yogurt 200g", qty: 4 }, { name: "Smoothie 330ml", qty: 2 }],
    timeline: [
      { event: "Order Placed", time: "09:15 PM", actor: "system" },
      { event: "To be Packed", time: "09:15 PM", actor: "system" },
    ],
  },
];

// ─── Riders on Shift ──────────────────────────────────────────────────────────

export const MOCK_SHIFT_RIDERS: ShiftRider[] = [
  { id: "R01", name: "Rajesh Kumar",  phone: "+91 9034565762", initials: "RK" },
  { id: "R02", name: "Suresh Yadav",  phone: "+91 9876543210", initials: "SY" },
  { id: "R03", name: "Vikram Das",    phone: "+91 9123456780", initials: "VD" },
  { id: "R04", name: "Arun Mishra",   phone: "+91 9988776655", initials: "AM" },
  { id: "R05", name: "Ravi Teja",     phone: "+91 9012345678", initials: "RT" },
  { id: "R06", name: "Santosh Kumar", phone: "+91 9876012345", initials: "SK" },
  { id: "R07", name: "Ganesh Rao",    phone: "+91 9812345670", initials: "GR" },
  { id: "R08", name: "Deepak Singh",  phone: "+91 9034567891", initials: "DS" },
  { id: "R09", name: "Ramesh Patil",  phone: "+91 9765432100", initials: "RP" },
  { id: "R10", name: "Sanjay Gupta",  phone: "+91 9654321090", initials: "SG" },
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
