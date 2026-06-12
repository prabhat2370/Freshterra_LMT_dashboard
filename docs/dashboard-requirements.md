# LMT Web Dashboard — Build Spec (per screen, mapped to files)

> **Source of truth:** Derived from the two Confluence PRDs.
> - **PRD1 — Onboarding, Attendance & Geofence (v1.3):** https://zapgift.atlassian.net/wiki/x/AgBPxg — calls this app the **"Dispatch Interface"**.
> - **PRD2 — Promise, Dispatch & Order Tracking:** https://zapgift.atlassian.net/wiki/x/24Btxg — calls this app the **"Express Hub Dashboard"**.
>
> PRD1 "Dispatch Interface" and PRD2 "Express Hub Dashboard" are the **same web application** — this dashboard. This document is the dashboard-only slice with concrete fields/columns/statuses/validations/CTAs mapped to actual code files, so dashboard work can be built or audited without re-reading ~4000 lines of PRD. When building or reviewing any screen, treat the matching section as the acceptance spec.

## 5 cross-cutting rules (load-bearing, easy to get wrong)
1. **Two independent status badges on every non-terminal order, shown together:** Lifecycle Status AND Delivery Monitoring Status (On Time / At Risk / Breach). Monitoring status is **never dismissable**.
2. **Manual refresh only — NO auto-refresh** (PRD2 everywhere; PRD1 Epic 18 online counter). **Exception:** the PRD1 live Rider Board auto-refreshes every 30s.
3. **No embedded maps** — addresses use an "Open in Maps" external Google Maps link.
4. **Everything store-scoped** to the logged-in user's store.
5. **Role gating:** Dispatcher = can act, but settings/auto-assign read-only; Store Manager = full; Operations/Admin = view-only, NO CTAs. Rejected action → toast "You don't have permission to perform this action." (no redirect).

> ⚠️ **Naming / mapping gotchas:** Rider ID is `R-XXXX` on web (vs `RID-XXXXX` in the rider app). Backend statuses must map to display values: Rider Master `Pending Verification` → column `Pending`; Shift Status → `Active / Inactive / Not Present`; KYC → `Verified / Pending / Rejected` (color-coded green/amber/red). Legacy attendance records show "—" for the 7 newer fields.

---

## Express Hub Dashboard — PRD2 Epic 11
File: [src/app/(dashboard)/dashboard/page.tsx](../src/app/(dashboard)/dashboard/page.tsx)
- **Metrics bar = 7 cards:** Orders Today, Completion % `(Delivered+RTO Complete)/Orders Today`, Orders at Risk, Breaches, Active Riders, Idle Riders, Inactive Riders.
- **5-tab order queue:** Packing | To Assign (Ready + Pending Manual Assignment) | In Progress (Assigned…RTO) | Done (Delivered + RTO Complete) | All. Sort oldest-first; "Load more" 20/page; total count per tab.
- **Order card:** Order ID, "Return" badge, Customer Name (trunc 24), Lifecycle badge, Monitoring badge, Dispatch Class badge (Frozen=blue/Chilled=teal/Ambient=grey, forward only), ETA `HH:MM DD/MM/YYYY IST`, Assigned Rider (`R-XXXX`/"—"), Order Value `₹X,XXX`. Packing tab adds Address (trunc 40) + Time in Packing; To Assign adds Time Waiting + Dispatch Wait countdown / "Eligible".
- **Riders section (read-only) 3 sub-tabs:** In Store (Active+In-Store) | Busy (Active+Ongoing) | Returning (Active+Returning). Card: name, `R-XXXX`, current order if Busy, `idle_since` if In Store.
- **Auto-assign toggle** (header): Store Manager/Admin only, Dispatcher disabled with tooltip. Confirm dialogs ON/OFF. OFF immediately moves queued auto orders → Pending Manual Assignment.
- Empty/error copy specified per area ("No orders yet today.", "Unable to load orders / metrics / rider data" + Retry).

## Riders Management — PRD1 Epic 18
File: [src/app/(dashboard)/riders/riders-client.tsx](../src/app/(dashboard)/riders/riders-client.tsx)
- **KPI bar = 5 cards:** Total Riders, Onboarded (=Active), Pending (=Pending Verification), Present Today, Active. Plus Total Online Riders (In-Store | En Route).
- **Table columns:** Rider Name, Phone `+91-XXXXXXXXXX`, Warehouse, Last Present On `DD/MM/YYYY HH:MM`, Overall KYC Status (Verified/Pending/Rejected), Current Status (Active/Inactive/Not Present). Expanded view adds Punch In / Punch Out `HH:MM AM/PM`.
- **6 combinable filters** (AND logic): Name (text), Phone (text), Warehouse (dropdown), Last Present (date), KYC (dropdown), Current Status (dropdown). 10/page, alpha-sorted. Row click → Rider Profile.

## Rider Profile — PRD1 Epic 19
Files: [src/app/(dashboard)/riders/[id]/page.tsx](../src/app/(dashboard)/riders/[id]/page.tsx), [src/app/(dashboard)/riders/[id]/port-view.tsx](../src/app/(dashboard)/riders/[id]/port-view.tsx)
- ALL identity/financial fields **READ-ONLY** (HRMS Admin edits in ERPNext).
- Header: avatar, name, status badge, `R-XXXX`, rating (placeholder until dispatch delivers it).
- Performance KPIs: Total Deliveries, Today's, Success Rate, Last-30-Days (Total / On Time / Late / Failed).
- Profile fields: Name, Vehicle Type, PAN, Account Holder, Phone, Vehicle Reg, Aadhaar, Account No, Home Store, Vehicle Brand, DL, IFSC + **Generate OTP** (bank verification → log `BANK_VERIFICATION_OTP_GENERATED`).
- **Today's Attendance** block (Check-in/out, Hours `XhYm`, Status; "—" when empty) + **Mark Attendance** CTA.
- **Change Home Store for Today** dropdown (active stores, current excluded) — DISABLED with tooltip "Cannot change store while rider has active orders." if any order in Assigned / Picked / Out for Delivery / Reached Delivery / Delivery in Progress / Delivery Attempted.
- **Attendance history sub-tab:** Date `DD MMM, HH:MM`, Check-in, Check-out, Hours Worked (excl break), Break Time, Inactive Time, Manual Mark (Yes/No), Reason. 10/page, newest-first, date-range filter. Legacy records → "—".

## Manual Attendance Update — PRD1 Epic 20
File: [src/app/(dashboard)/riders/update-attendance-drawer.tsx](../src/app/(dashboard)/riders/update-attendance-drawer.tsx)
- Fields: Rider (read-only auto-filled), **Punch In** (required, IST datetime), Punch Out (optional, must be after Punch In), **Reason** (required, max 240, live counter `X/240`).
- Inline errors: "Please enter a punch-in time." / "Check-out time must be after check-in time." / "Please enter a reason for the manual update."
- On submit: sets `is_manual_mark=true`, `checkin_method=manual_update`, stores reason; overwrites existing record; logs `ATTENDANCE_MANUAL_UPDATE`. Success toast "Attendance updated successfully." + refresh Today's Attendance.

## Assign Rider Modal — PRD2 Epic 5
File: [src/app/(dashboard)/riders/reassign-rider-drawer.tsx](../src/app/(dashboard)/riders/reassign-rider-drawer.tsx)
- Title "Assign Rider". Order field read-only pre-filled. Rider dropdown = **ELIGIBLE ONLY** (Active + In-Store + Idle), shown `[Name] — Idle [X min]`, sorted longest-idle-first. Empty → "No eligible riders available."
- Assign enabled only when rider selected; manual assign **WINS over** concurrent auto-assign; 30s write lock; rider → Busy. Reassign reverts previous rider → Idle.
- Toasts: "Order assigned/reassigned to [Name] successfully." + error variants.

## Order Detail Panel — PRD2 Epic 12
Files: [src/app/(dashboard)/orders/[id]/page.tsx](../src/app/(dashboard)/orders/[id]/page.tsx), [src/app/(dashboard)/orders/[id]/order-actions.tsx](../src/app/(dashboard)/orders/[id]/order-actions.tsx)
- Slide-in right; shows **BOTH** status badges distinctly. Fields: Order ID, type + Return badge, lifecycle badge, monitoring badge, value, dispatch class (forward), customer name, phone `+91 XXXXX XXXXX`, address + Open in Maps, items (name+qty), assigned rider, `original_promise_eta`, `updated_promise_eta` (only if recalculated, else "—"), **Return OTP** (6-digit, ONLY when forward order in RTO), **Order Timeline** (timestamp + status).
- **CTAs gated by lifecycle:** Ready/Pending → Assign Order; Assigned → Reassign Rider; in-transit → Download Invoice + Detail Log; Delivery in Progress (OTP req, ≥3 fails) → **Bypass OTP**; Delivery Attempted → **Override to RTO**; RTO → Return OTP shown. Confirm dialogs with exact copy for Override to RTO + Bypass OTP. Ops/Admin: no CTAs.

## Order Logs — PRD2 Epic 12
File: [src/app/(dashboard)/orders/[id]/logs/page.tsx](../src/app/(dashboard)/orders/[id]/logs/page.tsx)
- Columns: Timestamp `HH:MM DD/MM/YYYY IST`, Event (badge + label), Reason (only for Failed/Delayed, else "—"). **NO pagination** — all events one page.

## Dispatch Settings — PRD2 Epic 13
Files: [src/app/(dashboard)/settings/page.tsx](../src/app/(dashboard)/settings/page.tsx), [src/app/(dashboard)/settings/settings-view.tsx](../src/app/(dashboard)/settings/settings-view.tsx)
- Fields (default, validation): Breach Threshold % (20; 1–99; < 2nd), Second Breach Threshold % (40; 1–99; > breach), Auto-Assign Timeout % (40; 1–99), Value Based OTP toggle (ON), OTP Value Threshold (₹500; required when ON; hidden when OFF), Geofence toggle (ON), Geofence Radius (500m; required when ON; hidden when OFF), Ambient/Chilled/Frozen Wait Time (min, ≥0).
- Save: enabled only when ≥1 change; **HIDDEN for Dispatcher** (read-only). Unsaved-changes dialog "Discard changes?" on navigate-away. Inline validation messages per field; "Second Breach must be greater than Breach" keeps Save disabled.

## Auth / Sign-in
File: [src/app/signin/signin-view.tsx](../src/app/signin/signin-view.tsx)
- Session expired → full-screen redirect to login, unsaved changes discarded: "Your session has expired. Please log in again."

## Sidebar
File: [src/components/dashboard/shell/AppSidebar.tsx](../src/components/dashboard/shell/AppSidebar.tsx) — nav items: Dashboard, Orders, Riders, Settings.

---

## State machines
Model in [src/types/dashboard.ts](../src/types/dashboard.ts).
- **Forward order:** Packing → Ready → Assigned → Picked → Out for Delivery → Reached Delivery → Delivery in Progress/Attempted → Delivered/RTO → RTO Complete. Terminal: Delivered, RTO Complete.
- **Return order:** Ready → Assigned → Out for Pickup → Reached Pickup → Picked/Pickup Attempted → Out for Delivery → Delivered. RTO from Pickup Attempted needs **NO AWB/OTP**.
- **Monitoring:** On Time → At Risk (>breach%) → Breach (>2nd breach%). 2 consecutive breaches escalate to Store Manager. Stops at terminal.
- **Rider:** Shift Status (Active/Inactive), Location (In-Store/Ongoing/Returning/Flagged), Workload (Idle/Busy). Auto-assign eligible = Active + In-Store + Idle, pick longest `idle_since`.
- **Coverage Gap:** orders outside geofence (toggle ON) → no ETA; appear in order list but NOT the Packing tab.

## Dispatch classes
Frozen / Chilled / Ambient; most restrictive governs (Frozen > Chilled > Ambient); forward orders only.

## Audit-log actions the dashboard triggers
`CHECKIN_DISPATCHER_OVERRIDE`, `SHIFT_ENDED_DISPATCHER`, `CROSS_STORE_DAY_ASSIGNMENT`, `CROSS_STORE_MANUAL_REVERSAL`, `CROSS_STORE_AUTO_REVERSAL`, `QR_TOKEN_ROTATED`, `FRAUD_FLAG_CLEARED`, `ATTENDANCE_MANUAL_UPDATE`, `BANK_VERIFICATION_OTP_GENERATED`, `ORDER_STATUS_CHANGED` (reason mandatory ≤500 chars), `RIDER_ASSIGNED_MANUAL`, `OTP_BYPASSED`, `SETTINGS_UPDATED`, `AUTO_ASSIGN_TOGGLED`.
