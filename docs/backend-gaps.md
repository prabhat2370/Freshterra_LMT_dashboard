# Backend Gaps — LMT Dashboard

Tracks places where the live staging backend (`https://api.stage.freshterra.in`, proxied
via `/api/v1/*`) does **not** yet satisfy the PRD, forcing the dashboard to degrade,
work around, or block a feature. Each entry notes the **API**, the **dashboard page**
affected, what the PRD expects, and how the frontend currently behaves.

> Verification dates are in IST. Re-confirm before quoting as fact — staging data and
> endpoints change. Login: `lm_ops_admin@infinitelocus.com` / `lm_ops_admin@1` (cross-store).

> **Closed & removed (backend PR #32, 2026-06-25; verified live 2026-06-26):** Return OTP
> on RTO (+`is_return`), Settings config round-trip (`?store_id=` scoping), Timelines
> **column** values (`sla_status`/`sla_end_at`), Order-Detail monitoring banner
> (`monitoring_status`/`delay_seconds`), Delivery Note on list rows (`delivery_note`),
> Inactive Time (`inactive_minutes`), and store-manager breach write. These former gaps
> have been removed from this file. Only the items still open remain below.

---

## 1. Invoice generation not configured (ERPNext)
- **API:** `GET /api/v1/admin-lm/shipments/{id}/invoice`
- **Page:** Order Detail — "Download Invoice" in [order-actions.tsx](../src/app/(dashboard)/orders/[id]/order-actions.tsx)
- **PRD:** §60 — in-transit/delivered orders offer **Download Invoice**.
- **Backend behaviour (re-verified 2026-06-26):** still returns `{ invoice_url: null, status: "UNCONFIGURED", number: null }`
  for **every** order — re-checked an RTO order (`d31ed978…`) and a DELIVERED order (`22337f2e…`), both `UNCONFIGURED`.
  ERPNext invoicing is not set up on staging. (Explicitly **out of scope** of backend PR #32.)
- **Required fix:** configure ERPNext invoicing on staging so the endpoint returns `status: "READY"` with a
  signed `invoice_url` (and `number`) for invoiceable orders.
- **Frontend now:** probes invoice status on mount; button shows **"Invoice Unavailable"** (disabled) for any
  non-`READY` status, and opens the signed URL (popup-blocker-safe) when `READY`. **No FE change needed** — the
  button auto-enables the moment `status: "READY"`.

## 2. No shared store context for server-rendered Settings (all-stores admin)
- **API:** store context for `GET` / `PATCH /api/v1/admin-dispatch/config` (and other store-scoped reads)
- **Page:** Settings — [settings/settings-view.tsx](../src/app/(dashboard)/settings/settings-view.tsx)
- **PRD:** §67 — Settings is editable per store by Store Manager + Admin.
- **Backend behaviour (verified 2026-06-26):** the config endpoints now scope correctly by `?store_id=`
  (PR #32 — Gap 3), but there is **no shared notion of which store the operator has selected**. The board's
  store-switcher writes `activeStoreId` to **local React state only** ([dashboard/page.tsx](../src/app/(dashboard)/dashboard/page.tsx))
  — not persisted to cookie/URL and not readable by a server-rendered page. So Settings (server component) has
  no way to know the selected store. **Store-scoped managers work fine** (their single store comes from the JWT
  `storeIds`); only the **all-stores admin** (`storeIds:["*"]`) is affected.
- **Required fix (recommended — backend/platform):** add a per-user **active-store context** distinct from the
  `storeIds` access claim — e.g. `PUT /api/v1/admin-dispatch/me/active-store { store_id }` (validated against the
  user's scope), surfaced as an **httpOnly cookie** (and on the auth/`me` payload) so server-rendered pages read
  it directly; store-scoped reads default to it. The board switcher calls this instead of only setting React state.
  *(Lighter interim, FE-only: persist `activeStoreId` in a cookie the Settings server component reads — needs no
  backend change since `store_id` is already accepted, but it's FE-owned and unvalidated.)*
- **Frontend now (stopgap):** `resolveStoreId()` ([services.ts](../src/lib/services.ts)) defaults an all-stores admin
  to the **first active store** so Settings reads + Saves a concrete store. Forward-compatible: it prefers
  `sessionStoreId()` and only falls back to first-store, so the moment a real active-store context exists it's used
  automatically — the stopgap fallback can then be deleted.

## 3. Timelines filter — only `BREACHED` is honored server-side (`ON_TIME`/`AT_RISK` return 0)
- **API:** `GET /api/v1/admin-dispatch/shipments?sla_status=…` (board list filter)
- **Page:** Deliveries board — [dashboard/page.tsx](../src/app/(dashboard)/dashboard/page.tsx) → **Timelines** filter dropdown.
- **PRD:** PRD2 — the Timelines column is filterable by monitoring status (On Track / At Risk / Delayed).
- **Backend behaviour (verified 2026-06-26):** `sla_status` accepts `ON_TIME | AT_RISK | BREACHED` (other values →
  `VALIDATION_FAILED`), and `BREACHED` filters correctly (157 rows on `tab=all`). But **`ON_TIME` and `AT_RISK`
  return 0 rows even when matching orders exist** — proven on `tab=done`, which is **100% `DELIVERED/ON_TIME`**
  (53 rows) yet `?sla_status=ON_TIME` → **0**. So selecting **"On Track"** empties the board, and **"At Risk"**
  returns nothing. Only **"Delayed"** (BREACHED) works. (`sla_status` field population itself is fixed — PR #32 Gap 4;
  this is specifically the *filter*.)
- **Required fix:** make the `sla_status` list filter honor `ON_TIME` and `AT_RISK` (not just `BREACHED`),
  matching the per-row `sla_status` values the same endpoint already returns.
- **Frontend now:** the dropdown maps to the correct enum — `ORDER_SLA_TO_API` in [services.ts](../src/lib/services.ts)
  sends `ON_TIME` / `AT_RISK` / `BREACHED` (the stale `At Risk → BREACHED` mapping was fixed 2026-06-26).
  "On Track" / "At Risk" light up the moment the backend filter honors those values.

---

### Quick index
| # | Gap | API | Page | Fix needed (backend) |
|---|-----|-----|------|----------------------|
| 1 | Invoice UNCONFIGURED for all orders | `GET …/shipments/{id}/invoice` | Order Detail | Configure ERPNext invoicing on stage → return `status: READY` + signed `invoice_url` for invoiceable orders |
| 2 | No shared store context for server-rendered Settings (all-stores admin → first-store stopgap) | store context for `GET`/`PATCH …/admin-dispatch/config` | Settings | Add a per-user **active-store** context (e.g. `PUT …/me/active-store`, surfaced as httpOnly cookie + on `/me`), distinct from the `storeIds` access claim, so server pages use the selected store instead of a first-store default |
| 3 | Timelines filter honors only `BREACHED` (`ON_TIME`/`AT_RISK` return 0) | `GET …/admin-dispatch/shipments?sla_status=` | Deliveries board | Make the `sla_status` list filter honor `ON_TIME` and `AT_RISK`, matching the per-row values the endpoint already returns |

> Rider-profile data gaps (status-bucket filtering, support-context 500s, vehicle fields,
> rating / today's-deliveries) were reviewed on 2026-06-23 and treated as **data/seed issues** that
> resolve once staging data is correct — not structural API gaps — so they're intentionally excluded here.
