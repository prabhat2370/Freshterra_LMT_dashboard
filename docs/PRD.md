# Elixiir LMT — Express Hub Dashboard: Product Requirements

> Sources: PRD 1 (Onboarding/Attendance/Geofence v1.3 · 29 May 2026) and PRD 2 (Promise Engine/Dispatch/Order Tracking v1.0 · 30 May 2026)

---

## 1. System Overview

The **Express Hub Dashboard** is the web application for dispatchers and store managers to manage last-mile delivery operations. It sits on top of two backend systems:

| System | Role |
|--------|------|
| Custom Last-Mile Backend | Operational source of truth — state engine, geofence, auto-assignment, breach monitoring, promise engine, midnight reset, webhooks |
| ERPNext | Permanent record layer — Rider Master, Store Master, Attendance, final order statuses |

Connected external systems:
- **Saaelor** — commerce layer, source of order data, receives ETA push
- **Rider App (mobile)** — rider-facing: onboarding, check-in, delivery execution
- **Webhooks** — fire on every order lifecycle transition for downstream integrations

---

## 2. Personas

| Persona | Access Level | Key Capabilities |
|---------|-------------|-----------------|
| Dispatcher | Standard | View/manage order queue, assign riders, manage returns, view riders |
| Store Manager | Extended | Everything above + Settings screen, Change Home Store for Today |
| HRMS Admin | Back-office | Document verification, rider activation/rejection (separate admin UI) |

---

## 3. Design Tokens

```
Primary:      #1B4332  (dark green)
Primary/5:    #1B4332/5 (light green bg for active states)
Background:   #F8F8F8
Surface:      #FFFFFF
Border:       gray-200
Text primary: gray-900
Text secondary: gray-600
Text muted:   gray-400/500
```

### Status Badge Colors

**Order Lifecycle Status:**
| Status | Background | Text | Border |
|--------|-----------|------|--------|
| To be Packed | amber-100 | amber-700 | amber-200 |
| Ready | green-100 | green-700 | green-200 |
| Assigned | blue-100 | blue-600 | blue-200 |
| Out for Delivery | orange-100 | orange-600 | orange-200 |
| Delivered | green-100 | green-700 | green-200 |
| Delivery Attempted | red-100 | red-600 | red-200 |
| RTO | red-100 | red-600 | red-200 |
| RTO Complete | gray-100 | gray-600 | gray-200 |
| Pickup Completed | blue-100 | blue-600 | blue-200 |

**Delivery Monitoring Status:**
| Status | Badge Color |
|--------|------------|
| On Time | green |
| At Risk | amber/yellow |
| Breach | red |

**Dispatch Class Badge:**
| Class | Badge Color |
|-------|------------|
| Frozen | blue |
| Chilled | cyan |
| Ambient | gray |

---

## 4. Layout

```
┌─────────────────────────────────────────────────────┐
│ HEADER  (logo · store selector · settings · logout) │
├────┬────────────────────────────────────────────────┤
│    │ METRICS BAR (7 KPIs across full width)         │
│ S  ├────────────────────────────────────────────────┤
│ I  │                                │               │
│ D  │  ORDER QUEUE (tabs + table)    │  RIDERS       │
│ E  │                                │  PANEL        │
│ B  │                                │               │
│ A  ├────────────────────────────────┤               │
│ R  │  PAGINATION                    │               │
└────┴────────────────────────────────────────────────┘
```

### Icon Sidebar (56px wide)
- Package icon → Express Hub (orders view) — active = dark green bg
- Users icon → Riders Management page
- Truck icon → (future use)

---

## 5. Screens

---

### 5.1 Express Hub (Main Dashboard) — `/dashboard`

**Already implemented (mock data):** metrics bar, 5-tab order queue, riders panel, auto-assign toggle.

#### 5.1.1 Header
- Logo / brand mark (FT initials in dark green box)
- Title: "Express Hub Dashboard"
- Store location selector (MapPin icon + truncated address + chevron dropdown)
- Settings icon button → `/settings`
- Logout icon button

#### 5.1.2 Metrics Bar (7 tiles, divided, full width)
| Metric | Notes |
|--------|-------|
| Orders Today | Total orders for operating day |
| Completion % | Delivered / Total × 100 |
| Orders at Risk | Count with Delivery Monitoring Status = "At Risk" |
| Breaches | Count with Delivery Monitoring Status = "Breach" |
| Active Riders | Shift Status = Active |
| Idle Riders | Active + Workload = Idle |
| Inactive Riders | Shift Status = Inactive |

#### 5.1.3 Order Queue (left panel, flex-1)

**Tab bar:** Packing · To Assign · In Progress · Done · All (each shows count badge)

**Above table controls:**
- Download icon button (export)
- Auto Assign toggle switch — when OFF, all Pending Auto-Assignment orders move to Pending Manual Assignment

**Column filters (inline input row under headers):**
- Search Order (order ID)
- DD-MM-YYYY (order date)
- Search Delivery Address
- DD-MM-YYYY (SLA/ETA date)
- Search Rider
- Select Status (dropdown)

**Table columns:**
| Column | Details |
|--------|---------|
| Delivery Note | Order ID in primary color, clickable → opens Order Detail Panel |
| Order Time | IST, formatted |
| Delivery Address | Truncated at 40 chars |
| SLA End / ETA | `original_promise_eta` in HH:MM DD/MM/YYYY IST |
| Dispatch Class | Frozen / Chilled / Ambient badge |
| Delivery Monitoring Status | On Time / At Risk / Breach badge |
| Rider | Name + phone (stacked) |
| Status | Lifecycle status badge |

**Pagination:** page number + rows-per-page selector (10 / 25 / 50)

#### 5.1.4 Order Detail Panel (slide-over / right drawer)
Opens when any order row is clicked.

**Contents:**
- Order ID + both status badges (lifecycle + monitoring) side by side
- Customer: name, phone, full delivery address
- Google Maps external link button
- Assigned Rider: name, phone, current status
- Order Items list (name, qty, class)
- Order Value (₹ format)
- Dispatch Class badge
- Action buttons:
  - **Assign / Reassign Rider** → opens Assign Rider modal
  - **Download Invoice**
  - **View Detail Log** → opens Order Logs view for this order
- Event Timeline (ordered newest → oldest):
  - Status label, timestamp, actor (system / dispatcher / rider)

#### 5.1.5 Assign Rider Modal
- Triggered from order row context or Order Detail Panel
- Dropdown: all eligible riders (In Store + Active + Idle), shows name + idle duration
- Confirm / Cancel buttons
- Manual assignment wins over concurrent auto-assignment

#### 5.1.6 Riders Panel (right sidebar, 288px wide)
- Header: "Riders"
- Sub-tabs: **In Store** · **Busy** · **Returning** (each with count)
- Search input (filter by name)
- Rider list rows: avatar initials + name + phone
- Clicking a rider row → opens Rider mini-profile or highlights assignable rider

---

### 5.2 Riders Management — `/riders`

Reached from sidebar Users icon.

#### 5.2.1 KPI Bar (5 tiles)
| Metric |
|--------|
| Total Riders |
| Onboarded |
| Pending Verification |
| Present Today |
| Active (currently on shift) |

#### 5.2.2 Rider List Table
- **Search/filter:** name, phone, warehouse/store, last present date, KYC status, current status
- **Sort:** alphabetical by name (default)
- **Pagination:** 10 per page

**Columns:**
| Column | Details |
|--------|---------|
| Rider ID | RID-XXXXX format |
| Name | Full name |
| Phone | +91 XXXXXXXXXX |
| Home Store | Store name |
| Last Present | Date |
| KYC Status | Pending / Verified / Re-upload Required badge |
| Current Status | Active / Inactive / On Break badge |
| Punch In | Expandable — today's check-in time + method (geofence / QR / dispatcher override / manual) |
| Punch Out | Expandable — today's checkout time or "Active" |
| Actions | View Profile button |

#### 5.2.3 Rider Profile Page — `/riders/[id]`

**Tabs: Overview · Attendance History**

**Overview tab:**
- Rider ID, Rider Since [Month Year]
- Phone (read-only)
- Home Store (read-only — changes require admin)
- Today's Attendance Summary: Check-in time, method, store context, hours worked (excl. breaks)
- Performance KPIs (from dispatch backend): Total Deliveries, Success Rate, On Time / Late / Failed counts
- "Change Home Store for Today" dropdown — disabled if rider has active/in-transit orders; only visible for dispatcher/manager
- Documents: list of 7 documents with current verification status

**Attendance History tab:**
- Date · Check-in Time · Check-out Time · Hours Worked · Breaks · Method · Store · Manual flag
- Paginated, newest first

#### 5.2.4 Manual Attendance Update Modal
Triggered from Rider Profile or rider list row.

**Fields:**
| Field | Rules |
|-------|-------|
| Punch In | Required; time picker |
| Punch Out | Optional; must be > Punch In |
| Reason | Required; free text; max 240 chars |

On submit: record flagged `is_manual_mark = true`, event `ATTENDANCE_MANUAL_UPDATE` logged.

---

### 5.3 Settings — `/settings`

Accessible to Store Manager and Admin only. Dispatcher can view but not edit.

| Setting | Default | Type |
|---------|---------|------|
| Breach Threshold % | 20% | Number input |
| Second Breach Threshold % | 40% | Number input |
| Auto-Assignment Timeout % | 40% | Number input |
| Value-Based OTP | ON | Toggle |
| OTP Order Value Threshold | ₹500 | Number input (shows when OTP ON) |
| Geofence | ON | Toggle |
| Geofence Radius | 500m | Number input (shows when Geofence ON) |
| Ambient Wait Time | — | Duration input (minutes) |
| Chilled Wait Time | — | Duration input (minutes) |
| Frozen Wait Time | — | Duration input (minutes) |
| Auto-Assign | ON | Toggle |

Save button per section or global Save.

---

### 5.4 Order Logs — `/orders/[id]/logs`

Accessible from Order Detail Panel "View Detail Log" link.

- Full event log for one order
- Each row: event name, status badge, timestamp, actor, reason (if failure/delay)
- Filter by event type
- Export button

---

## 6. Order Lifecycle State Machine

### Forward Orders
```
Packing → Ready → Assigned → Picked → Out for Delivery
       → Reached Delivery → Delivery in Progress
       → Delivered (terminal)
       → Delivery Attempted → RTO → RTO Complete (terminal)
```

### Return Orders
```
Ready → Assigned → Out for Pickup → Reached Pickup
     → Picked → Out for Delivery → Delivered (terminal)
     → Pickup Attempted → RTO
```

---

## 7. Delivery Monitoring Status (Parallel Dimension)

Runs independently of lifecycle status, from ETA issuance until terminal status.

| State | Trigger |
|-------|---------|
| On Time | `original_promise_eta` set |
| At Risk | Elapsed time > Breach Threshold % (default 20%) of `original_promise_eta` |
| Breach | Elapsed time > Second Breach Threshold % (default 40%) of `original_promise_eta` |
| Cleared | Order reaches Delivered or RTO Complete |

`original_promise_eta` is **immutable** once set. All breach calculations use it, never `updated_promise_eta`.

---

## 8. Dispatch Class Priority

Most restrictive class governs wait time when multiple classes present in one order.
```
Frozen  >  Chilled  >  Ambient
```

---

## 9. Rider State Model (3 Dimensions)

### Dimension 1: Shift Status
```
Inactive ──check-in──→ Active
Active ──break start──→ Inactive (reason: Break)
Inactive (Break) ──break end inside geofence──→ Active
Inactive (Break) ──timer expiry outside geofence──→ Inactive (Auto-Inactive)
Active ──30 min GPS silence──→ Inactive (Auto-Inactive)
Any ──shift end──→ Inactive (reason: Shift Ended)
```

### Dimension 2: Workload (only when Active)
```
Idle ──order assigned──→ Busy
Busy ──order terminal + In-Store──→ Idle
```

### Dimension 3: Location (only when Active)
```
In-Store ──depart + Busy──→ Ongoing
In-Store ──depart + Idle──→ Flagged
Ongoing ──last order terminal──→ Returning
Returning ──re-enter geofence──→ In-Store
```

### Rider App Label (derived from all 3)
| Combined State | Label |
|----------------|-------|
| Inactive | "Inactive — Mark attendance to start" |
| Inactive (Break) | "On Break — MM:SS" |
| Inactive (Auto-Inactive) | "Inactive — Mark attendance to resume" |
| Inactive (Shift Ended) | "Inactive — Shift Ended" |
| Active · In-Store · Idle | "Active In Store Idle — [Store]" |
| Active · Ongoing | "Active On Delivery — [Store]" |

---

## 10. Auto-Assignment Rules

- Eligible rider = In Store + Active + Idle
- Selection = longest `idle_since` timestamp
- Per-rider write lock = 30 seconds max (prevents concurrent modification)
- Poll interval = every 1 minute when no eligible rider
- Timeout = Auto-Assignment Timeout % of total SLA (default 40%) → moves to Pending Manual Assignment
- Auto-assign toggle OFF → all Pending Auto-Assignment orders → Pending Manual Assignment immediately

---

## 11. Check-In Methods (affects Attendance records)

| Method | `checkin_method` value | Conditions |
|--------|----------------------|------------|
| Geofence (2 consecutive readings) | `geofence` | Primary at GPS-reliable stores |
| QR Scan | `qr` | Co-primary at GPS-unreliable; fallback elsewhere |
| Dispatcher Override | `dispatcher_override_checkin` | Available after 10 min failed polling |
| Manual Update | `manual_update` | Dispatcher-set via Manual Attendance Update modal |

---

## 12. Attendance Record Fields (ERPNext)

| Field | Value |
|-------|-------|
| `status` | Present / Absent |
| `checkin_method` | geofence / qr / dispatcher_override / manual_update |
| `context_store_id` | Store checked in against (not always home store) |
| `checkin_time` | IST, ISO 8601 |
| `checkout_time` | IST, ISO 8601; null if not checked out |
| `hours_worked_excluding_break` | Net minutes (excl. break + inactive time) |
| `break_time` | Total break minutes for shift |
| `inactive_time` | Total auto-inactive minutes |
| `is_manual_mark` | Boolean |
| `reason` | Free text; populated only when `is_manual_mark = true` |

---

## 13. Success Metrics

### PRD 1 Targets
| Goal | Target |
|------|--------|
| Onboarding to first delivery | < 48 hours |
| Dispatcher check-in overrides | < 5% of total check-ins per store per week |
| Auto-inactive events per rider per shift | < 0.5 |
| Capacity table state transitions within 5 sec | ≥ 99% |
| QR check-ins at GPS-reliable stores | < 10% |

### PRD 2 Targets
| Goal | Target |
|------|--------|
| Orders reaching Breach status per day per store | < 5% |
| Forward orders delivered before `original_promise_eta` | ≥ 85% |
| Dispatch-eligible → Assigned (median) | < 3 min |
| Failed delivery rate | < 3% |
| Webhook fired within 5 sec of status transition | ≥ 99.5% |

---

## 14. Out of Scope (Web Dashboard)

- Customer-facing order tracking UI (via webhooks to Saaelor)
- Rider App mobile screens
- Payment collection / COD settlement
- Customer notifications
- Third-party logistics (3PL) integration
- Manual ETA recalculation trigger (recalculation is automatic)
- Document verification (HRMS Admin back-office)
- Email login (phone OTP only for riders)

---

## 15. Page / Route Map

| Route | Screen | Access |
|-------|--------|--------|
| `/dashboard` | Express Hub (order queue + riders panel) | All |
| `/riders` | Riders Management list | All |
| `/riders/[id]` | Rider Profile (overview + attendance history) | All |
| `/orders/[id]/logs` | Order Event Log | All |
| `/settings` | Dashboard Settings | Store Manager + Admin |
| `/login` | Auth — Login | Public |
| `/register` | Auth — Register | Public |
