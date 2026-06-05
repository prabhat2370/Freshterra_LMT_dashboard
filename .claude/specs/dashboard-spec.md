# FreshTerra LMT — Admin/Dispatcher Dashboard Spec

> ARCHITECT spec. Devs build ONLY from this document, never from Figma.
> Source: Figma file `z1oubFFAK7hMfwSe5KFKuw`, focal node `139:54664`.
> Target repo: `Freshterra_LMT_dashboard`, branch `feature/admin-dashboard` (desktop web, Next.js App Router + Tailwind v4 + shadcn).
> Date: 2026-06-04.

---

## 1. SCOPE VERDICT

**What `139:54664` is.** It is a Figma **section named `Final Design ✅`** — a 19956×13224 canvas region containing the *finalized* desktop screens for the admin/dispatcher dashboard. This is **NOT** the same node as the V2 set (`590:8340` on the "dump 🗑️" page) flagged by prior recon. `139:54664` is its own polished delivery, organized into named sub-sections:

| Sub-section | node-id | Contents |
|---|---|---|
| `Dashboard` | `131:37048` | Express Hub screens (`577:35780`, `1027:24992`, `767:24223`, `767:25045`, `692:34551`, `577:36390`), **Sign in** (`1027:24239`), a standalone expanded-table artboard (`682:24727`) |
| `Riders Compressed- without Hover navbar` | `133:47174` | Rider management (`180:12279`, `577:37016`), User/Rider details (`190:1677`), Port View rider-detail + reassign/attendance drawers (`562:28221`, `585:33762`, `585:34291`, `585:34820`, `585:35349`, `589:41954`), Scrolled states (`190:2572`, `562:28798`) |
| `Riders expanded- Hover navbar` | `577:37727` | Same rider screens but with the **expanded** (labelled) sidebar variant (`577:39215`, `577:39543`, `577:39892`, `585:30181`, `585:30881`, `585:31494`, `589:44434/45760/47269`) |
| `settings` | `420:25329` + `577:47560` | Settings screen (mislabelled frame name "Order details" `469:9645` / `577:47561`) |
| `Orders Detail - Hover navbar` | `188:3494` | Order details (`188:4078`, `188:4342`, `566:32950`, `577:27889`, `566:33575`), Logs (`577:27437`), reassign drawer states |
| `Orders Detail- without Hover navbar` | `577:45844` | Same order-details screens with collapsed icon-only sidebar variant |

**Relationship to the V2 set.** Both cover the same product surface (Express Hub, Orders, Rider management, Order details, Settings, Logs, reassign-rider, attendance). The screen names match the V2 inventory. `Final Design ✅` is the **explicitly-finalized iteration** the user pointed at; the `✅` label and the "Hover navbar / without Hover navbar" split (a real interaction decision, not exploration) indicate this is downstream of V2.

**Verdict: this spec covers `139:54664` (`Final Design ✅`).** That is what the user pointed at and what its name asserts. The V2 set is inventoried by name only (see Open Questions Q1) — we do **not** silently substitute it. If any V2 frame later proves newer than a `Final Design ✅` counterpart, that is a human decision (Q1).

**Built dashboard already matches this section.** The repo's `(dashboard)/dashboard/page.tsx` is a near-pixel build of Express Hub `577:35780` (verified against screenshot). See §6.

---

## 2. SCREEN INVENTORY (desktop, 1440px)

Canonical frame per screen; sidebar-collapsed vs sidebar-expanded are **one screen, a `sidebar` state prop** — NOT separate screens. Complexity S/M/L.

| # | Screen | Canonical node | Purpose | Cplx | Variants → canonical + state props |
|---|---|---|---|---|---|
| 1 | **Express Hub** (Deliveries) | `577:35780` | Dispatcher home: orders table + rider panel + KPI strips | **L** | Sidebar always collapsed (73px) here. State: `orderTab` (Packing/To Assign/In Progress/Done/All), `riderTab` (In Store/Busy/Returning), `autoAssign` on/off, table loading/empty, pagination |
| 2 | **Order details** | `188:4078` | Single delivery deep view: customer, assigned rider, items, timeline, delay banner, actions | **M** | `sidebar` = collapsed (`577:45853`) \| expanded (`188:4078`). State: monitoring badge (On Time/At Risk/Breach), status badge, delay banner shown/hidden, with/without reassign drawer (`566:32950` overlay) |
| 3 | **Reassign-rider drawer** | `566:32950` (`Frame 1984079559/60`) | Right-side overlay over Order details to pick a new rider | **M** | Overlay on Order details. State: list of eligible riders, selected, confirm |
| 4 | **Logs** | `577:27437` | Vertical timeline of order/rider events with status badges + reasons | **M** | `sidebar` collapsed/expanded. State: event status badge variants |
| 5 | **Rider management** | `180:12279` | Riders roster table: KYC + presence + activity status, filters, export | **L** | `sidebar` collapsed/expanded. State: filters (rider/phone/warehouse/date/KYC/status), status badge (Active/Inactive/Not Present), KYC badge, pagination |
| 6 | **Rider detail (Port View)** | `585:33762` | Single rider profile: stats, profile fields, performance, current orders table | **L** | `sidebar` collapsed/expanded; `scrolled` state (`190:2572`). With/without **Update Attendance** or **reassign** drawer overlay |
| 7 | **Update Attendance drawer** | (overlay in `585:33762`) | Right-side overlay: punch in/out time + reason | **S** | Overlay. State: form empty/filled, char counter 0/240 |
| 8 | **Settings** | `469:9645` | Dispatch thresholds, OTP, geofence config with toggles | **S** | Frame mislabelled "Order details". State: section toggles on/off, save |
| 9 | **Sign in** | `1027:24239` | Split-screen login: hero image + email/password form | **S** | State: empty/error/loading (not designed → Q5) |

**9 screens** (7 full pages + 2 drawer overlays). The standalone "expanded table" artboard (`682:24727`) and floating `Frame 1984080xxx` strips are annotation/spec helpers, not screens.

---

## 3. COMPONENT INVENTORY

Legend: **REUSE** stock shadcn as-is · **EXTEND** wrap/restyle existing primitive · **BUILD** new component. ⚑ = shared by 2+ screens.

| Component | Verdict | Used by | Notes |
|---|---|---|---|
| ⚑ **AppSidebar** (icon rail + expanded variant) | **BUILD** | All pages (1,2,4,5,6,8) | 73px collapsed icon rail OR ~258px expanded with labels (Deliveries/Riders/Settings). The "Hover navbar" variant = expanded on hover. Bottom slot shows "Total Online Riders / In-Store / En Route" on expanded form. Active item = forest-green fill. No shadcn `sidebar` installed — build on `Button` + lucide icons. |
| ⚑ **TopBar / PageHeader** | **BUILD** | All pages | h≈93px (express hub) / smaller on detail pages. Left: title (or back-arrow + title + status badges). Right: location selector chip + Settings icon + Logout (Arrow Exit) icon. |
| ⚑ **LocationSelector** chip | **BUILD** | TopBar | Pin icon + truncated address + chevron. Pure display in design (no dropdown shown → Q4). |
| ⚑ **KpiStatCard** | **BUILD** | 1, 5, 6 | Label (12px) over value (20px semibold). Optional value color (amber/red on Express Hub "at risk"/"breach"). Used in strips of 3–5. EXTEND `Card` or build flat bordered div. |
| ⚑ **DataTable** (header + filter row + sortable cols + sticky header + custom scrollbar) | **BUILD** | 1, 5, 6 | Column header row (14px bold) + inline filter row (text input w/ search icon, date `DD-MM-YYYY` w/ calendar icon, or select w/ chevron). Horizontal scroll with a thick forest-green scrollbar thumb. No shadcn `table` installed. |
| ⚑ **StatusBadge** | **EXTEND** `badge.tsx` | 1, 2, 4, 5, 6 | Multiple color families — see Token Map. Order statuses (amber/orange/red/green/blue), monitoring (On Time/At Risk/Breach), rider presence (Active/Inactive/Not Present), KYC (Verified). Map status→variant centrally. |
| ⚑ **Pagination** (Page · ◄ · [n] · ► · pageSize select) | **BUILD** | 1, 5, 6 | Forest-green circular current-page chip + page-size select with green underline. |
| ⚑ **SearchInput** (underlined, icon-suffixed) | **EXTEND** `input.tsx` | 1, 5, 6 | Bottom-border-only style, grey placeholder `#9ea2ae`, trailing search icon. Differs from stock shadcn boxed input. |
| ⚑ **Drawer / SidePanel** (right overlay, sticky footer actions) | **BUILD** | 2, 3, 6, 7 | Right-anchored ~700px panel, dimmed scrim over page, title + close X, sticky footer (Cancel / primary action). shadcn `dialog`/`sheet` NOT installed → build. |
| **TabSegment** (pill segmented control) | **EXTEND** `tabs.tsx` or BUILD | 1 | Full-width segmented pills; active = forest-green fill, label includes count `Packing (50)`. Stock `tabs.tsx` is underline-style → restyle or build. |
| **Toggle / Switch** | **BUILD** | 8 | Green pill switch. shadcn `switch` NOT installed. |
| **InfoFieldGrid** (Label / value pairs) | **BUILD** | 2, 6 | 2–3 col grid of small grey label + bold value (Customer/Rider details, Rider profile). |
| **OrderTimeline** (vertical dot connector) | **BUILD** | 2 | Filled green dots + connector line; last step = hollow dot (future). Event name + time. |
| **EventLogRow** (timeline list item) | **BUILD** | 4 | Grey card row: order #, actor, rider, optional reason, timestamp, right-aligned status badge. Left rail = green dot + connector. |
| **OrderItemRow** (thumbnail + name + qty + price) | **BUILD** | 2 | Product image, name, qty, ₹ price; totals footer (weight/qty/amount). |
| **DelayBanner / AlertCard** | **BUILD** | 2 | Amber-bordered card: warning icon + "Order is +18 min behind schedule" + sub line. |
| **ActionCard** (stacked primary/secondary buttons) | **EXTEND** `button.tsx` | 2 | Assign Order (filled green) + Download Invoice (outline green). |
| **Avatar w/ status badge** | **EXTEND** `avatar.tsx` | 6 | Circular initials avatar (RK) + name + status badge + ID + rating. |
| **TimePicker** (clock-icon input) | **BUILD** | 7 | "Select Punch In/Out Time" with trailing clock icon. shadcn has none. |
| **Textarea w/ counter** | **BUILD** | 7 | Reason field, `0/240`. shadcn `textarea` NOT installed. |
| **Toast** (confirmation) | **BUILD** | rider/order drawers | `confirmation toast` frames (`589:42294`, `589:47628`) 325×72. shadcn `toast`/`sonner` NOT installed. |
| **Buttons** (filled/outline/icon) | **REUSE/EXTEND** `button.tsx` | all | Recolor to forest-green tokens. |
| **AuthForm** (split hero login) | **BUILD** | 9 | Left hero image, right email/password + Sign in. One-off. |

**Counts: REUSE ~1, EXTEND ~6, BUILD ~16.** The BUILD weight is concentrated in DataTable, Drawer, AppSidebar — the three highest-leverage shared primitives.

---

## 4. TOKEN MAP

Design uses **Manrope** (already wired in repo `layout.tsx` via `next/font/google` as `--font-manrope`). Repo's `globals.css` is **stock neutral shadcn** (`--primary: 240 5.9% 10%` ≈ near-black). **Every brand color below is currently a hardcoded hex in `page.tsx` and must become a token.**

### Colors (from `get_variable_defs`)

| Figma variable | Hex | Proposed repo token | Gap? |
|---|---|---|---|
| Foundation/Forest green-500 · Text-brand 1 · Icon-accent | `#18532F` | `--primary` (brand) | ⚑ GAP — repo `--primary` is neutral black; hardcoded `#18532F` in page.tsx ×8 |
| Color/Brand/Brand-400 | `#467559` | `--primary-hover` / brand-400 | GAP (hardcoded `#467559` download btn) |
| Color/Brand/Brand-800 | `#0d2e1a` | brand-800 | GAP |
| Color/Brand/Brand-50 | `#e8eeea` | brand-50 (subtle bg) | GAP |
| Color/Grey/Grey-50 | `#f9fafb` | grey-50 | GAP |
| Color/Grey/Grey-100 | `#f3f4f6` | grey-100 (page bg — hardcoded `#F3F4F6`) | GAP |
| Color/Grey/Grey-200 | `#e5e7ea` | `--border` / grey-200 (hardcoded `#E5E7EA`) | GAP |
| Icon/Text-grey | `#9ea2ae` | `--muted-foreground` / text-grey (hardcoded `#9EA2AE` ×6) | GAP |
| Text-secondary-dark-grey | `#6d717f` | text-secondary | GAP |
| Black-100% | `#000000` | foreground | OK-ish (repo uses near-black) |
| White-100% / icon-white | `#fefefe`/`#ffffff` | background | OK |
| Amber-500 / Amber-200 / Amber-50 | `#e7a031` / `#f4d3a0` / `#fdf6ea` | status-warn family | GAP (page.tsx uses Tailwind `amber-500`) |
| honey | `#E39B08` | warn-strong | GAP |
| surface - sea | `#e8f3f9` | info-surface | GAP |
| **Status badge colors** (from screenshots, not all tokenized) | blue `#2f6fed`-ish, orange, red, green | status badge variants | GAP — page.tsx hardcodes Tailwind `bg-amber-500/bg-orange-500/bg-red-600/bg-green-600/bg-blue-500` |

### Typography (Manrope; from variable defs)

| Figma style | Spec | Tailwind mapping |
|---|---|---|
| Caption | 400 / 12px / lh 1.4 | text-xs |
| caption bold | 700 / 12px / lh 16 | text-xs font-bold |
| Body 3 mid | 500 / 14px / lh 16 | text-sm font-medium |
| Body 3 bold | 700 / 14px / lh 16 | text-sm font-bold |
| label 2 bold | 700 / 14px / lh 1.5 | text-sm font-bold |
| body 2 bold | 700 / 16px / lh 20 | text-base font-bold |
| Page title (Deliveries / Riders management) | ~600 / 24px | text-2xl font-semibold |
| KPI value | 600 / 20px / lh 32 | text-xl font-semibold |

**Font verdict: NO GAP** — Manrope is correctly configured. Repo `globals.css` still references `--font-geist-sans` in `@theme` but body uses Manrope; reconcile (set `--font-sans: var(--font-manrope)`).

### Spacing / radii
- Spacing tokens present: 0/2/4 (XXS/XS). Design otherwise uses 8/12/16/24 grid (matches Tailwind 2/3/4/6).
- Radii observed: 4px (badges/tabs), 6px (cards/buttons), 8px (chips), 12px (panels). Repo `--radius: 0.5rem` (8px) → add explicit `--radius-sm:4 / md:6 / lg:12`.
- **Discipline note:** page.tsx uses arbitrary `[NNpx]` everywhere. New work should use tokens/Tailwind scale, not arbitrary px.

---

## 5. PER-SCREEN SPECS

### 5.1 Express Hub (`577:35780`) — PILOT, L

Layout: 73px icon sidebar | main column (TopBar h93 + body). Body = two cards side by side, page bg `#f3f4f6`.

**TopBar:** title "Deliveries" (24px). Right: LocationSelector "5th Block, Koramangala, near Jyoti Niva...122002" + chevron, then Logout (Arrow Exit) icon. (Built page also has a Settings icon — design TopBar here shows location + exit; reconcile in Q4.)

**Left card (orders):**
- KPI strip (4): Orders Today `136` (black), Completion `94.8%` (black), Orders at Risk `2` (amber `#e7a031`), Breaches `5` (red).
- Section header "Deliveries" (16px bold) + Download icon btn (brand-400 `#467559`) + "Auto assigning orders" outline toggle btn (forest-green border/text, pause/play icon).
- TabSegment full-width: `Packing (50) · To Assign (250) · In Progress (250) · Done (734) · All (1234)`. Active = forest-green fill.
- DataTable cols: **Delivery Note** (order id, blue link) · **Order Time** · **Delivery Address** (truncated) · **SLA End** · **Rider** (name + phone, or Unassigned) · **Status** (StatusBadge). Filter row: Search Order, DD-MM-YYYY, Search Delivery Address, DD-MM-YYYY, Search Rider, Select Status. Thick green horizontal scrollbar.
- Pagination footer: Page ◄ [1] ► 10▾.

**Right card (riders, w≈358px):**
- KPI strip (3): Active Riders `100`, Idle Riders `4`, Inactive Riders `5`.
- "Riders" heading. RiderTab segment: `In Store (32) · Busy (28) · Returning (40)`.
- Inner card: "Rider" heading, Search Rider underline input, list of rider rows (name + phone), pagination Page ◄ [1] ► 10▾.

Status badge copy seen: To be Packed, Out for Delivery, RTO, Delivery attempted, Delivered, Ready, Pickup Completed, Assigned.

### 5.2 Order details (`188:4078`) — PILOT, M

Sidebar **expanded** here (Deliveries/Riders/Settings labels; bottom: "Total Online Riders 14 · In-Store: 7 · En Route: 3").
TopBar: back-arrow + "DN #12456" + **At Risk** badge (amber) + **Out for Delivery** badge (blue) + "Fresh Mart · Slot: 2:30-3:30 PM" + Logout icon.

Two-column body:
- **Left col:** Customer Details card (Name/Number/Location grid). Assigned Rider card (Name/Number). Order Items (N) card: rows w/ thumbnail + name + Qty + ₹price; footer Total Weight / Total Qty / Total Amount.
- **Right col:** DelayBanner (amber) "Order is +18 min behind schedule / Expected delivery 3:03 PM · Current delay +18 min". Actions card: **Assign Order** (filled green) + **Download Invoice** (outline green). Order Timeline card: vertical dots (Order Placed → Packing Started → Assigned to Rider → Out for Delivery → Expected Delivery[hollow]) + "Detail Log →" link → navigates to Logs.

### 5.3 Reassign-rider drawer (`566:32950` overlay) — PILOT, M
Right SidePanel over Order details. Picks an eligible rider (idle-since shown per `EligibleRider` type in repo). Confirm → confirmation toast (`589:47628`). Exact internal copy/list not fully captured → Q6.

### 5.4 Rider management (`180:12279`) — PILOT, L
Sidebar collapsed/expanded. TopBar "Riders management" + location + logout.
KPI strip (5): Total Riders `1247` · Onboarded `43` · Pending `47` · Present Today `700` · Active `510`.
DataTable + top-right Download icon btn. Cols: **Rider** (blue link) · **Phone Number** · **Warehouse** · **Last Present On Date** (date + time) · **Overall KYC Status** (green "Verified" text) · **Current Status** (StatusBadge: Active=green, Inactive=amber, Not Present=red). Filter row: Search Rider, Search Phone Number, Select warehouse▾, DD-MM-YYYY, Select Onboarding▾, Select Status▾. Pagination Page [1] 13▾.

### 5.5 Rider detail / Port View (`585:33762`, frame name "Port View") — L — DEEPENED (final wave)

Single rider profile + management. Sidebar **collapsed** (73px icon rail, `585:33764`). Canonical frame `585:33762`; body `585:33763`. **This is the canonical host for the Update Attendance drawer (§5.6)** — the drawer ships ON this frame as an overlay (`585:34094`, see below). Reassign drawer is NOT shown on this frame (CORRECTED — §5.3/§5.6 said reassign "belongs here"; the Port View frame only carries the **Update Attendance** overlay. See §9 Q6).

**Regions in order**
1. **Sidebar** (collapsed, `585:33764`).
2. **TopBar** (`585:33774`, detail variant) — back-arrow (`585:33777`) + Avatar(initials **"RK"**, `585:33780`) + **"Rajesh Kumar"** (`585:33782`) + **Active** Badge (`585:33784`) + meta row **"R-1001"** (`585:33786`) + "•" + ★ icon + **"4.8"** (`585:33792`). Right side: **Settings icon** (`585:33795`) + **Arrow-Exit/logout** (`585:33796`) — NO location selector here. → `TopBar variant="detail"`, `badges` slot carries the Active badge + R-1001 · ★4.8 meta; `actions` slot carries the Settings icon; `onLogout` wired. (Avatar in title is custom — pass via a `title` node or extend; current TopBar `title` is a string → minor extension or render avatar in `badges`.)
3. **KPI strip — 3 cards** (`585:33799-810`): Total Deliveries **1247** · Today's Deliveries **12** · **Success Rate 98.5%**. (CORRECTED — prior spec said 2 cards; design has **3**, adding Success Rate.)
4. **Two-column body** (`585:33811`): main column ~931px (left), aside ~371px (right).

**Left column** (`585:33812`)
- **Rider profile** card (`589:39739`). InfoFieldGrid, **3 cols × 4 rows = 12 fields** (exact labels/values):
  Name "Rajesh Kumar" · Number "+91-9283719736" · **Home Store** "Megamart Store, Jagdeep nagar" · Type "Two Wheeler" · Registration "KA 01 AB 1234" · **Brand** "Honda" · PAN "ABCDE1234F" · Aadhar "ABCDE1234F" · **Driving License** "KA0120190012345" · Account Holder "Rajesh Kumar" · Account Number "1234567890" · **IFSC Code** "SBIN0001234".
- **Performance (Last 30 Days)** card (`585:33857`) — **4 KPI cards**: Total **160** · On Time **156** · Late **3** · **Failed 1**. (CORRECTED — prior spec said 3; design has **4**, adding Failed.)
- **Management** card (`585:33876`): "Management" heading + Download icon btn (`585:33880`). **Tab segment: "Orders" · "Attendance"** (`585:33882` — two tabs, prior spec only noted Orders). DataTable below with **4 columns** + filter row: **Current Order** (search filter) · **Location** (Badge cell + Select filter) · **Date** (date-picker filter, values "April 27, 2026"…) · **Status** (Badge cell + Select filter). Order ids in col 1 are "#12456" etc. Pagination footer "Page ◄ [1] ► 5▾" (`585:34026`). (CORRECTED — prior spec listed only Current Order/Location/Date; design has a **4th Status column**, and Location renders a **Badge**, not plain text.)

**Right column** (`585:34052`)
- **Today's Attendance** card (`585:34053`): rows Check-in **"9:02 AM"** · Check-out **"—"** · Hours Worked **"5h 30m"** · Status + Badge (`585:34075`). (NEW — not in prior spec or types.)
- **Actions** card (`585:34076`): a primary Button (`585:34080`, the **Update Attendance** trigger → opens drawer §5.6), a **Home Store** selector ("Megamart Store, Jagdeep naar" + chevron, `585:34084`), and a second Button (`585:34092`). (NEW.)

**Update Attendance drawer overlay** (`585:34094`, 719px wide) — present on this frame; see §5.6 for internals. Trigger = the Actions-card Button (`585:34080`). Scrim `585:34093`.

**Data fields vs `RiderDetail` (types/dashboard.ts) — GAPS (flag for contract update):**
| Design field | In `RiderDetail`? | Action |
|---|---|---|
| successRate (98.5%) | ✗ | ADD `successRate: number` |
| homeStore "Megamart Store, Jagdeep nagar" | ✗ | ADD `homeStore: string` |
| brand "Honda" | ✗ | ADD `brand: string` |
| drivingLicense "KA0120190012345" | ✗ | ADD `drivingLicense: string` |
| ifscCode "SBIN0001234" | ✗ | ADD `ifscCode: string` |
| perfFailed (1) | ✗ | ADD `perfFailed: number` |
| Today's Attendance (checkIn/checkOut/hoursWorked/status) | ✗ | ADD nested `todayAttendance: { checkIn: string; checkOut: string; hoursWorked: string; status: RiderPresenceStatus }` |
| currentOrders[].status (Badge col) | ✗ (`RiderCurrentOrder` has orderId/location/date only) | ADD `status: OrderStatus` (or a dedicated status) to `RiderCurrentOrder` |
| name, phone(Number), vehicleType(Type), registration, pan, aadhar, accountHolder, accountNumber, rating, totalDeliveries, todaysDeliveries, perfTotal, perfOnTime, perfLate, currentOrders[].{orderId,location,date} | ✓ | match |
| `RiderDetail.id` ("R-1001") | ✓ | match (shown in TopBar meta) |

Existing `MOCK_RIDER_DETAIL` + `fetchRiderDetail(id)` already exist — extend the mock when the type grows.

**Component mapping to BUILT primitives**
- TopBar → `shell/TopBar` detail variant (avatar/badges/settings via slots; see note 2 re: avatar-in-title extension).
- KPI cards (strip-of-3 + Performance strip-of-4 + the Today's-Attendance rows) → `stat-card` `StatCard` (Performance uses 4 `StatCard`s; Today's Attendance is a label/value list — could be `InfoFieldGrid` or plain rows, NOT StatCard).
- Profile grid → `InfoFieldGrid` (Tier-3, §3) — 3-col.
- Management orders table → `data-table` `DataTable<RiderCurrentOrder>` (4 ColumnDefs incl. Status Badge cell; filterRow with search/select/date; `RosterPagination`-style footer). Tabs "Orders/Attendance" → restyle `tabs.tsx` or the §1 TabSegment.
- Status pills → `status-badge` `StatusBadge`.
- Update Attendance trigger → mounts the BUILT `update-attendance-drawer` (already exists, `riders/update-attendance-drawer.tsx`).
- Avatar → `ui/avatar` (EXTEND, initials + green tint as in reassign drawer).

node-ids: frame `585:33762`; TopBar `585:33774`; KPI `585:33799/803/807`; profile `589:39739`; performance `585:33857`; management table `585:33876` (tabs `585:33882`, cols `585:33892/938/969/995`, pagination `585:34026`); Today's Attendance `585:34053`; Actions `585:34076` (attendance btn `585:34080`); drawer overlay `585:34094`.

### 5.6 Update Attendance drawer (`585:34094` overlay on Port View `585:33762`) — S — DEEPENED (final wave)

Right SidePanel, **719px wide** (CORRECTED — built `DRAWER_WIDTH_PX.attendance` is 480; the Port View overlay is ~719px. Decide: widen the attendance preset to ~700, or treat 480 as the chosen narrower variant. Flag, do NOT silently rebuild — §9 Q6).

**Regions (exact copy per `585:34094`)**
- **Header** (`585:34098`): title **"Update Attendance"** + Dismiss X (`585:34101`).
- **Body** (`585:34102`):
  - **Rider** field (`689:30116`) — label "Rider" + read-only filled value **"Pankaj Kumar"** (`689:30123`).
  - **Punch In Time** (`585:34112`) + **Punch Out Time** (`585:34122`), side by side; each = label + input with **Clock** trailing icon. **Placeholder copy in design is "Select Punch Out Time" for BOTH inputs** (`585:34119`, `585:34129`) — a design typo; the Punch In field should read "Select Punch In Time" (CORRECTED — built drawer already uses correct per-field labels).
  - **Time** label (`585:34132`) — label only, **no field beneath** (confirms §9 Q6: computed worked-duration; built drawer renders a computed "Xh Ym" read-out — keep, confirm intent).
  - **Reason** (`585:34134`): textarea, placeholder **"Enter reason for manual attendance update (max 240 characters)"** (`585:34141` — CORRECTED: fuller than prior "Enter reason... (max 240 characters)"; built drawer uses the shorter string — update copy). Counter **"0/240"** bottom-right (`585:34142`).
- **Sticky footer** (`585:34143`): two Buttons (`585:34145` Cancel outline / `585:34146` Update filled green).

**Data vs `AttendanceDraft` — MATCHES.** `{ riderId, riderName, punchInTime, punchOutTime, reason }` + `ATTENDANCE_REASON_MAX = 240`. `submitAttendance(draft)` + `MOCK_ATTENDANCE_DRAFT` exist. No type gap. (The "Time"/worked-duration read-out is computed client-side, not stored.)

**Component mapping.** BUILT `riders/update-attendance-drawer.tsx` on `SideDrawer`. Copy fixes: Reason placeholder → full string above; verify width preset decision. Native `<input type="time">` for pickers (no custom clock popover designed). a11y (scrim/focus-trap/Esc/close-X) from `ui/sheet` — already wired.

node-ids: overlay `585:34094`; header `585:34098`; rider `689:30116`; punch-in `585:34112`; punch-out `585:34122`; Time `585:34132`; reason `585:34134` (placeholder `585:34141`, counter `585:34142`); footer `585:34143`.

### 5.7 Settings (`469:9645`, frame name "Order details" — mislabelled) — S — DEEPENED (final wave)

**VERDICT: ONE screen, not three.** The Figma `settings` sub-section (`420:25329` / `577:47560`) contains a single canonical Settings frame `469:9645` (the "01/02/03" the prompt asks about are not three distinct screens in `Final Design ✅` — they were V2 frames `590:23752/23804/23899`, see §9 Q7; the finalized section ships one Settings page). The frame's **layer name is "Order details"** but its content is dispatch/OTP/geofence config — confirmed Settings. Sidebar **collapsed** (73px, `577:47757`). Body `469:9646`.

**Regions in order**
1. **Sidebar** collapsed (`577:47757`) — 3 nav items, no "Logs"/no extra item.
2. **TopBar** (`561:29473`, detail variant): back-arrow (`561:29476`) + title **"Settings"** (`561:29477`). **No right-side controls** on this frame (no location, no logout, no settings icon). → `TopBar variant="detail"`, `backHref` PROPOSED `/dashboard`.
3. **Settings card** (`469:9681`, single bordered panel) containing three **toggle-gated sections** + a Save button:

   **Section A — Dispatch Settings** (`555:15364`): section label "Dispatch Settings" + a **Switch** (`555:15367`, the section on/off toggle). Three numeric inputs (label + boxed input + unit suffix):
   - Breach Threshold % — value **"20"**, suffix **"%"** (`469:9814`).
   - Second Breach Threshold % — value **"40"**, suffix **"%"** (`469:9824`).
   - Auto-Assignment Timeout — value **"40"**, suffix **"%"** (`469:9734`). (CORRECTED label: design reads "Auto-Assignment Timeout" with a **"%"** suffix — prior spec wrote "Auto-Assignment Timeout `40` %"; the suffix is `%`, consistent with the row.)

   **Section B — Value Based OTP** (`555:15326`): label "Value Based OTP" + **Switch** (`555:15330`). One input: "Value based OTP" — value **"500"**, suffix **"₹"** (`555:15342/15343`).

   **Section C — Geofence** (`577:27373`): label "Geofence" + **Switch** (`577:27377`). One input: "Geofence Radius" — value **"500"**, suffix **"meters"** (`577:27389/27390`).

   **Save button** (`469:9765`): single Button, bottom-left of the card (filled green; label "Save" — not visible in metadata text but per §3 ActionCard pattern; verify exact label/icon → Q5). Prior spec said "save icon" — metadata shows a Button instance only; treat label = "Save".

**States.** Each section has a Switch (on/off). When a section toggles off, its inputs presumably disable (not designed → §9 Q5). Inputs are free-text numeric. No tabs, no second/third Settings page.

**Data fields vs types — NO existing type; NEW contract needed** (see §10 sketch): a `DispatchSettings` shape covering the three toggles + five values. No `fetchSettings`/`submitSettings` in `dashboard-mock.ts` yet → ADD.

**Component mapping to BUILT primitives**
- TopBar → `shell/TopBar` detail variant (title only, back only).
- Section toggles → `ui/switch` (already present in repo, `components/ui/switch.tsx`).
- Numeric input + unit suffix → `ui/input` (EXTEND with a trailing suffix slot; the boxed style here differs from §5.1's underlined SearchInput — use the boxed `ui/input`).
- Save → `ui/button` (filled, brand).
- Card → `ui/card`. NO DataTable / StatCard / Drawer / StatusBadge on this screen.

node-ids: frame `469:9645`; TopBar `561:29473`; card `469:9681`; Dispatch toggle `555:15367`; OTP toggle `555:15330`; Geofence toggle `577:27377`; Save `469:9765`.

### 5.8 Logs (`577:27437`) — M — DEEPENED (final wave)

Order event log; the **"Detail Log →" target** from Order details (§5.2). Sidebar **expanded** (260px wide w/ Deliveries/Riders/Settings + bottom online-rider slot "Total Online Riders 14 · In-Store: 7 · En Route: 3" — same shell instance as §5.2). Canonical frame `577:27437`; body `577:27438`.

**Regions in order**
1. **Sidebar** (expanded, `985:4355`) — shell-provided, no per-screen wiring.
2. **TopBar** (`577:27458`) — back-arrow (`Arrow Left` `577:27461`) + title **"Logs"** (`577:27462`). Right side: **Arrow-Exit (logout) icon only** (`994:4742`) — NO location selector, NO settings icon on this frame. → `TopBar variant="detail"`, `backHref` = Order details (the screen you came from), `title="Logs"`, `onLogout` wired.
3. **Timeline list** (`577:27468`) — a single card-less vertical list of **EventLogRow** items. Each row = left rail (filled green dot `Page Control (Item)` 8px + vertical connector `Line 212`, ~60px) + a grey rounded content card (`Frame 1984078607`, 1024px wide, radius ~panel).

**EventLogRow content (exact copy, per `577:27474` et al.)**
- **Top line:** Order id (e.g. **"Order #1223"**, body-2-bold 16px) + right-aligned timestamp group: `Clock` icon + **"June 10th, 2026"** + **"• 2:30 PM"** (caption, text-grey).
- **Second line (left):** `Person` icon + actor **"Pankaj Jain (Store Manager)"** (caption); then **"Rider:"** label + rider name (e.g. "Ajay Khanna", "Hardik Singh", "Priyanka Sharma", "Ravi Tanva", "P. Shrigar", "Ayush J.", "Ashirwad H."); on some rows a third segment **"Reason:"** + reason text (e.g. **"Unable to find location area"**, **"Packing delay store issue"**).
- **Second line (right):** **Badge** (`577:27490`, 108×20) = status pill.

**States.** Static list in design (10 rows shown, no pagination/filter affordance on this frame → none built; do NOT invent one). Status badge variants seen across the design family (§9 Q9): Order Assigned (blue), At Risk / At Risk (ETA +5 mins) (amber), Delivered (green), Delivery Attempted (red), Delayed (amber).

**Data fields vs `LogEntry` (types/dashboard.ts) — MATCHES.** `LogEntry { id, orderId, actor, riderName, reason?, timestamp, status }` maps 1:1 to the row copy above; `LogStatus` union ("Order Assigned" | "At Risk" | "Delivered" | "Delivery Attempted" | "Delayed") matches the badges. `fetchOrderLogs(orderId)` + `MOCK_LOG_ENTRIES` already exist (`dashboard-mock.ts`). **No type gap.** (Note: design `orderId` is rendered as "Order #1223"; the type stores the raw id — formatting is presentational.)

**Component mapping to BUILT primitives**
- TopBar → `shell/TopBar` `variant="detail"`.
- EventLogRow → **BUILD** (Tier-3 composite, §3 already lists it). Not a DataTable (it is a timeline, not a grid). Left-rail dot+connector identical pattern to the §5.2 `OrderTimeline` composite (reuse the rail markup).
- Status pill → `status-badge` `StatusBadge` (all five LogStatus values already in its `STATUS_MAP`).
- No StatCard / Pagination / SideDrawer on this screen.

node-ids: frame `577:27437`; TopBar `577:27458` (back `577:27461`, title `577:27462`, logout `994:4742`); first row `577:27474` (order `577:27476`, timestamp `577:27478-80`, actor `577:27486`, rider `577:27489`, badge `577:27490`); reason example row `577:27535` (`577:27558`).

### 5.9 Sign in (`1027:24239`) — S — DEEPENED (final wave)

Auth screen. **Lives OUTSIDE the `(dashboard)` shell** — NO sidebar/TopBar (frame has no nav rail; it is a full-bleed 1440×969 split). → route `/signin` (PROPOSED) at the app root, NOT inside `(dashboard)/`. Frame `1027:24239`.

**Regions in order**
1. **Left banner** (`1039:25444`, **830px** wide): full-bleed farm hero photo (`1039:25445`) with an overlay tint rect (`1039:25446`) and the centered **FreshTerra wordmark PNG** (`1039:25447`, ~318×109).
2. **Right form column** (`1039:25449`, **610px** wide; form block centered at `1039:25486`, 376px wide):
   - **"Welcome"** heading (`1039:24633`, ~44px).
   - **"Sign in to your account to continue"** sub (`1039:24635`, ~18px).
   - **Email** field (`1039:24637`): label "Email" + boxed input, placeholder **"Enter your email"** (`1039:24642`), h≈43px.
   - **Password** field (`1039:24643`): label "Password" + boxed input, placeholder **"Enter your password"** (`1039:24649`). (No "show password" toggle, no "forgot password" link, no "remember me" in design.)
   - **Sign in** Button (`1039:25469`, full-width 376px, h≈48px, filled green).

**States.** Empty (designed). Error / loading / field-validation / disabled NOT designed → §9 Q5; auth is **mock-only** (no backend) → §9 Q-new (see below). On submit (mock): redirect to `/dashboard`.

**Data fields — NEW contract** (§10 sketch): a `SignInForm { email: string; password: string }` + a mock `signIn(form)` returning `{ ok: boolean }`. No auth/session library in repo; treat as a presentational form that redirects on submit (no real auth, no guard on `(dashboard)` routes unless added — Q-new).

**Component mapping to BUILT primitives**
- NO shell (renders outside `(dashboard)/layout`).
- Inputs → `ui/input` (boxed). Label → `ui/label`. Button → `ui/button` (filled brand, full-width).
- Hero/wordmark → static `next/image` (or `<img>`); assets to be exported from Figma (`1039:25445` photo, `1039:25447` wordmark) → asset-export task.
- **AuthForm** composite (§3) — one-off, BUILD.

**Routing relationship.** `/signin` sits at the app root (sibling to the `(dashboard)` group). Root `/` currently `redirect("/dashboard")` (built `app/page.tsx`) — with auth, `/` (or a guard) would redirect unauthenticated users to `/signin` and authenticated to `/dashboard` (PROPOSED — Q-new; not built, mock has no guard).

node-ids: frame `1027:24239`; banner `1039:25444` (photo `1039:25445`, wordmark `1039:25447`); form `1039:25486` (welcome `1039:24633`, email `1039:24637`, password `1039:24643`, button `1039:25469`).

### 5.10 ROUTING MAP (built + PROPOSED) — final wave

Built tree (verified in repo): `app/page.tsx` (`/` → `redirect("/dashboard")`) · `app/(dashboard)/layout.tsx` (shell) · `(dashboard)/dashboard` · `(dashboard)/orders/[id]` · `(dashboard)/riders`. Order ids contain `#` → segment is percent-encoded (`/orders/%2312456`); `decodeURIComponent` + `notFound()` on miss (established in built order page).

| Screen | Route | Status | In `(dashboard)` shell? | Back / entry wiring |
|---|---|---|---|---|
| Express Hub | `/dashboard` | BUILT | yes | — |
| Order details | `/orders/[id]` | BUILT | yes | back → `/dashboard` |
| Rider management | `/riders` | BUILT | yes | row Rider link → rider detail (href already PROPOSED `/riders/${id}` in `riders-client.tsx`) |
| **Logs** | **`/orders/[id]/logs`** (PROPOSED) | new | yes | back → `/orders/[id]`. **"Detail Log →" link** on Order details (`orders/[id]/page.tsx`, currently a no-op span) → wire to this route. ALT considered: top-level `/logs` — REJECTED because the design's Logs is per-order (rows are events of orders) and is reached from a specific order; nest under the order. (If a global log view is later needed, add `/logs` separately.) |
| **Rider detail / Port View** | **`/riders/[id]`** (PROPOSED) | new | yes | back → `/riders`. Entry = roster Rider-name link (`riderDetailHref` already points here). Hosts the Update Attendance drawer (§5.6). |
| **Settings** | **`/settings`** (PROPOSED) | new | yes | back → `/dashboard` (design back-arrow has no explicit target). Sidebar "Settings" nav item already routes here (`AppSidebar` `DEFAULT_NAV_ITEMS`). |
| **Sign in** | **`/signin`** (PROPOSED) | new | **NO — root sibling** | OUTSIDE `(dashboard)`. Submit → `/dashboard`. Optional guard: `/` redirects unauth→`/signin` (Q-new, not built). |

**Nav wiring deltas to make:**
- Order details "Detail Log →" span → `<Link href={`/orders/${encodeURIComponent(id)}/logs`}>`.
- Roster Rider link → already correct target `/riders/${id}`; create the page.
- Sidebar Settings → already targets `/settings`; create the page.
- Sign in is the only screen outside the shell — put it at `app/signin/page.tsx` (or a `(auth)` group), NOT under `(dashboard)`.

### 5.11 CONTRACT GAPS — new/changed types (sketch, per existing `types/dashboard.ts` conventions)

Append to `types/dashboard.ts` + add mocks/fetchers to `dashboard-mock.ts`.

```ts
// ── Rider detail / Port View (§5.5) — EXTEND existing RiderDetail ──
export interface RiderDetail {
  // …existing fields…
  successRate:    number;   // 98.5  (NEW — KPI strip 3rd card)
  homeStore:      string;   // "Megamart Store, Jagdeep nagar" (NEW)
  brand:          string;   // "Honda" (NEW)
  drivingLicense: string;   // "KA0120190012345" (NEW)
  ifscCode:       string;   // "SBIN0001234" (NEW)
  perfFailed:     number;   // 1  (NEW — Performance 4th card)
  todayAttendance: {        // NEW — right-column "Today's Attendance" card
    checkIn:     string;    // "9:02 AM"
    checkOut:    string;    // "—" when none
    hoursWorked: string;    // "5h 30m"
    status:      RiderPresenceStatus;
  };
}
export interface RiderCurrentOrder {
  orderId:  string;
  location: string;
  date:     string;
  status:   OrderStatus;    // NEW — Management orders table has a Status Badge column
}

// ── Settings (§5.7) — NEW ──
export interface DispatchSettings {
  dispatchEnabled:           boolean;  // Section A toggle
  breachThresholdPct:        number;   // 20
  secondBreachThresholdPct:  number;   // 40
  autoAssignTimeoutPct:      number;   // 40 (suffix "%")
  otpEnabled:                boolean;  // Section B toggle
  valueBasedOtpAmount:       number;   // 500 (₹)
  geofenceEnabled:           boolean;  // Section C toggle
  geofenceRadiusMeters:      number;   // 500 (meters)
}
// fetchSettings(): Promise<DispatchSettings>; submitSettings(s): Promise<{ok:true}>

// ── Sign in (§5.9) — NEW (mock-only) ──
export interface SignInForm { email: string; password: string; }
// signIn(form): Promise<{ ok: boolean }>  // mock; no real auth/session
```

No new types needed for **Logs** (`LogEntry`/`LogStatus` already match) or **Update Attendance** (`AttendanceDraft` already matches). Log filters: none designed → no `LogFilters` type.

---

## 6. EXISTING-CODE VERDICT

**`(dashboard)/dashboard/page.tsx` = a faithful build of Express Hub `577:35780`.** Screenshot-verified: same KPI strips, tab segments with counts, two-card layout, table columns, filter row, both paginations, auto-assign toggle, 73px sidebar.

**Verdict: EXTEND, don't rewrite — but refactor before extending.** Issues to fix as part of tokenization:
1. **Hardcoded hex everywhere** — `#18532F`, `#467559`, `#F3F4F6`, `#E5E7EA`, `#9EA2AE` and Tailwind palette `amber-/orange-/red-/green-/blue-` for status. → Move to tokens in `globals.css` (§4).
2. **Arbitrary px everywhere** (`h-[93px]`, `text-[14px]`, `rounded-[6px]`…). Acceptable as a one-off built page, but new shared primitives (DataTable, Sidebar, Drawer, Badge) must be tokenized so screens 2–9 stay consistent.
3. **Inline everything** — Header, table, pagination, badges all inline in one 615-line file. Extract the ⚑ shared components (§3) so Rider management / Order details / Logs reuse them rather than re-inlining.
4. **Two parallel type definitions** — page.tsx defines its own `Order`/`DashboardMetrics`/`OrderFilters` inline, while `src/types/dashboard.ts` has a **richer, canonical** set (adds `customerName`, `fullAddress`, `eta`, `orderValue`, `dispatchClass`, `monitoringStatus`, `items`, `timeline`, `OrderEvent`, `ShiftRider`, `EligibleRider`). **Data-layer verdict: adopt `src/types/dashboard.ts` + `src/lib/dashboard-mock.ts` as canonical; delete page.tsx's inline copies.** The canonical types already anticipate Order details (items/timeline), reassign (`EligibleRider.idleSinceDisplay`), and monitoring badges — i.e. the repo data layer was designed for the full section, not just Express Hub. Service-function pattern (`fetch*` returning typed promises, swap mock→`fetch()`) is sound; keep it.
5. `(dashboard)/layout.tsx` is a passthrough — the sidebar/topbar shell lives inside the page. To support multi-screen reuse, **lift AppSidebar + TopBar into the layout** (or a shared shell component).

---

## 7. DEPENDENCY GRAPH

```
Tier 0 — Tokens/theme
  globals.css: brand greens (#18532F/#467559/#0d2e1a/#e8eeea), greys,
  amber/honey/sea, status-badge palette, radii (4/6/8/12),
  --font-sans → Manrope
        │
Tier 1 — Layout shell
  AppSidebar (collapsed 73px / expanded "hover navbar")  ·  TopBar/PageHeader
  (lifted into (dashboard)/layout or shared shell)  ·  LocationSelector
        │
Tier 2 — Shared primitives
  DataTable (header+filter row+sticky+scrollbar)  ·  StatusBadge (variant map)
  ·  Pagination  ·  SearchInput  ·  KpiStatCard  ·  Drawer/SidePanel
  ·  Toggle/Switch  ·  Toast  ·  TabSegment  ·  InfoFieldGrid
        │
Tier 3 — Screen-specific composites
  OrderTimeline · OrderItemRow · DelayBanner · ActionCard (→ Order details)
  EventLogRow (→ Logs) · Avatar+status (→ Rider detail)
  TimePicker · Textarea+counter (→ Update Attendance)
  AuthForm (→ Sign in)
        │
Tier 4 — Screens
  Express Hub · Order details (+reassign drawer) · Logs ·
  Rider management · Rider detail (+attendance/reassign drawers) ·
  Settings · Sign in
```

Canonical data layer (`types/dashboard.ts` + `dashboard-mock.ts`) feeds Tier 4 across the board; treat as a Tier-0 sibling.

---

## 8. SUGGESTED PILOT (happy path, 4 screens)

1. **Express Hub** (`577:35780`) — already 90% built; pilot = refactor to tokens + extract shared primitives (DataTable, StatusBadge, Pagination, SearchInput, KpiStatCard, TabSegment, AppSidebar, TopBar). Proves Tier 0–2 with the highest-leverage screen.
2. **Rider management** (`180:12279`) — second consumer of DataTable + StatusBadge + KPI strip + Pagination. Validates that the table primitive generalizes (different cols, different badge family, 5 KPIs, select filters) instead of being Express-Hub-specific.
3. **Order details** (`188:4078`) — exercises the **expanded sidebar**, InfoFieldGrid, OrderTimeline, DelayBanner, ActionCard, and consumes the richer canonical `Order` type (items/timeline/monitoringStatus).
4. **Reassign-rider drawer** (`566:32950`) — proves the Drawer/SidePanel primitive + `EligibleRider` data + Toast, the most interaction-heavy piece and a dependency for both Order details and Rider detail.

Rationale: this set forces every Tier 0–2 primitive into existence against **two different table shapes** and **one drawer**, so the remaining screens (Logs, Rider detail, Settings, Sign in) become straightforward compositions with little new primitive work.

---

## 9. OPEN QUESTIONS

1. **Iteration conflict (`Final Design ✅` vs V2 `590:8340`).** Both sets cover the same surface. We spec'd `Final Design ✅` (user's node, name asserts final). Is `Final Design ✅` authoritative over the V2 "dump 🗑️" set for every screen, or are some V2 frames newer? **Human decision before batch build.**
2. **Sidebar: collapsed vs expanded as default.** The section deliberately ships both "Hover navbar" (expanded) and "without Hover navbar" (collapsed) variants of the same screens. Is expanded a hover-only transient, or a persistent toggle the user can pin? Which is the default on load?
3. **Sidebar nav items — PARTIALLY RESOLVED (final wave).** Every deepened frame (Logs `985:4359`, Port View `585:33768`, Settings `577:47761`) ships **exactly 3 nav buttons** — confirming the **Deliveries / Riders / Settings** set (built `DEFAULT_NAV_ITEMS` is correct; the "truck" icon guess is dropped — third item is **Settings/gear**, routing to `/settings`). Remaining open: confirm exact icons (Logs/Port View metadata only exposes generic "Button" instances, not glyphs). Logs is NOT a sidebar item (reached via Order details), consistent with the build.
4. **TopBar right-side controls inconsistency.** Express Hub design shows location selector + logout; built page adds a Settings icon too; detail pages show back-arrow + title. Confirm the canonical TopBar control set per screen type. Also: is LocationSelector an actual store-switcher dropdown (interaction not designed)?
5. **Undesigned states.** Sign in error/loading; table empty/error/loading (built page invented "Loading…"/"No orders found"); drawer validation errors; toast variants; disabled/hover/focus states for inputs and buttons — none are in the design.
6. **Drawer triggers + internals — RESOLVED (final wave).** **Update Attendance** ships canonically as an overlay on **Port View** (`585:34094` over `585:33762`), triggered by the Actions-card button (`585:34080`). **Reassign** is NOT on the Port View frame — it lives on **Order details** (`566:32950` overlay) only (CORRECTED: prior §5.3/§5.6 implied reassign also lives on Port View; the finalized Port View frame carries no reassign overlay — wire reassign from Order details, and from Port View only if product confirms). Update Attendance "Time" label = computed worked-duration read-out (confirmed: label-only, no input). Remaining: the **width mismatch** — Port View attendance overlay is ~719px but the built `DRAWER_WIDTH_PX.attendance` = 480 (pick one). Reassign drawer eligible-list row copy still not in any captured frame.
7. **Settings structure — RESOLVED (final wave).** `Final Design ✅` ships **ONE** Settings screen (`469:9645`, layer mislabelled "Order details"; content = Dispatch/Value-Based-OTP/Geofence). The "Settings 01/02/03" are NOT three screens here — that was the V2 set (`590:23752/23804/23899`). Build one `/settings` page with three toggle-gated sections. (If product wants the richer V2 Settings, that is a Q1 iteration decision.)
8. **Responsive behavior.** Entire design is fixed 1440px. No tablet/mobile frames. Define min-width / scroll vs reflow behavior for the dispatcher dashboard (desktop-only acceptable?).
9. **Status taxonomy reconciliation.** `types/dashboard.ts` defines 13 `OrderStatus` values; Express Hub screenshot shows 8; Logs shows event-statuses (Order Assigned, At Risk (ETA +5 mins), Delivered, Delivery Attempted, Delayed) — all already in `status-badge.tsx`'s `STATUS_MAP`. Need product sign-off on the single canonical status→badge-color map covering orders, monitoring, rider presence, KYC, and log events.
10. **Sign in auth behavior is MOCK-ONLY (final wave).** No auth/session library in the repo and no error/loading states designed. Spec treats sign-in as a presentational form that redirects to `/dashboard` on submit. Open: is real auth in scope? Should `(dashboard)` routes be guarded (redirect unauth → `/signin`)? Where does `/` route (currently always `/dashboard`)? **Product/eng decision before any auth build.**
11. **Port View data gaps (final wave).** The Port View frame surfaces fields absent from `RiderDetail`/`RiderCurrentOrder`: Success Rate, Home Store, Brand, Driving License, IFSC Code, Performance "Failed", and a whole **Today's Attendance** card (check-in/out/hours/status). Confirm the backend exposes these (§5.11 sketch) before extending the type + mock. Also: the Management section has an **"Attendance" tab** next to "Orders" whose table/content was not captured — needs a frame.
