# FreshTerra Last-Mile Delivery — Rider App Design Spec

> **Architect spec — single source of truth.** Devs build from this doc, not from Figma.
> **Figma file:** https://www.figma.com/design/z1oubFFAK7hMfwSe5KFKuw/Last-Mile-Delivery
> **fileKey:** `z1oubFFAK7hMfwSe5KFKuw` · **Focal node (whole scope):** `332:19657` ("Final design" section)
> **Re-fetch any screen:** `get_screenshot` / `get_design_context` with the node-ids listed per screen below.

---

## 0. CRITICAL CONTEXT — Read first

The Figma focal node is a **native-style mobile RIDER app** (390 × 852 iPhone frames, status bar + bottom tab bar, camera/OTP/scan flows). It is **NOT** the same product as the code currently in this repo.

- **Repo today** = a **desktop web dispatcher dashboard** (`src/app/(dashboard)/dashboard/page.tsx`): 73px icon sidebar, orders table, riders side panel. Built for a wide viewport (`w-screen`, fixed pixel columns).
- **Figma in scope** = the **rider's phone app**: onboarding/KYC, home/shift, order delivery, pickup, returns, account, help.

They share **only** the brand (FreshTerra forest green `#18532F`, Manrope-ish type). There is essentially **zero layout reuse** between the existing dashboard and these screens. See §5 for the verdict. **This is an architecture-locking fact — confirm with the user before any build** (OQ-1).

---

## 1. SCREEN INVENTORY

Scope = section `332:19657` "Final design", containing 8 flow sections. The file has **~110 mobile frames**, but most are duplicate states/variants of a small set of canonical screens. Below: canonical screens grouped by flow. Complexity S/M/L. "Variants" = duplicate frames of the same screen (different state/data) — build once, drive by props/state.

### Flow A — Onboarding & KYC  (section `318:10997`, "Onboarding ✅")
| # | Screen | Node-id | Purpose | Cx | Notes |
|---|--------|---------|---------|----|-------|
| A1 | Splash / Get Started (Login) | `303:6678` | Brand hero image + "Deliver happiness" + Get Started CTA | S | Entry point |
| A2 | KYC Step 1/3 — Upload document | `304:12616` (DL) | Upload front/back of a document (DL, Aadhaar, PAN, RC, Insurance, Bank, Photo) with dashed dropzones | M | **Same screen reused per doc type.** Doc-type sections: DL `304:12615`, Aadhaar `304:12857`, Bank `304:13095`, Photo `304:13330`, PAN `304:7827`, RC `317:9716`, Insurance `317:9899`. ~35 frames = upload states (empty / uploaded / error) across 7 doc types |
| A3 | KYC Step 2/3 — Identity & Financial review | `315:16018`, `315:16233` | List of uploaded docs with status badges + edit buttons | M | "I AND F" = Identity AND Financial |
| A4 | KYC Step 3/3 — review / details entry | `315:16056`, `315:16095`, `315:16140` | Editable field rows (40px edit buttons) | M | 3 near-identical variants |
| A5 | KYC Step 3/3 — Legal / T&C | `315:16186` (h=950) | Long-scroll legal/consent screen | M | Taller than viewport |
| A0 | **Pre-KYC entry / registration** (was "A6 B2B Onboarding") | `303:6215`, `303:6234`, `303:6267`, `303:6329`, `303:6391`, `303:6409`, `303:6428`, `303:6467`, `303:6558`, `303:6579`, `358:21090`, `358:21274` | **RESOLVED (Wave-4): these are the rider app's MISSING pre-KYC entry steps** — phone-OTP login, email-OTP login (alt), Complete Profile, Select Home Store. NOT a separate B2B product. Belongs in `src/app/(rider)/`. **12 frames → 5 canonical screens** (A0a phone-login · A0b/A0d OTP-verify [one build, channel-driven] · A0c email-login · A0e profile · A0f store). Frame `303:6506` is NOT part of this cluster — it is a misfiled KYC review screen (see note). See **§1-A6 B2B VERDICT** + §4 A0. | M | Sit **before** A1/A2 in the flow. Canonical entry chain: phone/email-OTP → Complete Profile → Select Home Store → (KYC A2…). Resolves OQ-2. |
| — | *(misfiled)* `303:6506` | `303:6506` | Frame is named "KYC Step 1/3 - I AND F" but renders the **"Identity Verification" doc-review screen** (Step 1 of 3, PAN/DL/Aadhaar/Photo/Bank rows, Upload/Re upload, Verified/Unverified badges, Proceed CTA). = the **A3 / H2 doc-review archetype**, already spec'd. **Build under KYC/Account doc-review (§4 A3/H2), NOT as an entry screen.** Do not double-build. | — | Was wrongly bundled into the 13-frame "B2B" cluster; it is KYC content. |
| A7 | Loader | `304:6871`, `317:9709` | Full-screen loading state | S | Shared loading screen |

---

## §1-A6 B2B VERDICT  (Wave-4 — architecture-locking; resolves OQ-2)

**VERDICT: Option (a) — these are the rider onboarding's MISSING pre-KYC entry / registration steps.**
**Confidence: HIGH** (all 12 frames screenshotted 2026-06-04; identical FreshTerra rider chrome).
**They BELONG in `src/app/(rider)/` — specifically a new `rider/onboarding/*` (or `rider/auth/*`) branch that runs BEFORE the existing `welcome → kyc/*` chain.** They are **NOT** a parallel product for fleet/partner managers (option b), and **NOT** abandoned/junk frames (option c).

### Evidence (frame-by-frame)
The cluster's frames are all named "B2B Onboarding Flow Design" (a misleading author label — "B2B" here means *FreshTerra ⇄ its own delivery riders*, i.e. the gig-rider signup, not a separate B2B customer product). Every frame uses the **exact rider app shell**: 390×852 iPhone frame, iOS status bar, brand-green `#18532F`, **Playfair Display** serif titles (same family as KYC A3/A4 + Account H1), the built **AppBar** nav variant (back ← + help ?), and the built **OtpInput** (6 circular cells, green focus ring) + **StickyCtaBar** + brand pill buttons. There is **zero** evidence of a different audience, viewport, or design language.

| Node | Canonical screen | State captured | Copy (verbatim) |
|---|---|---|---|
| `303:6215` | **A0a — Phone-OTP login** | empty, Send OTP disabled | "Login with phone number" / "A secure OTP will be sent for verification" / `+91` `Enter Mobile Number` / **Send OTP** (disabled) / footer "By continuing, you agree to our **T&Cs** and **Privacy Policy**" |
| `303:6234` | A0a | filled, Send OTP enabled | `+91 98765 43210` / **Send OTP** (brand) |
| `303:6558` | A0a | **dimmed scrim** (loading/sending overlay) | same screen at reduced opacity — a sending/loading state |
| `303:6267` | **A0b — Verify phone OTP** | empty cells, Verify disabled | "We've sent a 6-digit OTP to" / **+91 98765 43210** / 6 empty cells / "Didn't get a code? Resend in 30 seconds" / **Verify** (disabled) |
| `303:6329` | A0b | filled (1-6), Verify enabled, numeric keypad | same + **Verify** (brand) + iOS keypad |
| `303:6579` | **A0c — Email-OTP login (ALT entry)** | dimmed scrim | "Login with email ID" / "A secure OTP will be sent for verification" / input `Vikarm.chopra@gmail.com` / **Send OTP** |
| `358:21090` | **A0d — Verify email OTP** | empty cells, "Resend code" link active | "We've sent a 6-digit OTP to" / **Vikarm.chopra@gmail.com** / 6 empty cells / "Didn't get a code? **Resend code**" / **Verify** (brand) |
| `358:21274` | A0d | filled (1-6) | same + filled cells + keypad shows "FreshTerra 123456" autofill hint |
| `303:6391` | **A0e — Complete Your Profile** | empty, Continue disabled | "Complete Your Profile" / "Just a few more details to get started" / Name `Enter your full name` / "Email Address (Optional)" `your.email@example.com` / **Continue** (disabled) |
| `303:6409` | A0e | filled, Continue enabled | Name `John doe` / `johndoe@mail.com` / **Continue** (brand) |
| `303:6428` | **A0f — Select your home store** | none selected, Continue disabled | "Select your home store" / "Changes require admin access" / search `Search stores by name or area…` / "Nearest" chip / store cards (name + sub-address + "N kms away") / **Continue** (disabled) / footer "This location will be linked to your account permanently" |
| `303:6467` | A0f | one store selected (green-bordered card), Continue enabled | same + **Continue** (brand) |

> `303:6506` ("KYC Step 1/3 - I AND F") is **excluded** from this cluster — it renders the **Identity Verification doc-review screen** (= A3/H2 archetype), already spec'd. Build it there, not as an entry screen.

### Why option (a), not (b) or (c)
- **Not (b) a different audience:** the screens collect a *rider's* phone/email, name, and **home store** ("This location will be linked to your account permanently", "Changes require admin access") — and `303:6428`'s store list ("Mega Mart Koramangala", "Fresh Mart Indiranagar") is the **same store taxonomy** the home/orders screens key off (`storeName: "Fresh Mart"`, B1/H1). "Home store" is a rider concept; the built H1 Account even says "Home store cannot be changed in app." These are the rider's own signup, not a partner-manager console.
- **Not (c) junk:** the frames are fully designed (empty + filled + enabled/disabled + scrim states), use production tokens, and form a coherent linear flow (login → verify → profile → store) that **slots exactly into the gap** between A1 Splash and A2 KYC. The built `welcome/page.tsx` CTA currently jumps straight to `/rider` (home), skipping signup entirely — these frames are precisely the missing middle.

### Architecture lock
- **Location:** `src/app/(rider)/rider/onboarding/*` (new branch), running **A1 Splash → A0 entry chain → A2 KYC**. See §4a-A0 routing.
- **Build verdict:** **BUILDABLE in the rider app.** Canonical inventory, deepened specs, routing, contracts, component + token deltas follow in §4 A0 / §4a-A0 / §4b-A0 / §4d-A0 / §3-A0.
- **Heavy reuse:** A0b/A0d reuse the built **OtpInput** verbatim; all screens reuse AppBar/StatusBar/ScreenScaffold/StickyCtaBar + brand/outline pills + the extended pill `input.tsx`. Genuinely new: a **StoreSelectCard/list** (A0f) and a couple of copy/data contracts. (Details §4d-A0.)

---

### Flow B — Home / Shift  (section `325:12256`, "Homepage")
| # | Screen | Node-id | Purpose | Cx | Notes |
|---|--------|---------|---------|----|-------|
| B1 | Home — State 1: Idle / In Store (GREEN) | `325:11695`, `325:11739` | Shift card, "No orders yet", punch in/out, Start Break, End Shift. Green status banner | M | **Canonical home screen** |
| B2 | Home — State 2: In Store w/ order (YELLOW) | `325:11519`, `325:11563`, `495:16555` | Same layout, yellow banner, shows "Order #12345 · 3 items" | M | Variant of B1 (banner color + order summary) |
| B3 | Home — State 5: Location Unknown (ORANGE) | `325:11651` | Same layout, orange banner | M | Variant of B1 |
| B4 | Home — Upload remaining (KYC pending) | `325:11432`, `325:11476` | Home gated by incomplete KYC, prompt to finish uploads | M | Variant of B1 |
| B5 | Home — Store reassignment | `364:13907` | Home variant showing store reassignment prompt | M | Variant of B1 |

> **Banner state machine (B1–B3):** status banner color + label encodes rider state — GREEN = Active·In store·Idle; YELLOW = Active·In store·with order; ORANGE = location unknown; BLUE (in order flows) = Out for Delivery. One `<StatusBanner variant>` component.

### Flow C — Orders list & Delivery (with OTP)  (section `531:15568`)
| # | Screen | Node-id | Purpose | Cx | Notes |
|---|--------|---------|---------|----|-------|
| C1 | Orders list (Active / Assigned / History tabs) | `531:17590`, `531:17681` ("active") | Tabbed list of order cards with "Start Delivery" CTA, address, time window, map/call icons | L | **Canonical orders list** (Active/Assigned/History) |
| C2 | Order detail / "Out for Delivery" (BLUE) | `531:15569` | Order header (ETA pill), customer name+address, "Call before arriving", Received By: Customer / Someone Else, Reached Gate + Issue With Delivery CTAs | L | **Canonical order detail** |
| C3 | **Item scan / Tracking-ID** ("Design Order Page Flow") | `531:16341` (empty), `531:16437` (scanned), `531:16926`, `531:17404` (this id is actually a C1 *History* list variant, NOT C3) | **NOT an item list / progress steps** (name corrected — Wave 2). Order card + scan-preview box (COD-limit caption) + Tracking-ID input + "Confirm Tracking ID" CTA. Step the rider does after Reached Gate to scan the parcel. | M | empty / scanned (barcode + filled ID + green check) states |
| C4 | Capture (native camera) | `531:17034`, `531:17121` | Full-bleed **native device camera UI** (proof-of-delivery photo) — NOT app chrome. Static mock per user decision (OQ-9). | M | Device surface |
| C5 | Verification Screen (success) | `531:17566` | **Terminal success**: centred green check seal + "Delivered Successfully" + sticky "View Orders" CTA. Shared by C/D/E happy paths. | M | Shared confirmation pattern |
| C6 | Item — Detect OTP (auto) / **OTP error** | `531:18050` (auto-detected), `531:18206` (**ERROR state** — red cells + "Incorrect OTP" toast) | Same screen as C7; `531:18206` is the error variant, not a separate screen. | M | States of C7 |
| C7 | Item — Enter OTP (manual) | `531:18100` | 6-digit OTP entry, "Resend code", Call Support, Confirm OTP | M | **Canonical OTP screen (built)** |
| C8 | Someone Else (recipient) | section `533:29557` → `531:15656` (Customer), `533:29336` (Someone Else), `531:15695` | C2 with extra recipient field — see §4 C8 | M | Variants of C2 |
| C9 | Issue with delivery | section `537:33819` (~19 frames) | **Issue-report screen** (Reason radio list + proof capture) wrapped by C2/C3/C4/C5/C7 duplicates. Canonical issue screen = frame named "Item-Detect OTP" (misnamed) e.g. `1070:10106`. See §4 C9. | L | Mostly duplicates of C2–C7 + 1 canonical issue-report screen + an "options" call-support bottom sheet |

### Flow D — Delivery (without OTP)  (section `587:26694`)
**Mirror of Flow C — verified Wave 2. The *happy path* drops the OTP step; the *Issue* branch still has OTP frames.** Build C generically with `otpRequired` driving whether the OTP screen is inserted between scan/capture and verification. See §4 "Flow D verdict".
| Screen | Node-id | Note |
|--------|---------|------|
| Out for Delivery (BLUE) | `587:26695`, `587:27242`, `587:27281`, `587:27320` | **Pixel-identical to C2** (Received By Customer/Someone Else, Reached Gate + Issue With Delivery). |
| Order page / scan variants | `587:26733`, `587:26752`, `587:26777`, `587:26848` | Same as C3 scan screen. |
| Capture | `587:26806`, `587:26835` | Native camera (= C4). |
| Verification | `587:26923` | "Delivered Successfully" (= C5). |
| Active (orders list) | `587:26935`, `587:27026` | = C1. |
| Someone Else | section `587:27241` | = C8. |
| Issue with delivery | section `587:27360` — **contains Item-Detect OTP + Item-Enter OTP frames** (`587:27403`…`587:27675`) + FilterPanel `587:27721` | = C9 issue-report. Note: OTP screens exist *inside the D Issue sub-flow*, confirming D is not a literal "no-OTP-anywhere" build. |

### Flow E — Return Pickup  (section `587:29210`)
| # | Screen | Node-id | Purpose | Cx |
|---|--------|---------|---------|----|
| E1 | **Return item-selection** order page | `587:31581`, `587:31711`, `587:31845`, `587:31918`, `587:32075`, `332:15658`, `587:32458` | **This is the actual item-list screen** (the brief expected at C3): order card + "Call Support / Store" row + "Select the returned Items" + item cards (thumbnail, name, "Qty: N", "Weight: 500g" chip, green ADD) + "Confirm Selection" CTA. See §4 E1. | L |
| E2 | Assigned (returns list) | `587:31407`, `790:29208` | C1-style list: 3 tabs + return order cards (Order#, two 42px icon buttons, status Badge, address + copy icon) + bottom CTA + tab bar. = C1 variant. | M |
| E3 | Capture / Verification / OTP | `587:29322`, `587:29351`, `587:29364`, `587:29439`, `587:32139`, `587:32164`, `587:32217` | Same capture/OTP/verify patterns as C. | M |
| E4 | Out for Delivery (BLUE) — return | `1070:9972` | = C2/D1 but legend **"Returned By"** (not "Received By") + CTA **"Issue With Pickup"** (not "…Delivery"). See §4 E4. | M |
| E5 | Issue with pickup | section `1070:10063` (canonical `1070:10106`) | = C9 issue-report (Reason radio + proof capture + call-support "options" sheet `1070:10425`). | L |

### Flow F — Pickup (store → out)  (section `587:24178`)
| # | Screen | Node-id | Purpose | Cx |
|---|--------|---------|---------|----|
| F1 | Orders assigned | `531:15739` | "Scan Tracking ID of the Orders": Total/Pending/Picked counters, Tracking ID input, list of orders to pick up each w/ Scan + Capture Image, Complete Pickup CTA | L | **Canonical pickup screen** |
| F2 | Scan code | `531:15829` | Barcode/QR scan screen | M |
| F3 | Captured | `531:15922`, `531:16129` | Post-scan captured state | M |
| F4 | Pickup completed | `531:17162`, `531:17261` | Success/confirmation | S |
| F5 | Capture / Verification / Assigned | `531:17362`, `531:17391`, `531:17554`, `531:17963` | Shared capture/verify/assigned patterns | M |

### Flow G — Help  (section `332:16189`)
| # | Screen | Node-id | Purpose | Cx |
|---|--------|---------|---------|----|
| G1 | Help / Verification panel | `332:16190` | Help / support content panel | M |

### Flow H — Rider's Account  (section `332:19277`)
| # | Screen | Node-id | Purpose | Cx |
|---|--------|---------|---------|----|
| H1 | Rider account / profile | `332:18928` (h=1128, scroll) | Avatar+name+rating+deliveries, phone, Rider ID, "home store cannot be changed" note, Check Documents links, Settings & support (Call Support, T&C, App Version), Logout, bottom tab bar | L | **Canonical profile screen** |
| H2 | Account doc review 1/3 | `332:19026` | Document review (Check Documents → Vehicle & Compliance) | M |
| H3 | Account doc review 2/3 | `332:19070` | Document review (Identity & Financial) | M |

**Screen totals:** ~110 raw frames → **~28 canonical screens** across 8 flows. Many frames are state/data variants (banner color, upload state, OTP detected vs entered, recipient = customer vs someone-else) of a canonical screen — build once, drive by props.

---

## 2. COMPONENT INVENTORY

Verdict legend: **REUSE** existing repo primitive · **EXTEND** existing primitive · **BUILD-NEW**. ⚑ = shared by 2+ screens (must be a shared component).

> **Reality check:** the repo's primitives (`src/components/ui/*`) are shadcn defaults themed for a **neutral desktop dashboard**. They are usable as bases but every one needs the FreshTerra mobile theme (forest-green primary, Manrope, larger touch targets, full-width pill buttons). Treat most as EXTEND, not drop-in REUSE.

### Layout / shell
| Component | Verdict | Maps to | Notes |
|-----------|---------|---------|-------|
| ⚑ Mobile screen scaffold (390 frame, safe areas) | BUILD-NEW | — | Phone viewport wrapper; status bar spacing. Every screen. |
| ⚑ Status bar (iOS) | BUILD-NEW | — | `303:6692` etc. Time + signal/wifi/battery. Static mock or real. Every screen. |
| ⚑ App bar / top nav (back ← + help ?) | BUILD-NEW | — | "Frame 1171278803/4". Used by nearly every screen. |
| ⚑ Bottom tab bar (Home / Orders / Profile) | BUILD-NEW | — | "Building Blocks/navigation". Home, Orders list, Account. |
| ⚑ Sticky bottom CTA bar | BUILD-NEW | — | "Frame 1984080359/79/95" — fixed-bottom primary button container. Nearly every flow screen. |

### Inputs / actions
| Component | Verdict | Maps to | Notes |
|-----------|---------|---------|-------|
| ⚑ Primary pill button (full-width, forest green) | EXTEND | `button.tsx` | Figma uses fully-rounded (`radius-xxl`=999) full-width green buttons (Get Started, Start Delivery, Reached Gate, Confirm OTP, End Shift). Repo button is `rounded-md`, not pill, primary is near-black. Add `pill` + `brand` variants. |
| ⚑ Outline pill button | EXTEND | `button.tsx` | Green outline pills (Start Break, Logout, Issue With Delivery, Scan, Capture Image). |
| ⚑ Disabled CTA | REUSE | `button.tsx` | `disabled:opacity-50` exists; confirm grey style (Save, Confirm Tracking ID disabled). |
| ⚑ Icon button (round, soft bg) | BUILD-NEW | — | Round map-pin / phone icon buttons on order cards (`C2`, `E2`). |
| ⚑ Text input (underline + outlined) | EXTEND | `input.tsx` | Two styles: outlined rounded (Tracking ID, OTP phone) and underline (search). Repo input is bordered box. |
| ⚑ OTP input (6 boxes) | BUILD-NEW | — | `C7`. 6 circular digit cells + numeric keypad illustration. |
| ⚑ Radio group | BUILD-NEW | — | "Received By: Customer / Someone Else" (`C2`). No radio primitive in repo. |
| ⚑ Upload dropzone (dashed + plus) | BUILD-NEW | — | KYC doc upload (`A2`). "JPG, PNG or PDF ≤ 5MB". |
| Checkbox | BUILD-NEW | — | "10 Orders have been Picked Up" (`F1`); legal consent (`A5`). |

### Data display
| Component | Verdict | Maps to | Notes |
|-----------|---------|---------|-------|
| ⚑ Card (white, rounded, subtle border) | EXTEND | `card.tsx` | Used everywhere (shift card, order card, account sections). Confirm radius/shadow vs Figma. |
| ⚑ Status banner (green/yellow/orange/blue) | BUILD-NEW | — | Full-width colored state banner on Home + order detail (`B1–B3`, `C2`). Variant-driven. |
| ⚑ Order card (list item) | BUILD-NEW | — | `C1`/`F1`: order # + items + time-window chip + address + icon buttons + CTA. |
| ⚑ Segmented tabs (Active/Assigned/History; In store/Busy/Returning) | EXTEND | `tabs.tsx` | Figma uses green-filled pill tabs (also matches existing dashboard tab style). |
| ⚑ Status / count badge | EXTEND | `badge.tsx` | "3 Items", "7 Orders", KYC status badges, time-window chips. |
| ⚑ Avatar | REUSE | `avatar.tsx` | Account screen rider photo (`H1`). |
| ⚑ Progress stepper ("Step 1 of 3" bar) | BUILD-NEW | — | KYC top progress bar (`A2`). |
| ⚑ Counter stat tile (Total/Pending/Picked) | BUILD-NEW | — | `F1` three-up counters (echoes dashboard metric tiles — different size). |
| ⚑ List row (label + value + chevron) | BUILD-NEW | — | Account links, doc-check rows (`H1`). |
| ⚑ Empty state | BUILD-NEW | — | "No orders yet / Wait for orders" (`B1`). |
| ⚑ ETA pill (dark) | BUILD-NEW | — | "ETA 3:35 PM" dark rounded chip on order header (`C2`). |
| Rating display (★ + count) | BUILD-NEW | — | "4.8 ★ (124 deliveries)" (`H1`). |
| ⚑ Separator | REUSE | `separator.tsx` | Card section dividers. |

**Counts:** REUSE **4** (disabled button, avatar, separator, + card if unchanged) · EXTEND **6** (primary/outline button, input, card, tabs, badge) · BUILD-NEW **~22** (shell ×5, OTP, radio, dropzone, checkbox, status banner, order card, stepper, counter tile, list row, empty state, ETA pill, icon button, rating, camera/scan surfaces, loader).

---

## 3. TOKEN MAP

Variables pulled via `get_variable_defs` (node `325:11695`). Repo tokens live in `src/app/globals.css` as HSL CSS vars (shadcn neutral theme). **The repo theme is the neutral shadcn default; almost none of the FreshTerra brand values exist yet.**

### Colors
| Figma variable | Hex | Existing repo token? | Action |
|----------------|-----|----------------------|--------|
| `Foundation/Forest green/forest green-500`, `Text Color/text-brand 1` | `#18532F` | ❌ (repo `--primary` = near-black `240 5.9% 10%`) | **GAP** — add `--brand`/`--primary` = forest green. Already hardcoded as `#18532F` in dashboard. |
| `Color/green/green-900` | `#445133` | ❌ | **GAP** — olive-green text accent |
| `surface - olive`, `Color/Brand/Brand-50` | `#E9F0E2` / `#E8EEEA` | ❌ | **GAP** — green status banner / olive surface bg |
| `Foundation/Beige/beige-100` | `#FCFAF5` | ❌ | **GAP** — warm page background |
| `surface - ink` | `#1E1E1C` | ~ `--foreground` (different) | **GAP** — dark surface ink |
| `Text Color/text-primary-black 2`, `Icon Color/icon-black` | `#131927` | ~ `--foreground` | **GAP** — primary text (near-black, blue-tinted) |
| `Text Color/text-secondary-dark-grey` | `#6D717F` | ~ `--muted-foreground` | map to `muted-foreground` (close) |
| `Text Color/text-light-grey` | `#D2D5DB` | ❌ | **GAP** — placeholder/disabled text |
| `Text Color/text-grey`, `Text Color/text-disabled` | `#9EA2AE` | ❌ (repo has `text-light-grey #D2D5DB`, a DIFFERENT lighter grey) | **GAP (KYC, sampled 2026-06-04)** — dropzone/doc-row helper text + disabled `Save`/`Proceed` text + placeholder. Add e.g. `--text-grey #9EA2AE`. Do NOT fold into `text-light-grey`. |
| `Color/green/green-50` | `#F6F9F2` | ❌ | **GAP (KYC, sampled)** — A2/A3/A4 sticky "securely saved" footer note bg. Distinct from `surface-olive #E9F0E2` and `brand-50 #E8EEEA`. |
| `Color/grey/grey-50`, `grey-100`, `grey-400` | `#F9FAFB` / `#F3F4F6` / `#9EA2AE` | ❌ | **GAP (KYC, sampled)** — signature-pad bg (`grey-50`), legal-reader scrollbar track (`grey-100`) + thumb (`grey-400`, == text-grey). |
| `Color/Grey/Grey-200` | `#E5E7EA` | ~ `--border` | map to `border` (close) — also hardcoded `#E5E7EA` in dashboard |
| `Surface Color/icon-white`, white | `#FFFFFF` | `--background`/`--card` | REUSE |
| `Controls/iOS System/.../Neutral/Rest` | `#000000` | — | pure black — use sparingly |
| `Schemes/On Surface`, `M3/sys/light/on-surface` | `#1D1B20` / `#1D1B20` | ~ `--foreground` | M3 leftover — likely unintended (OQ-5) |
| **Status banner — Active·Idle/In-store** (`StatusStrip` `325:14090`) | bg `#FFE7A2` · text `#18532F` · dot `#18532F` | ❌ | **GAP (sampled from design, OQ-4 resolved)** — needs named alias e.g. `--status-banner-warn-bg` (amber). NOTE: lives in frame named "(GREEN)" but the strip is amber. |
| **Status banner — Active·On-Delivery** (`StatusStrip` `365:14095`) | bg `#D6ECC0` · text `#18532F` · dot `#18532F` | ❌ | **GAP (sampled, OQ-4 resolved)** — needs alias e.g. `--status-banner-active-bg` (light green). NOTE: lives in frame named "(YELLOW)" but the strip is light green. |
| **Status banner — Inactive / Location-unknown** (`StatusStrip` `365:14020`; card `325:11653`) | bg `#FFDADA` · text `#18532F` · dot `#18532F` · (alert card bg `#FFCCCC`) | ❌ | **GAP (sampled, OQ-4 resolved)** — needs alias e.g. `--status-banner-error-bg` (red/pink). NOTE: lives in frame named "(ORANGE)" but the strip is red/pink. |
| **Status banner — Out-for-Delivery (BLUE)** | **NOT PRESENT** in `531:15569` / `587:26695` | n/a | **No blue banner exists.** The "OUT FOR DELIVERY (BLUE)" order-detail frames have only an app bar (no `StatusStrip`); the order header card uses `surface-olive #E9F0E2`. ETA pill = dark `surface-ink #1E1E1C` / text `#FEFEFE`. Sticky CTA bar top border = `linen #E4DBC3`. If a BLUE state is required it must be designed/provided — see OQ-4 note. |
| **Time-window chip** (order card `531:17590`, `531:17614`) | bg `surface-olive #E9F0E2` · border `brand-100 #B7CABF` · text `text-brand-1 #18532F` | ~ uses existing `surface-olive`/`brand` family | Olive chip is **already token-backed** (not a gap) — reuse `surface-olive` bg + `brand-100` border + `text-brand-1` text. |
| **Forest (dark green)** — C5 success title (`531:17569`) | `#0B492B` | ❌ (distinct from brand-500 `#18532F`) | **GAP (Wave-2, sampled)** — the "Delivered Successfully" heading uses a DARKER green than brand. Add e.g. `--forest-dark #0B492B`. Used by all verification-success titles. |
| **Neutral badge** — "N Items"/"7 Orders" pill (C3/C6/E1, `253:3577`) | bg `#EBEBEB` · text `#242424` (or `#616161`) | ~ matches A3 "Unverified" neutral badge | **Already mapped** to `badge.tsx variant="neutral"` (A3 sampled it). Not a new gap — reuse. |
| **OTP error red** — C6 error (`531:18206`) | OTP cell border red + toast text red on light-red pill bg | ❌ | **GAP (Wave-2, sampled — exact hex not pulled; visually a standard error red ~`#E5484D`/bg `#FDE7E7`)** — add `--error`/`--error-bg` aliases for the OTP error + Toast error variant. Confirm exact hex via `get_variable_defs` on `531:18206` before build. |
| **ADD button border** — E1 item ADD (`587:31619`) | bg `brand-500 #18532F` · border `#555` 0.866px · text `beige-100 #FCFAF5` | ~ brand + beige already tokened | Minor: the `#555` hairline border is decorative; reuse brand bg/beige text, treat the border as optional or token `--add-btn-border`. |
| **Verified badge green** — H2/H3 "Verified" status badge (`332:19026`, badge `253:3574`) | bg `#107c10` · text white (Manrope SemiBold 10) | ❌ (distinct from brand `#18532F` AND from Forest `#0B492B`) | **GAP (Wave-3, sampled)** — the account/KYC doc-review "Verified" badge is a THIRD green (Microsoft-Fluent `#107c10`). Add `--badge-success #107c10` and a `badge.tsx variant="success"`. NOT the brand green. |
| **F1 counter numbers / pickup-success usage** — F1 Total/Pending/Picked values (`531:15755`) | `#0B492B` (Forest) | reuses the `--forest-dark` gap above | **Wave-3 confirmation:** F1's counter-strip numbers reuse the **same Forest `#0B492B`** added for C5. Not a new color; flag that `--forest-dark` is used by BOTH success titles AND pickup counters. |
| **F1 scan-preview empty bg** — F1 preview box (`531:15764`) | `grey-50 #F9FAFB` + `grey-200` border | already tokened (`grey-50`) | **Wave-3:** F1 empty preview uses `grey-50` (NOT the C3 `#6D6D6D` mid-grey). Make `ScanPreview`'s empty bg a prop; both values already token-backed. |

### Typography — **Manrope** (NOT in repo)
Repo uses `--font-geist-sans`. Figma uses **Manrope** throughout. **GAP** — Manrope must be added (next/font) and a `--font-manrope` token created.
| Figma style | Spec | Repo? |
|-------------|------|-------|
| `H5 manrope` | Manrope Bold 20 / lh 1.3 | ❌ add |
| `Body 3 bold` | Manrope Bold 14 / lh 16 | ❌ |
| `Body 2` | Manrope Regular 16 / lh 1.5 / ls 0.2 | ❌ |
| `Label` | Manrope Regular 14 / lh 1.5 | ❌ |
| `Caption 2` | Manrope Medium 12 / lh 1.5 | ❌ |
| `H4` — **Playfair Display SemiBold 28** / lh 1 | **SECOND family** | ❌ | **GAP (KYC, sampled 2026-06-04)** — A3 "Vehicle Verification" + A4 "Legal Documentation" screen titles use **Playfair Display**, not Manrope. Must add a second next/font (`--font-playfair`) before those screens. Only known use so far is KYC review/details H titles. |

### Spacing (Numeric System) — map to Tailwind scale
| Figma | px | Tailwind |
|-------|----|----|
| `spacing-xs` | 4 | `1` |
| `spacing-sm` | 8 | `2` |
| `spacing-md` | 10 | `2.5` |
| `Padding/mweb` | 16 | `4` (standard screen gutter) |
| `spacing-xl` | 24 | `6` |
> No custom token needed — Tailwind's 4px scale covers all. Use the scale, not arbitrary `[16px]` values (existing dashboard uses arbitrary px everywhere — do **not** copy that habit; see OQ-6).

### Radii
| Figma | value | Repo? |
|-------|-------|-------|
| `Corner radius/radius-xxl` | 999 (pill) | ❌ — add `--radius-full` alias / use `rounded-full`. Pills are the dominant button shape. |
| card radius (observed ~12px) | 12 | ~ `--radius-xl` (calc(0.5rem+4px)=12px) ✓ |
| inner radius (observed ~6–8px) | 6–8 | `--radius`/`--radius-md` ✓ |

**Token-gap summary:** **~12 color gaps** (forest-green primary, green-900, olive/brand-50 surface, beige-100, ink, primary text, light-grey, + 3 banner status colors yellow/orange/blue not in vars) + **typography gap (Manrope family + 5 text styles)** + **radius-full alias**. All new aliases go in `globals.css` `:root` (and `@theme inline`) as named, commented gaps — never hardcode hex in components.

---

## 4. PER-SCREEN SPECS (canonical screens)

> Layout convention for ALL screens unless noted: 390px wide column · white background · **Status bar** (top, ~50px) → **App bar** (back ←, optional help ?) → scrollable content (16px gutter) → optional **sticky bottom CTA bar** and/or **bottom tab bar**.

### A1 — Splash / Get Started  (`303:6678`)
- **Regions:** top ~55% = full-bleed photo of fresh produce in a tote; bottom card (white) = FreshTerra wordmark logo (green script) → H "Deliver happiness" → sub "Sign in to access your tasks" → primary pill **Get Started** (full width).
- **Components:** screen scaffold, primary pill button.
- **Data:** none. **States:** default only shown.

> **KYC verified against Figma (Wave-1 deepening, 2026-06-04).** Several §1/§4 names were guesses that the design contradicts — corrected inline below. Most load-bearing: the "I AND F" frame names are **misleading** (they appear on Vehicle and Legal screens too); the stepper title is **"Step N of 3"** plain text + a 3-segment line bar (matches existing `ProgressStepper`); review/details screen H1 titles use **Playfair Display SemiBold 28** (a SECOND font family — see §3 gap), NOT Manrope. The A2 app bar uses the **nav** variant with a hidden/`opacity-0` title and a help "?" on the right (back arrow is present but the demo file leaves the centre title invisible).

### A2 — KYC Step 1/3: Upload document  (`304:12616` DL empty · sampled states below)
**Stepper:** Step 1 of 3 (segment 1 green). **App bar:** nav variant — back ←, no visible title, help "?" right.
**Regions, in order:**
1. App bar (← / "?").
2. **ProgressStepper** — "Step 1 of 3", 3-segment bar (sticky under app bar in the frame; `current=1 total=3`).
3. **Heading** (Manrope Bold 20 / `H5 manrope`): `"Enter your Driving licence"` (per-doc copy — see table below).
4. **UploadDropzone** ×2 stacked, gap 24px:
   - Label above each (Manrope Regular 14, color `text-grey #9EA2AE`): `"Driving Licence (Front)"`, `"Driving Licence (Back)"`.
   - Dashed box `h-206`, `rounded-12`, 1px dashed border `grey-200 #E5E7EA`, centred 36px round grey `+` tile, helper (Manrope Regular 12, center, `#A0ABA1`): `"JPG, PNG or PDF file size no more than 5 MB"`.
5. **Text input** (extended `input.tsx`, pill `rounded-full`, 1.5px border `grey-200`): label `"Driving Licence Number"`, placeholder `"XXXXX-XXXX-XXXXXXX"` (placeholder color `text-light-grey #D2D5DB`). Per-doc the label + placeholder change (PAN → label "PAN Card"/input placeholder `"ABCDE1234F"`).
6. **StickyCtaBar**: primary pill **`Save`** — **disabled** (bg `#E5E7EA`, text `text-disabled #9EA2AE`) until required uploads present; below it a footer note strip (bg `green-50 #F6F9F2`, top border `brand-50 #E8EEEA`, Manrope Medium 12, text `text-primary #131927`, centered): `"Your information is securely saved as you continue"`.

**States (all sampled from the DL section `304:12615` + PAN `304:7827`):**
- **Empty** (`304:12616`): dropzones show `+` + helper, input placeholder, `Save` disabled. (shown)
- **Upload picker bottom sheet** (`495:17177`): title `"Upload Documents"` + close ✕; three rows with leading icons — `"Use Camera"`, `"Upload from Gallery"`, `"Upload from Files"`. Opens on tapping a dropzone. (NEW pattern not in §1.)
- **Verifying (inline loader)** (`304:12852` DL / `304:8004` PAN): a centred spinner + caption `"Verifying your Driving licence…"` / `"Verifying your PAN details…"`. Distinct from the full-screen A7 loader.
- **Uploaded** (`304:12708` DL / `304:7892` PAN): dropzones replaced by **image thumbnails**; input now filled (e.g. DL `"HR20H-2424-0121234"`, PAN `"ABCDE1234F"`); `Save` enabled (brand pill); success toast (small pill near bottom) `"Driving licence verified successfully"` / `"PAN verified successfully"`.
- **Uploaded · re-upload affordance** (`304:12741` DL / `304:7919` PAN): thumbnail with a centred **"Re-Upload"** overlay (edit icon + label) for replacing a captured image.
- **Error / rejected / too-large:** **NOT explicitly designed.** The only error-flavoured artifact is the toast frame literally named `"Couldn't save instructions.Please try again."` (its visible text is the SUCCESS copy, so the error variant is unfinished). Validation/rejection UI must be defined → **OQ-3** (now has this evidence). PROPOSED: reuse the toast slot for an error message + a red helper line under the dropzone/input.

**Per-doc copy table** (drives `/kyc/[docType]`; sampled DL + PAN, others PROPOSED from §1 + label patterns — confirm copy):
| docType slug | Heading | Upload labels | Number field label / placeholder |
|---|---|---|---|
| `driving-licence` | Enter your Driving licence | Driving Licence (Front) / (Back) | Driving Licence Number / `XXXXX-XXXX-XXXXXXX` |
| `pan` | Enter your PAN Details | PAN Card (single) | PAN Card (label) / `ABCDE1234F` |
| `aadhaar` | Enter your Aadhaar *(PROPOSED)* | Aadhaar (Front) / (Back) *(PROPOSED)* | Aadhaar Number *(PROPOSED)* |
| `bank` | Bank details *(PROPOSED)* | *(PROPOSED — passbook/cheque)* | Account/IFSC *(PROPOSED)* |
| `photo` | Photo *(PROPOSED)* | Photo (single) *(PROPOSED)* | none *(PROPOSED)* |
| `rc` | Registration Certificate *(PROPOSED)* | RC (Front) / (Back) *(PROPOSED)* | RC Number *(PROPOSED)* |
| `insurance` | Vehicle Insurance *(PROPOSED)* | Insurance (single) *(PROPOSED)* | Policy Number *(PROPOSED)* |

> Doc-type sections to re-fetch when building the remaining 5: Aadhaar `304:12857`, Bank `304:13095`, Photo `304:13330`, RC `317:9716`, Insurance `317:9899`. The DL + PAN sections above are fully sampled.

- **Components:** ScreenScaffold, StatusBar, AppBar (nav), **ProgressStepper** (REUSE), **UploadDropzone** (BUILD-NEW), Text input (extend `input.tsx`), StickyCtaBar, primary pill button (disabled + enabled), upload bottom-sheet (NEW — see §4d note), inline spinner, toast.
- **Data:** `KycDocUpload` (front/back/status), per-doc `numberLabel`/`numberPlaceholder`/`numberValue`, `maxSizeMB = 5`, accepted = `JPG, PNG, PDF`.

### A3 — KYC review (doc-checklist)  (`315:16018`, `315:16233`)
> **Name correction:** these are titled **"Vehicle Verification"**, not "Identity & Financial review". The §1 "I AND F" label is the Figma frame name and is NOT the on-screen copy. `315:16018` and `315:16233` are near-duplicate variants (RC + Vehicle Insurance, row order swapped) → build **one** screen driven by a `KycReviewRow[]`. Stepper says **Step 2 of 3**.
- **Regions, in order:**
  1. App bar (nav: ← / "?").
  2. ProgressStepper "Step 2 of 3" (`current=2`).
  3. **Title block** (centered): H (Playfair Display SemiBold 28) `"Vehicle Verification"`; sub (Manrope Regular 16, `text-primary #131927`) `"Finish these steps within 7 days to continue"`.
  4. **Review rows** — white `card.tsx`, `rounded-12`, 1px `grey-200` border, 16px pad. Each row:
     - Left column: row title (Manrope Medium 16, black) e.g. `"Registration Certificate (RC)"`, `"Vehicle Insurance"`; description (Manrope Regular 10, `text-grey #9EA2AE`) e.g. `"Vehicle ownership proof"`, `"Commercial/delivery use coverage"`.
     - Right: **outline pill** `Upload` (89×29, 1.5px `brand-500 #18532F` border, brand text, Manrope Bold 12) — extend `button.tsx` outline/brand variant at small size.
     - Below: a status **Badge** — sampled value `"Unverified"` on a neutral grey pill (`#EBEBEB`/`#616161`). Maps to `badge.tsx variant="neutral"`. Other statuses (Verified/Pending/Rejected) PROPOSED → drive by `KycReviewRow.status`.
  5. **StickyCtaBar**: primary pill **`Proceed`** (disabled until rows complete) + same secure-save footer note.
- **States:** all rows Unverified (shown) · mixed verified/unverified (PROPOSED via badge variant) · error (none designed → OQ-3).
- **Components:** ScreenScaffold, AppBar (nav), ProgressStepper, title block (Playfair H4), Card, **outline pill button (sm)**, **Badge** (`neutral`), StickyCtaBar.
- **Data:** `KycReviewRow[]` `{docType, title, description, status, uploadHref}`.

### A4 — KYC Step 3/3: Legal Documentation  (`315:16056`, `315:16095`; variant `315:16140`)
> **Name correction:** titled **"Legal Documentation"** (NOT "details entry / editable field rows"). There are **no editable field rows and no 40px *edit* buttons** — the 40px controls are **view (eye)** icon-buttons that open the legal reader (A5). Stepper **Step 3 of 3**.
- **Regions, in order:**
  1. App bar (nav: ← / "?").
  2. ProgressStepper "Step 3 of 3" (`current=3`).
  3. **Title block** (centered): H (Playfair SemiBold 28) `"Legal Documentation"`; sub (Manrope Regular 16) `"Complete these to start working today"`.
  4. Section label (Manrope Bold 14, black): `"Required"`.
  5. **Legal-doc rows** — white `card.tsx`, `rounded-12`, `grey-200` border, 16px pad. Each: title (Manrope Medium 16) + description (Manrope Regular 10, `text-grey`), and a trailing **view icon-button** (`IconButton`, ~38–40px, eye glyph) opening A5. Sampled rows:
     - `"Service Level Agreement (SLA)"` — `"Delivery timelines, payouts, RTO handling"`
     - `"Code of Conduct"` — `"Customer interaction, grooming, branding"`
     - `"Individual Contract"` — `"Protecting customer PII"`
  6. **Digital signature pad** — box `rounded-6`, bg `grey-50 #F9FAFB`, 1px `grey-200` border, `h-168`; label (Manrope Medium 12, black) `"Digital signature"`; centred CTA (Manrope Bold 14, brand `#18532F`) `"Tap to sign"`. Variant `315:16095` shows the signed state with edit/clear icon controls (two stacked 36px icon buttons top-right).
  7. **StickyCtaBar**: primary pill **`Proceed`** (disabled until all docs viewed/accepted AND signed) + secure-save footer note.
- **States:** unsigned (shown, Proceed disabled) · signed (`315:16095`, edit/clear controls, Proceed enabled) · doc-accepted reflected by A5 return. No error state designed → OQ-3.
- **Components:** ScreenScaffold, AppBar (nav), ProgressStepper, title block (Playfair H4), Card, **IconButton** (eye, REUSE), **SignaturePad** (BUILD-NEW — see §4d), StickyCtaBar.
- **Data:** `KycLegalDoc[]` `{key, title, description, accepted, bodyHref}` + `signature: {dataUrl|null, signedAt|null}`.

### A5 — Legal document reader (consent overlay)  (`315:16186`, h=950)
> Full-height reader opened from A4's view (eye) icon. App bar (← / "?") only — **no stepper** (it is a modal/overlay over A4, not a stepper step). Long-scroll body with a visible right-edge scrollbar.
- **Regions, in order:**
  1. App bar (nav: ← / "?").
  2. **Doc title** (Manrope Bold 20 / `H5 manrope`): `"Service Level Agreement (SLA)"` (varies by which doc was opened).
  3. **Scrolling body** — repeated `{section heading (Manrope Bold 14, black)} + {paragraph (Manrope Regular 14, text-grey)}`. Sampled real copy:
     - `"Section 1: Delivery Timelines"` — `"You agree to complete deliveries within the estimated time window provided by the FreshTerra system. Late deliveries may affect your eligibility for incentives."`
     - `"Section 2: Payout Structure"` — `"Payouts are calculated based on:"` + bullets `"• Base fare per order"`, `"• Distance traveled (per km)"`, `"• Peak hour multipliers"`, `"• Customer tips (100% passed to you)"`, then `"Payments are processed weekly every Monday."`
     - `"Section 3: RTO (Return to Origin)"` — `"If delivery cannot be completed, you must return the order to the store within the same shift. RTO orders will not be counted as completed deliveries."` (repeated several times as placeholder/lorem — treat body as data-driven rich text, not hardcoded).
     - Custom scrollbar: track `grey-100 #F3F4F6`, thumb `grey-400 #9EA2AE`.
  4. **Bottom dual buttons** (side-by-side, ~165px each — NOT the stacked StickyCtaBar): primary pill **`Accept`** (brand `#18532F`, text `beige-100 #FCFAF5`) + outline pill **`Cancel`** (1.5px brand border, brand text). Accepting sets the originating `KycLegalDoc.accepted = true` and returns to A4.
- **States:** default (shown). No error state.
- **Components:** ScreenScaffold, AppBar (nav), scrolling rich-text body, side-by-side primary + outline pills (a horizontal CTA row — note `StickyCtaBar` currently stacks vertically; either add a `direction="row"` option or place the pair inside it as a flex-row child — see §4d).
- **Data:** `KycLegalDoc` body (sections[]); on Accept → consent boolean for that doc.

### A7 — Loader (full-screen)  (`304:6871`, dup `317:9709`)
- **Regions:** white full-bleed screen; a single centred 44px **spinner** (`SpinnerBase`, brand-green arc on a light grey ring). No text, no chrome. Positioned ~mid-screen (`top-407`). Transient route-transition / submission loader used across KYC and other flows.
- **Note:** distinct from the A2 *inline* "Verifying…" spinner (which has a caption and sits in-content). A7 is the chromeless interstitial.
- **Components:** ScreenScaffold (no app bar), **Spinner** (BUILD-NEW — see §4d). **Data:** none.

---

### A0 — PRE-KYC ENTRY / REGISTRATION  (Wave-4; was "A6 B2B" — see §1-A6 VERDICT)

> 5 canonical screens (A0a–A0f; A0a/A0b phone + A0c/A0d email are the two login tracks, A0e profile, A0f store). All 390px wide, white bg, **StatusBar → AppBar (nav: back ← + help ?) → centered content (16px gutter) → StickyCtaBar**. Titles are **Playfair Display SemiBold 28** (the KYC/Account H4 family — already a §3 dependency; NO new font). Body = Manrope. All reuse the built shell + brand/outline pills + the extended pill `input.tsx`; the two OTP screens reuse the built **OtpInput** verbatim.

#### A0a — Login with phone number  (`303:6215` empty · `303:6234` filled · `303:6558` sending-scrim)
- **Regions, in order:** StatusBar → AppBar (← / "?") → centered block: **FreshTerra wordmark** (green script) → H (Playfair SemiBold 28) `"Login with phone number"` → sub (Manrope Regular ~14, grey) `"A secure OTP will be sent for verification"` → **phone input** (pill `rounded-full`, 1.5px `grey-200` border): leading static `"+91"` + divider + field (placeholder `"Enter Mobile Number"`, color `text-light-grey #D2D5DB`) → **StickyCtaBar** primary pill **`Send OTP`** (disabled `grey-200`/`text-disabled` until a valid number) → **footer consent note** (Manrope Regular 12, centered, `text-grey`): `"By continuing, you agree to our `**`T&Cs`**` and `**`Privacy Policy`**`"` (the two terms bolded/linked).
- **States:** empty (`303:6215`, Send OTP disabled) · filled `+91 98765 43210` (`303:6234`, enabled) · **sending scrim** (`303:6558` — whole screen dimmed under a transient overlay; pairs with A7 Spinner). No error state designed (invalid number / send-failed) → **OQ-2a**.
- **Components:** ScreenScaffold, StatusBar, AppBar(nav), wordmark, **PhoneInput** (EXTEND `input.tsx` — add leading `+91` country affordance), StickyCtaBar, primary pill (disabled+enabled), footer consent note (small inline). **Data:** `phone: string`, `consentAcknowledged` (implicit on Send).

#### A0b — Verify phone OTP  (`303:6267` empty · `303:6329` filled+keypad)
- **Regions:** StatusBar → AppBar (← / "?") → centered: sub (Manrope Regular ~14, grey) `"We've sent a 6-digit OTP to"` → number (Manrope Bold ~16, black) **`+91 98765 43210`** → **OtpInput** (6 circular cells, current cell green ring — the BUILT component) → "Didn't get a code? **Resend in 30 seconds**" (countdown → becomes green **`Resend code`** link when elapsed; cf. A0d which shows the elapsed `Resend code` state) → **StickyCtaBar** primary pill **`Verify`** (disabled until 6 digits) → iOS numeric keypad (mock, in filled frame).
- **States:** empty (`303:6267`, Verify disabled, countdown running) · filled 1-6 (`303:6329`, enabled, keypad). **Error/incorrect-OTP state NOT designed** here — but the built **OtpInput already has the `error` prop** (added for C6) + the built **Toast** error variant: reuse `"Incorrect OTP…"` pattern → **OQ-2a**.
- **Components:** (all built) ScreenScaffold, StatusBar, AppBar(nav), **OtpInput** (REUSE), Resend countdown/link, StickyCtaBar, primary pill, keypad mock. **Data:** `maskedTarget: "+91 98765 43210"`, `otp`, `resendInSeconds`, `error?`.

#### A0c — Login with email ID (ALT entry)  (`303:6579`, sending-scrim)
- **DIFF vs A0a:** title `"Login with email ID"`; same sub `"A secure OTP will be sent for verification"`; the input is a **single email field** (no `+91` affordance) — placeholder/value `your.email@example.com` (sampled value `Vikarm.chopra@gmail.com`); same `Send OTP` pill. This is an **alternate login channel** (phone OR email). Whether both are offered, or one is a fallback, and how the user switches between them, is **not shown** (no visible "use email instead" toggle in the sampled frames) → **OQ-2b**.
- **Components:** = A0a but PhoneInput → plain pill email `input.tsx`. **Data:** `email: string`, `channel: "phone" | "email"`.

#### A0d — Verify email OTP  (`358:21090` empty · `358:21274` filled)
- **DIFF vs A0b:** target line shows the **email** (`Vikarm.chopra@gmail.com`) not the phone; the resend control shows the **elapsed state** `"Didn't get a code? `**`Resend code`**`"` (green link active) rather than the countdown. Otherwise identical: 6-cell **OtpInput**, **`Verify`** pill, keypad (autofill hint "FreshTerra 123456" in `358:21274`). Same component set as A0b.
- **Components / Data:** = A0b, `maskedTarget` = email. **Verdict:** A0b + A0d are **ONE screen** param'd by `channel`/`maskedTarget` — build once.

#### A0e — Complete Your Profile  (`303:6391` empty · `303:6409` filled)
- **Regions:** StatusBar → AppBar (← / "?") → centered: wordmark → H (Playfair SemiBold 28) `"Complete Your Profile"` → sub `"Just a few more details to get started"` → **Name** field (label `"Name"` above, pill input, placeholder `"Enter your full name"`, sampled value `"John doe"`) → **Email** field (label `"Email Address (Optional)"`, placeholder `"your.email@example.com"`, sampled `"johndoe@mail.com"`) → **StickyCtaBar** primary pill **`Continue`** (disabled until Name present; email optional). (When the user logged in via email, the email field likely pre-fills / is hidden — not shown → OQ-2b.)
- **States:** empty (Continue disabled) · filled (enabled). No validation-error state designed → OQ-2a.
- **Components:** ScreenScaffold, StatusBar, AppBar(nav), wordmark, **labelled pill text input ×2** (EXTEND `input.tsx` — same as KYC A2 number field), StickyCtaBar. **Data:** `name: string`, `email?: string`.

#### A0f — Select your home store  (`303:6428` none selected · `303:6467` selected)
- **Regions:** StatusBar → AppBar (← / "?") → H (Playfair SemiBold 28) `"Select your home store"` → sub `"Changes require admin access"` → **search input** (pill, leading magnifier, placeholder `"Search stores by name or area…"`) → **"Nearest"** section chip (neutral/olive small pill) → **store list**: white `card.tsx` rows (`rounded-12`, `grey-200` border), each: store name (Manrope Medium ~16, black) over sub-address (Manrope Regular ~10/12, `text-grey`) on the left; **distance** (Manrope Regular ~12, brand/grey) e.g. `"2.1 kms away"` right-aligned. **Selected** row (`303:6467`) = green border / olive tint highlight. Sampled stores: `"Mega Mart Koramangala"` (Near Sony World, Bangalore – 560001 · 2.1 kms away), `"Fresh Mart Indiranagar"` (4.7 kms), `"Green Valley Market"` (3.4 kms), `"Urban Fresh Hub"` (4.0 kms) → **StickyCtaBar** primary pill **`Continue`** (disabled until a store is selected) + **footer note** (Manrope Regular 12, centered, grey): `"This location will be linked to your account permanently"`.
- **States:** none selected (`303:6428`, Continue disabled) · one selected (`303:6467`, green-highlighted card, enabled). Empty-search-results / no-stores-nearby states NOT designed → OQ-2a.
- **Components:** ScreenScaffold, StatusBar, AppBar(nav), Playfair title block, **search input** (EXTEND `input.tsx` — leading-icon slot), **section chip** (REUSE Badge neutral/olive), **StoreSelectCard** (BUILD-NEW — see §4d-A0; selectable card: name+address+distance, selected highlight), StickyCtaBar, footer note. **Data:** `StoreOption[]` + `selectedStoreId`.

### 4b-A0. PRE-KYC ENTRY DATA CONTRACTS  (extend `src/types/rider.ts`)
Match existing conventions (string-union types, comment-per-field, `?` for state-dependent). None exist yet.
```ts
// ─── Flow A0 — Pre-KYC entry / registration ──────────────────────────────────────
/** Which channel the rider used to log in (A0a phone vs A0c email). */
export type AuthChannel = "phone" | "email";

/** A0a/A0c login form + A0b/A0d verify target. */
export interface RiderAuthSession {
  channel:        AuthChannel;
  phone?:         string;   // "+91 98765 43210"  (channel="phone")
  email?:         string;   // "vikarm.chopra@gmail.com" (channel="email")
  maskedTarget:   string;   // line shown on A0b/A0d "We've sent a 6-digit OTP to …"
  resendInSeconds: number;  // 30 → 0 (A0b countdown → A0d "Resend code")
  otp?:           string;   // 6-digit entry
  error?:         string | null; // incorrect-OTP / send-failed (NOT designed → OQ-2a)
}

/** A0e Complete Your Profile. */
export interface RiderProfileDraft {
  name:   string;          // "John doe" (required → Continue enablement)
  email?: string | null;   // optional; prefilled when channel="email"
}

/** A0f store-select option. GET /api/rider/onboarding/stores?near=… → StoreOption[]. */
export interface StoreOption {
  id:          string;
  name:        string;     // "Mega Mart Koramangala"
  address:     string;     // "Near Sony World, Bangalore – 560001"
  distanceKm:  number;     // 2.1 → "2.1 kms away"
  nearest?:    boolean;    // groups under the "Nearest" section chip
}
/** A0f selection state. */
export interface HomeStoreSelection {
  options:        StoreOption[];
  selectedId:     string | null; // null → Continue disabled
  query:          string;        // search box
}
```
> Note `RiderProfileDraft` is the *onboarding draft*; it graduates into the existing `RiderProfile` (rider.ts, used by H1) once KYC completes. `StoreOption.name` must match the `storeName` taxonomy used by B1/H1 ("Fresh Mart" etc.).

### 4d-A0. PRE-KYC ENTRY COMPONENT VERDICTS  (vs the built shared set)
| Component | Status | Lives in | Notes |
|---|---|---|---|
| **OtpInput** (A0b/A0d) | **REUSE** | `src/components/rider/otp-input.tsx` | 6-cell entry already built (C7) incl. `error` prop. A0b/A0d use it verbatim. **Zero new OTP work.** |
| **PhoneInput** (A0a `+91` affordance) | **EXTEND** `input.tsx` | `src/components/ui/input.tsx` | Add a leading static country-code slot (`+91` + divider) to the pill input. Or compose with a leading-addon wrapper. |
| Email / Name / Search pill inputs | **REUSE/EXTEND** `input.tsx` | `src/components/ui/input.tsx` | A0c/A0e/A0f reuse the **same pill input** already extended for KYC A2 (label-above, `rounded-full`, 1.5px `grey-200`). A0f search adds a leading magnifier icon (leading-icon slot — same slot pattern as C3's trailing-check). |
| **Resend countdown / link** (A0b/A0d) | **BUILD-NEW (tiny)** | inline or `src/components/rider/resend-timer.tsx` | "Resend in 30 seconds" countdown → green `Resend code` link when elapsed. Small; may inline into the OTP screen. |
| **StoreSelectCard + list** (A0f) | **BUILD-NEW** | `src/components/rider/store-select-card.tsx` | Selectable card: name + sub-address + right-aligned distance; selected = green border/olive tint. Single-select list with a "Nearest" section chip. Only genuinely new composite in A0. |
| Wordmark / consent footer / "linked permanently" footer | **REUSE** | — | Wordmark = the same text/SVG used on A1 welcome. Footer notes = small inline `text-grey` Manrope 12 lines (the consent line bolds T&Cs / Privacy Policy as links). |
| AppBar(nav) / StatusBar / ScreenScaffold / StickyCtaBar / brand+outline pills | **REUSE** | shell + `button.tsx` | All built. A0 adds no shell work. |

> **NO new fonts.** Playfair Display (titles) + Manrope (body) are both already §3 dependencies (KYC/Account). A0 introduces no third family.

### 3-A0. PRE-KYC ENTRY TOKEN GAPS
- **No NEW color tokens** required beyond the existing gaps. A0 uses: brand `#18532F` (pills, links, selected highlight), `text-light-grey #D2D5DB` (placeholders), `text-grey #9EA2AE` (sub/footer text), `grey-200 #E5E7EA` (borders, disabled CTA), `surface-olive`/`brand-50` (selected store tint, "Nearest" chip) — all already in the §3 gap list or token-backed.
- **Reuses the disabled-CTA convention** (`grey-200` bg / `text-disabled #9EA2AE`) already spec'd for KYC A2 `Save`.
- **Open token check:** the A0f selected-store highlight (green border + tint) — confirm exact border/fill hex via `get_variable_defs` on `303:6467` before build (visually brand `#18532F` border + `surface-olive`/`brand-50` fill; not separately sampled) → minor, folded into OQ-2a.

## 4a-A0. PRE-KYC ENTRY ROUTING  (Wave-4 — PROPOSED; sits BEFORE the KYC chain)

> Architecture-locking: A0 is a new branch that runs **between** A1 Splash and A2 KYC. Today `welcome/page.tsx`'s Get Started links straight to `/rider` (home) — that link must be **re-pointed** at the A0 entry so signup is no longer skipped (the only edit to a built screen this implies; spec-level note, not a code change here).

```
src/app/(rider)/rider/
  welcome/page.tsx               A1 Splash / Get Started (EXISTS) — Get Started → /rider/onboarding/login (was → /rider)
  onboarding/                    NEW pre-KYC branch
    layout.tsx                   shared shell/back-stack for the entry chain (PROPOSED)
    login/page.tsx               A0a phone-OTP login  (+ A0c email via ?channel=email or a toggle → OQ-2b)
    verify/page.tsx              A0b/A0d OTP verify — ONE screen, channel-driven (phone|email)        (PROPOSED)
    profile/page.tsx             A0e Complete Your Profile (name + optional email)                    (PROPOSED)
    store/page.tsx               A0f Select your home store                                           (PROPOSED)
```

**PROPOSED happy path:**
`welcome (A1) → /onboarding/login (A0a, phone) → /onboarding/verify (A0b) → /onboarding/profile (A0e) → /onboarding/store (A0f) → /rider/kyc/driving-licence (A2, Step 1/3 of KYC) → … → home`.
- **Email track:** `/onboarding/login?channel=email` (A0c) → `/onboarding/verify?channel=email` (A0d) → rejoins at A0e. Whether phone & email are both offered, mutually exclusive, or one is a fallback — and the switch UI — is undesigned → **OQ-2b**.
- **A7 Spinner** covers the A0a/A0c "sending OTP" scrim (`303:6558`/`303:6579`) and route transitions — not a route.
- **Resume / already-registered:** if a returning rider re-opens the app, where A0 short-circuits to (home vs KYC-resume) is undesigned → OQ-2a.

> Naming: `onboarding/` chosen over `auth/` because the chain is signup+profile+store, not pure auth; either is acceptable — supervisor decision.

## 4a. KYC ROUTING MAP  (PROPOSED — confirm with supervisor)

Proposed route tree under the existing rider group `src/app/(rider)/rider/`. All marked **PROPOSED** unless a Figma flow arrow proves the transition (the file shows screens, not wired navigation, so transitions are inferred).

```
src/app/(rider)/rider/
  welcome/page.tsx                 A1 Splash / Get Started        (EXISTS)
  kyc/
    layout.tsx                     KYC group: ProgressStepper context + secure-save footer (PROPOSED)
    [docType]/page.tsx             A2 upload — 1 route, 7 docType slugs (see table below)
    review/page.tsx                A3 "Vehicle Verification" doc-checklist (Step 2/3)
    legal/page.tsx                 A4 "Legal Documentation" (Step 3/3) — doc list + signature pad
    legal/[docKey]/page.tsx        A5 legal reader/consent overlay (SLA / Code of Conduct / Individual Contract)
    loader → NOT a route. Use A7 <Spinner> as a loading.tsx / transient overlay component, not a page.
```

**docType slugs (A2):** `driving-licence` · `pan` · `aadhaar` · `bank` · `photo` · `rc` · `insurance`. (7 — matches §1-A2 doc-type sections.)

**Review routes — DECISION:** the design has only ONE review-screen archetype ("Vehicle Verification"), rendered twice as near-dup variants. PROPOSED: a **single** `/kyc/review` route driven by `KycReviewRow[]`, NOT separate `/review-identity` + `/review-financial`. If product later needs distinct Identity vs Financial vs Vehicle review groupings, add a `?group=` param or `/kyc/review/[group]` — but nothing in the sampled frames requires it yet.

**Entry points:**
- **A1 Get Started** (`welcome`) → PROPOSED → first incomplete A2 doc: `/kyc/driving-licence` (or a server-decided "next required doc").
- **B4 home-gated KYC-pending prompt** (`325:11432`/`325:11476`) → PROPOSED → resumes at the first incomplete doc or the review screen `/kyc/review`. (Re-fetch B4 when building to confirm the prompt's CTA target → currently inferred.)

**Step progression (drives `ProgressStepper current` of `total=3`):**
- **Step 1 of 3** = A2 upload (all 7 `[docType]` screens share Step 1 — the stepper does NOT advance per doc; it advances per *phase*).
- **Step 2 of 3** = A3 review ("Vehicle Verification").
- **Step 3 of 3** = A4 legal ("Legal Documentation").
- A5 reader is an **overlay off Step 3** (no stepper).
- A7 loader has no stepper.

> PROPOSED happy path: `welcome → /kyc/driving-licence → … (7 docs, Step 1) → /kyc/review (Step 2) → /kyc/legal (Step 3) → /kyc/legal/[docKey] (read+Accept, ×3) → sign → Proceed → home`. Confirm the exact doc ordering and whether all 7 docs are required before Step 2.

---

## 4b. KYC DATA CONTRACTS  (interface sketches — extend `src/types/rider.ts`)

Aligned with existing `rider.ts` conventions (string-union types, comment-per-field, API-shaped interfaces, `?` for state-dependent fields). No KYC types exist yet — add these.

```ts
// ─── Flow A — KYC ────────────────────────────────────────────────────────────────

/** The 7 KYC document types (A2 `/kyc/[docType]` slugs). */
export type KycDocType =
  | "driving-licence"
  | "pan"
  | "aadhaar"
  | "bank"
  | "photo"
  | "rc"
  | "insurance";

/** Human labels + per-doc A2 copy (drives the upload screen, see §4 A2 table). */
export interface KycDocConfig {
  type:              KycDocType;
  heading:           string;   // "Enter your Driving licence"
  frontLabel:        string;   // "Driving Licence (Front)"  | single-image docs use only this
  backLabel:         string | null; // "Driving Licence (Back)" | null for PAN/Photo/Insurance
  numberLabel:       string | null; // "Driving Licence Number" | null where no number field
  numberPlaceholder: string | null; // "XXXXX-XXXX-XXXXXXX"
  maxSizeMB:         number;   // 5
  acceptedTypes:     string[]; // ["image/jpeg","image/png","application/pdf"]
}

/** Upload status for one image slot or one doc. */
export type KycUploadStatus =
  | "empty"
  | "uploading"
  | "verifying"   // inline "Verifying your … " spinner state
  | "uploaded"
  | "verified"
  | "rejected";   // error variant — NOT yet designed (OQ-3)

/** A single doc's upload state (A2). Drives dropzone empty/thumbnail/re-upload. */
export interface KycDocUpload {
  type:        KycDocType;
  front:       { url: string | null; status: KycUploadStatus };
  back:        { url: string | null; status: KycUploadStatus } | null; // null for single-image docs
  number:      string | null;   // typed document number
  status:      KycUploadStatus; // rolled-up doc status (badge on A3)
  message:     string | null;   // success/error toast copy ("… verified successfully" | OQ-3)
}

/** A3 review-checklist row ("Vehicle Verification"). */
export interface KycReviewRow {
  type:        KycDocType;
  title:       string;   // "Registration Certificate (RC)"
  description: string;   // "Vehicle ownership proof"
  status:      KycUploadStatus; // → Badge: "Unverified" (neutral) etc.
  uploadHref:  string;   // "/rider/kyc/rc"
}

/** A4 legal-doc row + A5 reader body. */
export interface KycLegalDoc {
  key:         "sla" | "code-of-conduct" | "individual-contract";
  title:       string;   // "Service Level Agreement (SLA)"
  description: string;   // "Delivery timelines, payouts, RTO handling"
  accepted:    boolean;  // set true after A5 "Accept"
  sections:    { heading: string; body: string }[]; // A5 reader content (rich text)
}

/** A4 digital signature. */
export interface KycSignature {
  dataUrl:   string | null; // captured signature image
  signedAt:  string | null; // ISO timestamp
}

/** Aggregate consent + completion (drives stepper / Proceed enablement). */
export interface KycConsent {
  docsComplete:    boolean;        // all required A2 docs verified
  reviewComplete:  boolean;        // A3 passed
  legalAccepted:   Record<KycLegalDoc["key"], boolean>;
  signature:       KycSignature;
}
```

> Note: `KycFieldRow` (an editable label/value row) from the original brief is **dropped** — the design has no editable field rows on A4. If a future doc-detail edit screen appears, reintroduce it then.

### Delivery / return flow contracts (Wave-2 — extend `src/types/rider.ts`)
Match existing conventions: string-union types, comment-per-field, API-shaped, `?` for state-dependent fields. None of these exist yet — add them alongside the C-flow types.

```ts
// ─── C3 — Scan Tracking ID ──────────────────────────────────────────────────────
/** GET /api/rider/orders/{id}/scan-target → DeliveryScan (drives C3). */
export interface DeliveryScan {
  orderId:         string;   // "0099887766"
  itemCount:       number;   // → neutral badge "N Items"
  codLimitCaption: string;   // "COD Limit" preview caption
  trackingId:      string | null;   // typed or scanned value, e.g. "345433234423"
  scannedImageUrl: string | null;   // label/barcode photo shown in preview box (scanned state)
  scanned:         boolean;  // true → CTA enabled + green check on input
}

// ─── C4 — Capture artifact (also C9/E proof, F2 scan) ───────────────────────────
export type CaptureKind = "photo" | "barcode";
/** Output of the native-camera mock (C4) / proof dropzone (C9/E5). */
export interface CaptureArtifact {
  kind:       CaptureKind;
  url:        string;        // captured image / decoded payload
  capturedAt: string;        // ISO timestamp
}

// ─── C5 — Delivery progress / terminal status ───────────────────────────────────
/** Order-status progression as designed (§4c). otpRequired gates the OTP step. */
export type DeliveryStage =
  | "out-for-delivery"   // C2
  | "reached-gate"
  | "scanned"            // C3 confirmed
  | "captured"           // C4 proof taken
  | "otp-pending"        // C6/C7 (only when otpRequired)
  | "delivered"          // C5 success
  | "issue-reported";    // C9 branch
export interface DeliveryProgress {
  orderId:     string;
  stage:       DeliveryStage;
  otpRequired: boolean;      // per-order/store flag — Flow C=true, Flow D=false
  successCopy: string;       // C5 title: "Delivered Successfully" | "Return Successful"
}

// ─── C9 / E5 — Issue report ─────────────────────────────────────────────────────
/** Reason options on the issue-report screen (C9, exact copy in order). */
export type IssueReason =
  | "Customer Denied"
  | "Customer Unavailable"
  | "Shipment Damaged"
  | "Other";
/** POST /api/rider/orders/{id}/issue → { ok: boolean } */
export interface IssueReport {
  orderId:        string;
  reasons:        IssueReason[];           // ordered list to render
  selectedReason: IssueReason | null;
  proof:          CaptureArtifact | null;  // "Click photo for proof (If applicable)" — optional
}

// ─── E1 — Return item selection ─────────────────────────────────────────────────
/** A returnable line item (E1 item card). */
export interface OrderItem {
  id:           string;
  name:         string;   // "Apple (English)"
  qty:          number;   // "Qty: 2"
  weight:       string;   // "500g" (display string incl. unit)
  thumbnailUrl: string;
  description:  string;   // "English apple straight from British land grow organically"
}
/** E1 selection state: which items + qty the rider is returning. */
export interface ReturnSelection {
  orderId:  string;
  items:    OrderItem[];
  selected: Record<OrderItem["id"], number>; // itemId → returned qty (0 = not added)
}

// ─── C8 — recipient / gate code (extend RiderOrder) ─────────────────────────────
// Add to the existing RiderOrder interface:
//   recipientName?: string;  // C8 "Someone Else" name input, e.g. "Ainesh Chetri"
//   gateCode?:      string;  // C8 "Call before arriving" sub-line "Gate code 1234" (OQ-13)

// ─── C6 — extend OtpChallenge ───────────────────────────────────────────────────
// Add to the existing OtpChallenge interface:
//   error?: string | null;   // "Incorrect OTP. Please Resend and try again." → red cells + toast
```
> These reuse `RiderOrderType` ("Delivery"|"Return"|"Pickup") to key copy diffs (E4 "Returned By"/"Issue With Pickup", E5 "Proof of return"/"Return Successful", "…complete return").

### Pickup / Account / Help contracts (Wave-3 — extend `src/types/rider.ts`)
Match existing conventions: string-union types, comment-per-field, API-shaped, `?` for state-dependent fields. None exist yet — add alongside the existing types. Accessors in `rider-mock.ts` carry TODO(api) stubs.

```ts
// ─── Flow F — Pickup ─────────────────────────────────────────────────────────────
/** One order line on the F1 pickup screen ("Orders to be Picked Up" rows). */
export interface PickupOrderLine {
  maskedId:           string;        // "********7678" / "XXXXXXXXXX7678" (masked tracking id)
  scanned:            boolean;       // true → Scan pill disabled + tracking input/preview filled (F2)
  captured:           boolean;       // true → edit-slot shows captured thumbnail (F3); Capture pill disabled
  scannedTrackingId?: string;        // e.g. "345433234423" once scanned
  capturedImageUrl?:  string;        // proof/parcel photo thumbnail once captured
}
/** GET /api/rider/pickup/{jobId} → PickupJob (drives the whole F1 screen). */
export interface PickupJob {
  jobId:              string;
  counts:             { total: number; pending: number; picked: number }; // counter strip (Forest #0B492B numbers)
  codLimitCaption:    string;        // "COD Limit" preview caption (same as DeliveryScan)
  previewImageUrl?:   string;        // barcode shown in the scan-preview box (F2 scanned state)
  trackingInput?:     string;        // value mirrored into the top Tracking-ID input + green check
  orders:             PickupOrderLine[];
  allPickedConfirmed: boolean;       // checkbox "N Orders have been Picked Up" → enables Complete Pickup (F4)
}

// ─── Flow H — Account doc review (REUSE KycReviewRow) ────────────────────────────
// H2/H3 reuse the existing KycReviewRow[] verbatim — NO new row interface needed.
// Two additions for the account context:
//   1) KycDocType: add "puc" (PUC / Pollution-Under-Control Certificate appears on H3).
//   2) KycReviewRow.action?: "upload" | "re-upload";  // borderless "Re upload" (prior upload exists)
//      vs outline "Upload" (no prior upload). If omitted, derive from status (OQ-3).
/** A doc-review screen config — shared by KYC A3 and Account H2/H3. */
export interface DocReviewScreen {
  title:    string;  // "Identity Verification" | "Vehicle Verification" (Playfair H4)
  subtitle: string;  // "Complete these steps to get started" | "Finish these steps within 7 days to continue"
  rows:     KycReviewRow[];
}
// KycUploadStatus already covers the badge: "verified" → green #107c10 "Verified",
// "empty"/"uploaded" → neutral #ebebeb "Unverified". (Add a "Verified" success-badge variant.)

// ─── Flow G — Help & Support ─────────────────────────────────────────────────────
/** GET /api/rider/help → HelpContent (drives G1). */
export interface HelpFaq { question: string; answer: string; }   // answer copy is placeholder → OQ-8
export interface HelpContent {
  supportPhone:    string;          // "Call Support" row → tel: link
  whatsappNumber?: string;          // subtitle promises WhatsApp; no control yet in design → OQ-8
  faqs:            HelpFaq[];        // FAQ accordion items (6 questions sampled)
}
```
> **Account reuse verdict:** `KycReviewRow` is a **clean reuse** for H2/H3 doc rows — same `{type,title,description,status,uploadHref}` shape, same Playfair-titled review-screen archetype (build A3/H2/H3 as ONE `DocReviewScreen`). Only deltas: add `"puc"` to `KycDocType`, add an `action`/`Re upload` distinction, and add a `"Verified"` success-badge variant (`#107c10`).

---

## 4d. NEW COMPONENT NEEDS  (beyond the built shared set)

The pilot built ProgressStepper, ListRow, IconButton, Badge (with `neutral`/`chip`/`count`), StatusBanner, OtpInput, RadioGroupCard, OrderCard, CounterTile, EmptyState, EtaPill, and the shell (ScreenScaffold/StatusBar/AppBar/BottomTabBar/StickyCtaBar). KYC additionally needs:

| Component | Status | Lives in | Notes |
|---|---|---|---|
| **UploadDropzone** | BUILD-NEW (spec'd in §2, never built) | `src/components/rider/upload-dropzone.tsx` | Dashed `rounded-12` box, 36px round `+` tile, helper text; renders thumbnail + "Re-Upload" overlay in uploaded state; opens the upload bottom-sheet. Confirmed needed by A2. |
| **Checkbox** | BUILD-NEW (spec'd in §2, never built) | `src/components/ui/checkbox.tsx` | §2 cited it for A5 consent + F1. A5 actually uses **Accept/Cancel buttons**, not a checkbox — so KYC does NOT need it; still required for F1 pickup. Confirm scope: defer to F1. |
| **SignaturePad** | BUILD-NEW | `src/components/rider/signature-pad.tsx` | A4 "Digital signature / Tap to sign" pad (`grey-50` bg, `rounded-6`); signed state shows edit/clear icon buttons. |
| **Spinner** | BUILD-NEW | `src/components/rider/spinner.tsx` | A7 full-screen loader + A2 inline "Verifying…" (with optional caption prop). Brand-green arc on light-grey ring, 44px. |
| **UploadSheet (bottom sheet)** | BUILD-NEW | `src/components/rider/upload-sheet.tsx` | A2 picker: "Use Camera / Upload from Gallery / Upload from Files" + handle. Generic bottom-sheet shell may be reusable across flows. Ties to camera bridge → OQ-9. |
| Text input (pill, with label + placeholder) | EXTEND `input.tsx` | `src/components/ui/input.tsx` | A2 number field: pill `rounded-full`, 1.5px `grey-200` border, label above. Confirm the pilot's input extension covers the pill style. |
| Outline pill button — **small** (89×29) | EXTEND `button.tsx` | `src/components/ui/button.tsx` | A3 row "Upload" button (Manrope Bold 12, brand border). Needs an `sm` brand-outline size if not already present. |
| StickyCtaBar — **row** layout | EXTEND | `src/components/rider/shell/StickyCtaBar.tsx` | A5 uses **side-by-side** Accept/Cancel; current StickyCtaBar stacks vertically. Add `direction="row"` or pass a flex-row child. Also used by C9/E5 options sheet (Call Support / Call Darkstore). |

**Wave-2 (delivery/return) component verdicts** vs the built set above:

| Component | Status | Lives in | Notes |
|---|---|---|---|
| **ScanPreview surface** | BUILD-NEW | `src/components/rider/scan-preview.tsx` | C3 grey `rounded-12 h-182` box with "COD Limit" caption; empty (grey) → scanned (fills with `scannedImageUrl`). Distinct from CameraMockSurface (this is the *result* preview, not the live camera). |
| **CameraMockSurface** | BUILD-NEW | `src/components/rider/camera-mock.tsx` | C4 full-bleed native-camera UI mock (top controls + PHOTO mode tabs + shutter row over a viewfinder image). Static per OQ-9. Reused by C/D/E capture + F2 scan. |
| **SuccessSeal** | BUILD-NEW | `src/components/rider/success-seal.tsx` | C5 96px green check-seal badge (scalloped, white tick) + success heading (Forest `#0B492B`). Used by all happy-path verification screens. |
| **Toast** | BUILD-NEW | `src/components/rider/toast.tsx` | C6 error `"Incorrect OTP. Please Resend and try again."` (red text, light-red pill, above sticky CTA). Also covers A2 success/error toasts (§4 A2). Variant: `success`/`error`. |
| **OtpInput — error state** | EXTEND | `src/components/rider/otp-input.tsx` | C6: add `error?: boolean` → red cell borders (vs green focus ring). |
| **RadioGroupCard — inline child + plain list** | EXTEND | `src/components/rider/radio-group-card.tsx` | C8: reveal a child input ("Recipient name") when "Someone Else" selected. C9/E5: render a **plain stacked reason list** (no card wrapper) — confirm the built component supports both modes or add a `variant`. |
| **OrderCard — copy icon + flexible CTA** | EXTEND | `src/components/rider/order-card.tsx` | E2: add a trailing **copy-address** icon; CTA label varies ("Start Delivery"/"Start Pickup"); allow long multi-line address. Two IconButtons (map+phone) already supported. |
| **ReturnItemCard** | BUILD-NEW | `src/components/rider/return-item-card.tsx` | E1: 66px thumbnail + name + "Qty: N" + 2-line desc + **WeightChip** + green **ADD** button. ADD likely toggles to qty-stepper/"Added" (PROPOSED). |
| **WeightChip** | BUILD-NEW (or part of ReturnItemCard) | — | E1 small white pill `rounded-6` `grey-200` border: "Weight: 500g" (label regular + value bold). Tiny — may inline into ReturnItemCard. |
| **ADD button — small brand pill** | EXTEND `button.tsx` | `src/components/ui/button.tsx` | E1 `28×72` brand-filled pill, Manrope Bold 12 — a small filled variant (companion to the A3 small outline pill). |
| **BottomSheet (generic)** | BUILD-NEW (or reuse UploadSheet shell) | `src/components/rider/bottom-sheet.tsx` | C9/E5 call-support "options" sheet ("Call Darkstore / Support Team" + ✕ + 2 buttons). Generalize the A2 UploadSheet shell into a reusable bottom-sheet. |
| **CallSupportRow** | EXTEND ListRow | `src/components/rider/list-row.tsx` | "Call Support / Store" + trailing brand-50 phone IconButton — appears in C7, C9, E1. A thin preset over ListRow + IconButton. **Wave-3:** ALSO used by G1 Help ("Call Support" row) — same preset. |

**Wave-3 (pickup/account/help) component verdicts** vs the built set:

| Component | Status | Lives in | Notes |
|---|---|---|---|
| **Checkbox** | **BUILD-NEW (now REQUIRED)** | `src/components/ui/checkbox.tsx` | §2 deferred this to F1; **F1/F4 confirm it's needed** — 16px box (`rounded-[4.8px]`, 0.8px `#D1D5DB` border, white) → green checked state (F4) gating `Complete Pickup`. KYC does NOT need it (A5 uses Accept/Cancel). This is the F1 pickup checkbox. **Build it now.** |
| **CounterStrip** | **BUILD-NEW (rework, NOT the built CounterTile)** | `src/components/rider/counter-strip.tsx` | F1 counters are a SINGLE bordered `rounded-12` container split into 3 cells by vertical `grey-200` dividers, numbers in **Forest #0B492B**. The built `CounterTile` (`counter-tile.tsx`) renders **separate `rounded-xl` cards with `text-brand` numbers** — visually WRONG for F1. **Verdict:** build a `CounterStrip` (divider-split, Forest numbers) OR refactor `CounterTile` to support a `grouped`/strip mode + a `valueColor` prop. The current CounterTile is not a drop-in. |
| **CameraMockSurface — review mode** | **EXTEND** | `src/components/rider/camera-mock-surface.tsx` | F5 `531:17391` designs the captured/review state (retake ↻ + confirm ✓ control row). Add `mode:"live"|"review"`. Built component currently only does live. NET-NEW vs C4. |
| **SuccessSeal — title color prop** | **EXTEND** | `src/components/rider/success-seal.tsx` | F5 `531:17554` pickup success uses a **near-black** title ("Orders picked successfully!"), NOT C5's Forest `#0B492B`. Add a `titleColor`/`tone` prop. Otherwise REUSE wholesale. |
| **F1 order-row scan/capture pills** | **REUSE** | `src/components/ui/button.tsx` | F1's `Scan` + `Capture Image` = the SAME small brand-outline pill already built for A3 ("Upload" sm). REUSE; add disabled state when scanned/captured. |
| **F1 row edit-icon → captured thumbnail slot** | **EXTEND IconButton** | `src/components/rider/icon-button.tsx` | 54px slot toggles edit-pencil (empty) ↔ captured thumbnail + re-edit overlay (F3). Dual-mode, like the KYC UploadDropzone thumbnail at icon scale. |
| **ScanPreview (F1)** | **REUSE** | `src/components/rider/scan-preview.tsx` | F1 preview box = same `ScanPreview` as C3 (grey-50 empty → barcode-filled scanned). REUSE. (Note F1 empty fill is `grey-50 #F9FAFB`, C3 empty is `#6D6D6D` — make the empty bg a prop.) |
| **DocReviewScreen (A3/H2/H3)** | **REUSE/CONSOLIDATE** | (screen, not a component) | H2/H3 = the SAME review-screen archetype as KYC A3 (Playfair title + review-row cards + Upload/Re-upload + badges). Build ONE screen param'd by `{title,subtitle,rows}`; H2/H3 drop the stepper + sticky CTA that A3 has. `KycReviewRow` reused verbatim. |
| **Badge — "Verified" success variant** | **EXTEND** | `src/components/ui/badge.tsx` | H2/H3 "Verified" = filled **`#107c10`** (Fluent success-green, white text), distinct from brand. "Unverified" reuses the existing `neutral` variant. Add a `success` variant → §3 gap. |
| **"Re upload" borderless text button** | **EXTEND** | `src/components/ui/button.tsx` | H2/H3 verified rows show a borderless brand-green text button (`Re upload`) vs the outline `Upload` pill. Add a `variant="link"`/`ghost-brand` (Manrope Bold 12, brand text, no border/bg). |
| **Rating display (★ + count)** | **BUILD-NEW** | `src/components/rider/rating.tsx` | H1 "4.8 ★ (124 deliveries)". Per §2 (deferred). Small inline component. |
| **Avatar camera-overlay badge** | **BUILD-NEW (or inline)** | — | H1 avatar has a small brand-green camera badge (photo-edit). Tiny — may inline into the H1 profile card; Avatar primitive itself is REUSE. |
| **H1 ListRows / sections** | **REUSE** | `src/components/rider/list-row.tsx` | H1 Check-Documents + Settings rows = the built `ListRow` (label + leading icon + chevron). Confirmed reuse — `ListRow.tsx` was built citing H1. |
| **Accordion / FaqList** | **BUILD-NEW** | `src/components/rider/faq-accordion.tsx` | G1 FAQ: stacked question rows + chevron toggle (down/up) + collapsible answer body, `grey-200` dividers. No accordion primitive in repo. Single-open default. |
| **Logout outline pill** | **REUSE** | `src/components/ui/button.tsx` | H1 full-width brand-outline pill — the already-built outline-pill variant. REUSE. |

> No new fonts needed for the delivery/return flows (Manrope only; the Playfair dependency is KYC-only). The neutral "N Items" badge (C3/E1) reuses the built `Badge variant="neutral"`; the olive time-window chip (E2) reuses the built olive chip.

> **Wave-3 font note:** the **Account** screens (H1 section-card titles + H2/H3 review titles) ALSO use **Playfair Display SemiBold** — so the Playfair dependency is NOT KYC-only; it is shared by KYC + Account. G1 Help is Manrope-only.

> NEW typography dependency: A3/A4 titles use **Playfair Display SemiBold 28** — a second font family beyond Manrope. Must be loaded (next/font) before these screens build. See §3 gap row.

---

## 4c. DELIVERY FLOW MAP  (order-status progression as designed — PROPOSED routes)

> Derived from Wave-2 frame inspection (C2→C9, E1→E5). The Figma file shows **screens, not wired transitions** — arrows are inferred. Existing built routes: `src/app/(rider)/rider/orders/[id]/page.tsx` (C2) + `.../[id]/otp/page.tsx` (C7). Everything below marked **PROPOSED** unless it already exists.

### Delivery happy path (Flow C, `otpRequired = true`)
```
C1 orders list  →  C2 order detail "Out for Delivery"  (Received By: Customer | Someone Else → C8)
                     │  [Reached Gate]
                     ▼
                   C3 scan Tracking ID  (scan parcel → Confirm Tracking ID)
                     │
                     ▼
                   C4 capture (native camera, proof photo)        ← static mock (OQ-9)
                     │
                     ▼
            ┌── otpRequired? ──┐
          true │             │ false (Flow D happy path — drops this step)
               ▼             │
        C6/C7 OTP screen     │   (detect/auto OR manual; error state = red cells + "Incorrect OTP" toast)
               │  [Confirm OTP]
               └──────┬──────┘
                      ▼
                   C5 verification "Delivered Successfully"  →  [View Orders] → C1
```
**Issue branch (C9):** from C2/C8 the **"Issue With Delivery"** outline pill → **C9 issue-report** (Reason radio + proof dropzone + call-support options sheet) → on submit → PROPOSED returns to C5 verification (or back to C1 with the order flagged — landing NOT designed → OQ-12). NOTE: per §1, Flow D's *Issue* branch still contains OTP frames — `otpRequired` gates only the **happy path**, not the issue sub-flow.

### Return / pickup path (Flow E)
```
E2 returns "Assigned" list  →  [Start Pickup]  →  E1 select returned items  →  [Confirm Selection]
   →  E4 "Returned By" detail  →  capture/scan  →  (OTP if otpRequired, "…complete return")
   →  E5 issue-with-pickup branch (off "Issue With Pickup")
   →  C5 verification ("Return Successful")
```

### PROPOSED route tree (under `src/app/(rider)/rider/orders/[id]/`)
```
orders/[id]/
  page.tsx              C2 / C8 order detail (EXISTS) — Received By radio drives C8; type-keyed copy for E4 ("Returned By", "Issue With Pickup")
  scan/page.tsx         C3 scan Tracking ID                                  (PROPOSED)
  capture/page.tsx      C4 native-camera mock (proof photo)                  (PROPOSED — or a modal/overlay, not a route → OQ-9)
  otp/page.tsx          C6/C7 OTP entry (EXISTS) — add error state + detected/auto vs manual
  verify/page.tsx       C5 "Delivered/Returned Successfully" terminal        (PROPOSED — shared C/D/E; or a state, not a route)
  issue/page.tsx        C9 / E5 issue-report (Reason + proof + options sheet)(PROPOSED)
returns/                or reuse orders/ with ?type=Return:
  [id]/items/page.tsx   E1 select returned items                            (PROPOSED)
```
> **Gating:** `otpRequired` (per order / per store policy) decides whether `otp/` is inserted between `capture/` and `verify/` on the happy path. Flow D = same routes with `otpRequired=false`. Capture & verify may be **states/overlays** rather than dedicated routes (esp. capture, a native-camera mock) — final route-vs-state split is a build decision → OQ-12.

---

### B1 — Home: Idle / In Store (GREEN)  (`325:11695`, `325:11739`)
- **Regions:** app bar = store name **"Fresh Mart"** + address "5th block, Koramangala, Near Jyoti… 122001" + help ? (right) → **status banner** (green, `surface-olive`): dot + "Active · In store · Idle — Mega mart koramangala" → **empty state** card (olive bg): "No orders yet" / "Wait for orders" → **shift card** (white, bordered): calendar row "24 Dec, 2025" + "Monday"; two tiles **Punch in time** "9:10 AM" / **Punch out time** "N/A"; **outline pill** "Start Break - 2 Left"; note "Break timer will be start of 30mins once click on it."; **primary pill** "End Shift" → **bottom tab bar** (Home active / Orders / Profile).
- **Components:** app bar, status banner, empty state, card, counter/time tiles, outline + primary pill, bottom tab bar.
- **States:** GREEN/idle (this), YELLOW/with-order (B2 — banner yellow + order summary card replaces empty state, "Order #12345 / 3 item(s)"), ORANGE/location-unknown (B3), KYC-pending (B4), store-reassignment (B5).
- **Data:** `storeName`, `storeAddress`, `shiftStatus`, `statusLabel`, `date`, `weekday`, `punchIn`, `punchOut`, `breaksLeft`, `currentOrder?`.

### C1 — Orders list (Active / Assigned / History)  (`531:17590`/`531:17681`)
- **Regions:** app bar (Fresh Mart + address + ?) → **segmented tabs** "Active | Assigned | History" (active = green pill) → scroll list of **order cards**: "Order #0099887766", item count ("5 Orders"), **time-window chip** "12:30 PM – 4:30 PM" (olive), address (truncated 2 lines), round **icon buttons** (map-pin, phone), **primary pill** "Start Delivery". History tab also shows "Shipment #…". → bottom tab bar.
- **Data:** `tab`, `orders[]: {id, itemCount, window, address, lat/lng, phone, type}`. **States:** Active / Assigned / History; empty per tab (OQ-7).

### C2 — Order detail: Out for Delivery (BLUE)  (`531:15569`)
- **Regions:** app bar (← , ?) → **order header card** (olive bg): "Order #81357" + "3 item(s)", dark **ETA pill** "ETA 3:35 PM" (top-right); customer "Rajesh Vijayapuri" + address "123 Main Street, Koramangala, As… 122001" with round map-pin icon button; "Call before arriving / Inform the customer before reaching" + round phone icon button → **Received By** card (white): radio group **Customer** (selected) / **Someone Else** → sticky bottom: primary pill **Reached Gate** + outline pill **Issue With Delivery**.
- **Components:** app bar, header card, ETA pill, icon buttons, radio group, primary + outline pill.
- **States:** Received By = Customer (this) vs Someone Else (section `533:29557` — extra recipient fields); BLUE banner = out-for-delivery.
- **Data:** `orderId`, `itemCount`, `eta`, `customerName`, `address`, `phone`, `receivedBy`.

### C7 — Enter OTP  (`531:18100`)
- **Regions:** app bar (← , ?) → recipient card "0099887766" + badge "7 Orders" → H "Enter OTP to complete delivery" + sub "Please enter the OTP sent to the customer on WhatsApp" → **OTP input** (6 circular cells, focused cell green ring) → "This OTP is valid till 3:25 PM" + green link "Resend code" → "Call Support / Store" row + phone icon → primary pill **Confirm OTP** → numeric keypad illustration.
- **Variants:** Detect OTP (`531:18050`/`531:18206`) = auto-filled state. **Data:** `phone`, `orderCount`, `otp`, `validTill`.

### C3 — Order page / Scan Tracking ID  (`531:16341` empty · `531:16437` scanned · variants `531:16926`, `531:17404`)
> **Wave-2 deepening — verified against Figma.** Frame name in file = "Design Order Page Flow". This is the **scan-parcel step** the rider performs after **Reached Gate** (C2), NOT an item list and NOT progress steps. `531:17404` is actually a C1 *History* list variant — do NOT build it here. App bar = nav variant with a **hidden (`opacity-0`) title "Categories"** + three trailing icon buttons (Search + Heart both `opacity-0`, Help "?" visible) — i.e. effectively **back ← + help ?** only, same as built AppBar nav.
- **Regions, in order:**
  1. Status bar → App bar (← / "?").
  2. **Order card** (white `card.tsx`, `rounded-8`, 1px `grey-200 #E5E7EA` border, 16px pad): left = order id `"0099887766"` (Manrope Bold 16, `#1A1A1A`); right = neutral **Badge** `"3 Items"` (bg `#EBEBEB`, text `#242424`, `rounded-full`, pill, fixed `w-52`). (Same neutral badge as A3, NOT the olive chip.)
  3. **Scan-preview box** — `rounded-12`, `h-182`, bg grey `#6D6D6D`; caption (Manrope Medium 8, white, centered) `"COD Limit"`. **Empty state** = grey box only. **Scanned state** (`531:16437`) = box fills with the captured barcode/label image (`image 8`).
  4. **Tracking-ID input** (extended `input.tsx`, pill `rounded-full`, 1.5px `grey-200` border, `h-48`, 12px pad):
     - **Empty** (`531:16341`): placeholder `"Tracking ID"` (color `text-light-grey #D2D5DB`).
     - **Scanned/filled** (`531:16437`): value `"345433234423"` (text-primary black) + trailing **green check** icon (`Presence` glyph, 24px).
  5. **StickyCtaBar** (top border `linen #E4DBC3`): primary pill **`Confirm Tracking ID`** — **disabled** (bg `grey-200 #E5E7EA`, text `text-disabled #9EA2AE`) in empty state; **enabled** (brand `#18532F`, text `beige-100 #FCFAF5`) once a tracking ID is present.
- **States:** empty (CTA disabled) · scanned (label image + filled ID + green check + CTA enabled). No error state designed (e.g. wrong-parcel / mismatch) → see OQ-12.
- **Components:** ScreenScaffold, StatusBar, AppBar (nav), Card, **Badge** (neutral), **ScanPreview surface** (BUILD-NEW — see §4d), Text input (extend, pill, trailing-icon slot), StickyCtaBar, primary pill (disabled+enabled).
- **Data:** `orderId`, `itemCount` → `"N Items"` badge, `codLimitCaption`, `trackingId` (typed/scanned), `scannedImageUrl?`, `scanned: boolean`. → contract `DeliveryScan` (§4b).

### C4 — Capture (native device camera)  (`531:17034`, dup `531:17121`)
> **Verified via screenshot.** This is a **full-bleed native device camera UI** (Android-style: top row settings/flash/timer/aspect "Full"/gallery; mode tabs PORTRAIT · **PHOTO** · MORE; bottom row gallery-thumb + round shutter + flip-camera) framing a **parcel shipping label** on a door. **Zero FreshTerra app chrome** — no status bar, app bar, or sticky CTA. Proof-of-delivery photo step. Per OQ-9 this is a **static mock** (not a real `getUserMedia` integration in this pass). `531:17121` is a pixel-dup variant — build once.
- **Regions:** entire viewport = camera viewfinder; overlay device camera controls (mock, non-functional). The **captured artifact** (the photo) is what flows downstream to verification / issue report.
- **States:** live-camera mock (shown). A "captured/review" state is **not separately designed** here (the scanned label appears back inside C3's preview box instead).
- **Components:** **CameraMockSurface** (BUILD-NEW — see §4d): full-bleed image placeholder with static camera-control overlay. Reused by C/D/E capture and F2 scan.
- **Data:** produces `CaptureArtifact` (§4b) `{kind:"photo", url, capturedAt}`.

### C5 — Verification Screen (terminal success)  (`531:17566`)
> **Verified.** Shared terminal success screen for C / D / E happy paths.
- **Regions:** Status bar → App bar (← / "?", title hidden) → vertically + horizontally **centered** block: 96px green **check-seal** animation/illustration (`Animation-…`, a scalloped green badge with white tick) + heading (Manrope SemiBold 24, color **`Forest #0B492B`** — note: a DARKER green than brand-500 `#18532F`) `"Delivered Successfully"` → **StickyCtaBar** (top border `linen #E4DBC3`): primary pill **`View Orders`** (brand `#18532F`, text `beige-100 #FCFAF5`).
- **Copy varies by flow:** Delivery = `"Delivered Successfully"`; Returns/Pickup likely `"Picked Up Successfully"` / `"Returned Successfully"` (PROPOSED — not separately sampled; drive by prop). CTA `"View Orders"` likely constant.
- **States:** success (shown only).
- **Components:** ScreenScaffold, StatusBar, AppBar (nav), **SuccessSeal** (BUILD-NEW — 96px green check-seal; or reuse `Spinner` family slot? No — distinct), StickyCtaBar, primary pill.
- **Data:** `title` (success copy), `ctaLabel`, `ctaHref`. → contract reuses `DeliveryProgress.status = "delivered"` (§4b).

### C6 — Detect OTP (auto) / OTP-error  (`531:18050` detect-waiting · `531:18206` error)  — **DIFF vs built C7**
> **Wave-2 deepening — verified via screenshot.** C6 is the **same screen as the built C7** (`531:18100`), not a new build. Two states drive off the existing `OtpInput` + `OtpChallenge`:
- **`531:18050` "Detect OTP" (auto):** layout **identical** to C7 — order card `"0099887766"` + neutral badge `"7 Orders"`; H `"Enter OTP to complete delivery"`; sub `"Please enter the OTP sent to the customer on WhatsApp."`; 6 **empty** circular OTP cells (NOTE: the §1 note "auto-detected = pre-filled" is WRONG — the cells are **empty/idle**, awaiting SMS auto-read); `"This OTP is valid till 3:25 PM"` + green **`Resend code`** link; `"Call Support / Store"` row + green phone icon button; **StickyCtaBar** primary pill **`Confirm OTP`** disabled (grey) until 6 digits entered. The ONLY conceptual diff from C7-manual is whether the OTP arrives via auto-read vs manual typing — same UI. Drive via `OtpChallenge.detected` (string when auto-read populated, null for manual).
- **`531:18206` ERROR state:** same screen, but the 6 OTP cells render with **red borders** (`#FF…` red, not the green focus ring) AND a **red error toast** sits just above the sticky CTA: copy `"Incorrect OTP. Please Resend and try again."` (red text on light-red pill bg, full-width, `rounded`). `Confirm OTP` returns to disabled. This is the **OTP-verify-failed** state.
- **DIFF summary vs C7 (built):** add to `OtpInput` an **`error?: boolean`** prop (red cell borders) and surface an **error toast** slot in the OTP screen for `"Incorrect OTP. Please Resend and try again."`. Extend `OtpChallenge` with `error?: string | null`. No new screen/route — C6 = states of `/rider/orders/[id]/otp`.
- **Components:** (all built) ScreenScaffold, AppBar, Card, Badge(neutral), **OtpInput** (EXTEND — add `error`), ListRow ("Call Support / Store" + IconButton), StickyCtaBar, **Toast** (BUILD-NEW — see §4d, error variant).

### C8 — Someone Else (recipient)  (section `533:29557` → `531:15656` Customer · `533:29336` Someone-else · `531:15695`)  — **DIFF vs built C2**
> **Wave-2 deepening — verified via screenshot.** C8 is the **same screen as the built C2** order-detail (`531:15569`), driven by the `receivedBy` radio. `531:15656` = Customer-selected (== C2). `533:29336` = **Someone-else-selected** + extra field. `531:15695` = pixel variant — build once.
- **DIFF vs C2 (built), when `receivedBy = "Someone Else"`:**
  1. In the **Received By** card, the radio selection moves to **"Someone else"** (filled green radio); "Customer" deselected.
  2. A **recipient-name text input** appears **below** the radio group (extend `input.tsx`, pill/rounded, 1px border): placeholder/label `"Recipient name"`, sampled value **`"Ainesh Chetri"`**. Only rendered in the Someone-else branch.
  3. Header card otherwise identical to C2: olive bg, `"Order #81357"` + `"3 item(s)"`, dark **ETA pill `"ETA 3:35 PM"`**, customer `"Rajesh Vijayapuri"` + address `"123 Main Street, Koramangala, As… 122001"` + map-pin IconButton.
  - **COPY DIFF to fix in built C2:** the "Call before arriving" sub-line in the design reads **`"Gate code 1234"`** (a gate-access code), NOT the built C2's `"Inform the customer before reaching"`. Confirm which is canonical → see OQ-13. Add a `gateCode?` field.
  4. Sticky bottom unchanged: primary pill **`Reached Gate`** + outline pill **`Issue With Delivery`**.
- **DIFF summary vs C2 (built):** the existing `RadioGroupCard` must support an **inline child input** revealed when "Someone Else" is chosen; add `recipientName?: string` + `gateCode?: string` to `RiderOrder`. No new route — C8 = state of `/rider/orders/[id]`.
- **Components:** (all built) C2 set + Text input (extend) for recipient name. RadioGroupCard EXTEND (conditional child slot).

### C9 — Issue with delivery  (section `537:33819`; canonical issue-report `537:32784`; options sheet inside `537:32880` / scrim `537:32878 "FilterPanel"`)
> **Wave-2 deepening — metadata + screenshot verified.** The section `537:33819` "Issue with delivery" is **~19 frames, ~85% duplicates** of C2/C3/C4/C5/C7 (frames literally named "Design Order Page Flow", "capture", "Verification Screen", "Item-Detect OTP", "Item-Enter OTP"). The **only net-new screen** is the **issue-report screen**, which is **misnamed "Item-Detect OTP"** in the file (e.g. `537:32784`, `537:32976`, `537:33089`, `537:33614`, `544:36142` — all dups; build ONE). Plus a **call-support "options" bottom sheet** (`537:32880`) over a dimming scrim (`537:32878 "FilterPanel"`).
- **Issue-report screen — regions, in order:**
  1. Status bar → App bar (← / "?", title hidden).
  2. **Order card** (white, `rounded-8`, `grey-200` border): order id `"0099887766"` + neutral **Badge** `"7 Orders"`.
  3. **"Call Support / Store"** list row (white `card.tsx`/ListRow): label `"Call Support / Store"` (Manrope, black) + trailing round green **phone IconButton** (soft olive bg) → opens the options sheet (below). (Same ListRow pattern as C7's call-support row.)
  4. **Section label** (Manrope Medium ~14, black): `"Reason"`.
  5. **Reason radio list** (single-select; green filled radio): exact options in order —
     - `"Customer Denied"` (selected/default shown)
     - `"Customer Unavailable"`
     - `"Shipment Damaged"`
     - `"Other"`
  6. **Proof heading** (Manrope Bold ~16, black): `"Click photo for proof (If applicable)"`.
  7. **Proof dropzone** — dashed `rounded-12` box, centred 36px round `+` tile, helper text (grey, centered) `"Click photo for proof (If applicable)"`. Tapping opens C4 camera (CameraMockSurface). Same component family as the KYC `UploadDropzone` (single-image, no labels). (Returns-flow variant of this dropzone is captioned **"Proof of return"** / **"Click clear photo for proof of return"** — node `1069:9317`/`1069:9327` — see E5.)
  8. **StickyCtaBar** (implied): submit CTA — **copy NOT clearly sampled** (likely `"Submit"` / `"Report Issue"`) → PROPOSED, confirm → OQ-12.
- **Call-support "options" bottom sheet** (`537:32880`): rounded-top sheet over a dark scrim; title (Manrope Bold ~16) **`"Call Darkstore / Support Team"`** + ✕ close; body (Manrope Regular ~14, grey) `"Call the dark store or the support team in case you need any guidance or have any questions"`; **two side-by-side buttons**: outline pill **`Call Support`** (brand border/text) + filled brand pill **`Call Darkstore`** (brand bg, beige text). Same side-by-side dual-button layout as A5 (StickyCtaBar `direction="row"`).
- **States:** reason selected (shown, "Customer Denied") · other reasons (radio) · proof attached vs empty (dropzone optional — "If applicable"). Options sheet open/closed. No submit-error state designed → OQ-12.
- **Routing:** reached from C2/C8 **"Issue With Delivery"** outline pill. PROPOSED route `/rider/orders/[id]/issue` (see §4c).
- **Components:** (mostly built/spec'd) ScreenScaffold, AppBar, Card, Badge(neutral), **ListRow** (call-support row + IconButton), **RadioGroupCard** (REUSE — reason list; confirm it supports a plain stacked radio list w/o the inline-input variant), **UploadDropzone** (REUSE — single-image proof variant), StickyCtaBar, **BottomSheet** (BUILD-NEW or reuse UploadSheet shell — see §4d) for the call-support options, side-by-side dual buttons.
- **Data:** `IssueReport` (§4b) `{orderId, reasons[], selectedReason, proof?: CaptureArtifact}`.

### E1 — Return: Item-selection order page  (`587:31581` canonical · variants `587:31711`, `587:31845`, `587:31918`, `587:32075`, `332:15658`, `587:32458`)
> **Wave-2 deepening — verified via design_context.** This is the **actual item-list screen** the original brief expected at C3. File name = "Design Order Page Flow" but the content is an item picker. Build ONE; the 6 sibling ids are state/data variants (different counts / selected states).
- **Regions, in order:**
  1. Status bar → App bar (← / "?", title hidden).
  2. **Order card** (white, `rounded-8`, `grey-200` border): order id `"0099887766"` + neutral **Badge** `"3 Items"` (`w-52` pill).
  3. **"Call Support / Store"** card-row (white, `rounded-8`, `grey-200` border, 12/8 pad): label `"Call Support / Store"` (Manrope Medium 16, black) + trailing round **phone IconButton** (42px, soft **brand-50 `#E8EEEA`** bg, brand call glyph). (Reusable across E1/C7/C9.)
  4. **Section heading** (H6 Manrope SemiBold 16, `text-primary-black-2 #131927`): `"Select the returned Items"`.
  5. **Item cards** ×N (white `card.tsx`, `rounded-12`, `grey-200` border, 12px pad, gap 12), each:
     - **Thumbnail** 66×66, `rounded-6`, 0.17px black border (product image, e.g. apples).
     - **Top row:** name (Body 3 bold / Manrope Bold 14, `#1D1D1D`) `"Apple (English)"`  ·  right-aligned **Qty** (Caption / Manrope Regular 12, `text-secondary-dark-grey #6D717F`) `"Qty: 2"`.
     - **Description** (Caption, `text-grey #9EA2AE`, 2-line clamp `h-35`): `"English apple straight from British land grow organically"`.
     - **Bottom row:** **Weight chip** (white pill `rounded-6`, `grey-200` border, 12/4 pad): `"Weight:"` (regular) + `"500g"` (bold)  ·  **green ADD button** (brand `#18532F` bg, 0.866px `#555` border, `rounded-full`, `28×72`, Manrope Bold 12, beige text) label `"ADD"`. (ADD likely toggles to a qty-stepper / "Added" state in the selected variant — confirm in `587:31711` etc.; PROPOSED.)
  6. **StickyCtaBar** (top border `linen #E4DBC3`): primary pill **`Confirm Selection`** (brand, beige text).
- **States:** items unselected (ADD shown) · item added (PROPOSED: ADD → qty stepper or "Added" pill — variant-driven). Empty (no returnable items) not designed → OQ-12.
- **Routing:** PROPOSED route `/rider/returns/[id]/items` (or reuse `/rider/orders/[id]` with `type=Return`) → on Confirm → capture/OTP/verify. See §4c.
- **Components:** ScreenScaffold, AppBar, Card, Badge(neutral), **CallSupportRow** (ListRow + IconButton — shared w/ C7/C9), **ReturnItemCard** (BUILD-NEW — see §4d: thumbnail + name + qty + desc + weight chip + ADD), **WeightChip** (small, part of ReturnItemCard), **ADD button** (small brand pill — extend `button.tsx` sm), StickyCtaBar.
- **Data:** `OrderItem[]` (§4b) `{id, name, qty, weight, thumbnailUrl, description}` + per-item `added: boolean`/`selectedQty`.

### E2 — Returns / Pickup "Assigned" list  (`587:31407`, dup `790:29208`)
> **Wave-2 deepening — verified via screenshot.** A **C1-style orders list** scoped to returns/pickup. = C1 variant (reuse `OrderCard` + segmented tabs + bottom tab bar). Differs from C1 only in CTA + tab default.
- **Regions, in order:**
  1. App bar = store **"Fresh Mart"** + address `"5th block, Koramangala, Near Jyoti… 122001"` + help "?" (the home/list app-bar variant, NOT the back-arrow one).
  2. **Segmented tabs**: `Active | Assigned | History` — **"Assigned" selected** (green-filled pill); others outline.
  3. Scroll list of **order cards** (white `card.tsx`, `rounded`, `grey-200` border): order id `"Order #0099887766"` (Manrope Bold ~18); two round soft-bg **IconButtons** top-right (map-pin + phone, ~42px); **olive time-window chip** `"12:30 PM – 4:30 PM"`; 2-line address `"C 1202 BRC SRI HEMADURGA SIVAHILLS, sdmd Anupama Homes, Puppalgudmma…-226010"` + trailing **copy icon**. (NOTE: §1 said "status Badge" — **no status badge present** in this populated frame; the only chip is the olive time-window chip. Drop the status-badge assumption unless an Assigned-state variant shows one → OQ-12.)
  4. **StickyCtaBar**: primary pill **`Start Pickup`** (brand). (C1 delivery uses "Start Delivery"; this is the returns/pickup label — drive by `RiderOrderType`.)
  5. **Bottom tab bar** (Orders active).
- **DIFF vs built C1/OrderCard:** add a **copy-address icon** affordance to OrderCard; CTA label varies by order type ("Start Delivery" / "Start Pickup"); the address can be long (multi-line, no truncation here vs C1's 2-line clamp — confirm).
- **Components:** (built) AppBar (store variant), Segmented tabs, **OrderCard** (EXTEND — add copy-icon + flexible CTA), StickyCtaBar, BottomTabBar.
- **Data:** `RiderOrder[]` with `type="Return"|"Pickup"`, `tab="Assigned"`.

### E4 — Return: Out for Delivery (BLUE)  (`1070:9972`)  — **DIFF vs built C2**
> = C2 order-detail, with return-specific copy. Same layout (olive header card, ETA pill, Received-By card, sticky dual-CTA). **Copy diffs:** the recipient legend reads **"Returned By"** (not "Received By"); the issue CTA reads **"Issue With Pickup"** (not "Issue With Delivery"). Drive via `RiderOrderType` → label map. No new component; extend the C2 screen with a `type`-keyed copy map.

### E5 — Return: Issue with pickup  (section `1070:10063`; canonical `1070:10106`; options sheet `1070:10425`)  — **DIFF vs built C9**
> = C9 issue-report screen (Reason radio list + proof dropzone + call-support options sheet). Same structure/components as C9. **Copy diffs sampled in the section metadata:** the proof block is captioned **"Proof of return"** / helper **"Click clear photo for proof of return"** (vs C9's "Click photo for proof (If applicable)"); the success screen reads **"Return Successful"** (vs "Delivered Successfully"); OTP screen heading **"Enter OTP to complete return"** (vs "…complete delivery"). Reason option set NOT separately sampled — PROPOSED reuse C9's set, possibly with return-specific reasons → OQ-12. Drive all copy via `RiderOrderType`. No new component.

### F1 — Pickup: Scan Tracking IDs  (`531:15739`)  — **CORRECTED + deepened (Wave-3, verified via design_context)**
> **Verified.** F1 is the **canonical & ONLY pickup screen**; F2 and F3 are *states* of this same screen (see below), not separate frames. App bar = **C3-style nav variant** ("Categories" title `opacity-0`, Search + Heart icon buttons both `opacity-0`, Help "?" visible) → effectively **back ← + help ?** only — same as the built AppBar nav.
- **Regions, in order:**
  1. Status bar → App bar (← / "?").
  2. **Heading** (Manrope Bold 20 / `H5 manrope`, `text-primary-black`): `"Scan Tracking ID of the Orders"`.
  3. **Counter strip** — a SINGLE bordered container (`rounded-12`, 1px `grey-200 #E5E7EA`) split into **3 equal cells by vertical `grey-200` dividers** (NOT 3 separate cards). Each cell: label (Manrope Medium 12, **black**) over value (Manrope Bold 16, **`Forest #0B492B`** — note: same dark-forest green as C5 success, NOT brand-500). Cells: `"Total" 5` · `"Pending" 5` · `"Picked" 0`. **CORRECTION:** §1/§2 called this the `CounterTile` three-up; the design is one bordered divider-split strip with **Forest #0B492B** numbers, not the built `CounterTile` (separate `rounded-xl` cards w/ `text-brand` numbers). See §4d verdict.
  4. **Scan-preview box** — `rounded-12`, `h-182`, bg **`grey-50 #F9FAFB`** + 1px `grey-200` border (SAME surface spec as C3 `ScanPreview`, NOT the C3 `#6D6D6D` grey — the F1 empty box is light grey-50). Caption (Manrope Medium 8, white, centered) `"COD Limit"`. **Empty** = light box only; **scanned** (F2) = box fills with a barcode image.
  5. **Tracking-ID input** (extended `input.tsx`, pill `rounded-full`, 1.5px `grey-200` border, 12px pad): **empty** = placeholder `"Tracking ID"` (`text-light-grey #D2D5DB`); **scanned** (F2) = value e.g. `"345433234423"` (black) + trailing **green check** icon. (Identical pattern to C3's tracking input.)
  6. **Section label** (Manrope Bold 16, black): `"Orders to be Picked Up"`.
  7. **Order rows** ×N — each a white `card.tsx` (`rounded-12`, 1px `grey-200` border, 12px pad, gap 8), `w-358`, layout: left column = **masked tracking id** (Manrope Medium 16, `#1A1A1A`) e.g. `"********7678"` / `"XXXXXXXXXX7678"` (masking style varies per row — partial-star vs all-X placeholder; both render the last 4 digits) over a row of two **outline pills** (1.5px brand `#18532F` border, brand text, Manrope Bold 14, `h-33`, `px-8 py-6`, `rounded-full`): **`Scan`** + **`Capture Image`**. Right = a **54px edit-icon button** (`rounded-10`, 1px `grey-200` border, centred 24px edit/pencil glyph) — replaces with a captured thumbnail in F3 (see below).
  8. **StickyCtaBar** (top border `linen #E4DBC3`, 16px pad, gap 12): a **Checkbox row** — 16px checkbox (`rounded-[4.8px]`, 0.8px `#D1D5DB` border, white) + label (Manrope Regular 12, `text-secondary-dark-grey #6D717F`) `"10 Orders have been Picked Up"`; below it the primary pill **`Complete Pickup`** — **disabled** (bg `grey-200 #E5E7EA`, text `text-disabled #9EA2AE`, whole row at **`opacity-60`**) until all orders are picked AND/OR the checkbox is checked.
- **States:** (1) **default/empty** (`531:15739`, shown) — preview empty, input empty, all rows un-acted, CTA disabled. (2) **scanned** = F2 (`531:15829`). (3) **captured** = F3 (`531:15922`). See F2/F3.
- **Components:** ScreenScaffold, StatusBar, AppBar (nav), **CounterStrip** (BUILD-NEW or REWORK CounterTile — see §4d), **ScanPreview** (REUSE — grey-50 variant), Text input (extend, trailing-check slot), Card (order row), **outline pill ×2** (REUSE built brand-outline button sm — Scan/Capture Image), **IconButton/thumbnail slot** (edit → captured image), **Checkbox** (BUILD-NEW — §4d), StickyCtaBar, primary pill (disabled).
- **Data:** `PickupJob` `{counts:{total,pending,picked}, orders: PickupOrderLine[], allPickedConfirmed}`; `PickupOrderLine` `{maskedId, scanned, captured, scannedTrackingId?, capturedImageUrl?}`. → contract §4b.

### F2 — Pickup: Tracking-ID scanned  (`531:15829`)  — **CORRECTED: a STATE of F1, not a camera screen**
> **Verified via screenshot.** §1 called F2 a "Barcode/QR scan screen". **It is NOT.** F2 is the **F1 pickup screen in its scanned state** after the rider scans one order's parcel:
- **DIFF vs F1 default:** (a) the **scan-preview box now shows a barcode image** (`"40181 700982"` on the `#6D6D6D` grey camera-result fill — i.e. the *result* of a scan, same as C3 scanned preview); (b) the **Tracking-ID input is filled** `"345433234423"` (black) + **green check** icon; (c) in the acted order row the **`Scan` pill is now disabled/greyed** (that order's ID is captured). Counters unchanged in this frame (still 5/5/0 — the design doesn't increment "Picked" until capture+confirm; treat counter increments as data-driven).
- **The actual barcode-scanning UI** = the **C4 `CameraMockSurface`** (native camera, OQ-9), invoked when the rider taps a row's `Scan` pill; on return, F1 enters this scanned state. F2 is the *landing*, not the camera.
- **Components:** all F1's; the only delta is per-row `scanned: true` → disabled Scan pill + filled preview/input. No new component.
- **Data:** `PickupOrderLine.scanned = true`, `scannedTrackingId` set; `PickupJob` preview/input reflect the most-recent scan.

### F3 — Pickup: Image captured  (`531:15922`, dup `531:16129`)  — **CORRECTED: a STATE of F1, not a separate screen**
> **Verified via screenshot.** §1 called F3 "Post-scan captured state". Confirmed — it is the **F1 screen after a row's `Capture Image` is completed**: the acted order row's **54px edit-icon slot is replaced by a captured parcel-photo thumbnail** (small rounded image with a re-edit overlay), and that row's **`Capture Image` pill greys/disables**. Everything else = F2 (barcode preview + filled tracking input + green check). `531:16129` is a pixel-dup variant — build once.
- **DIFF vs F2:** per-row `captured: true` → thumbnail in the right slot (replacing the edit-icon) + disabled `Capture Image` pill. The capture itself goes through the **C4 `CameraMockSurface`** (proof photo, OQ-9); on return the thumbnail appears here.
- **Components:** all F1's; the right-slot **IconButton must support a captured-thumbnail mode** (image + re-edit overlay) in addition to the empty edit-pencil state. Same dual-mode pattern as the KYC `UploadDropzone` thumbnail/re-upload — but at icon-button scale. No new top-level component.
- **Data:** `PickupOrderLine.captured = true`, `capturedImageUrl` set.

### F4 — Pickup: all-picked / ready-to-complete  (`531:17162`, dup `531:17261`)  — **CORRECTED: a STATE of F1, NOT a success screen**
> **Verified via screenshot.** §1 called F4 "Pickup completed — Success/confirmation". **It is NOT the success screen** (that is F5 `531:17554`). F4 is the **F1 pickup screen in its fully-actioned, enabled state**: every order row scanned + captured (greyed Scan/Capture pills + captured thumbnails in the right slots), the **checkbox is CHECKED (green fill + white tick)**, and the **`Complete Pickup` CTA is ENABLED** — brand green `#18532F`, beige text, full opacity (vs F1's `opacity-60` disabled). Counters still read 5/5/0 in this static frame (the design doesn't visibly increment "Picked" — treat counter values as data-driven, not pixel-literal). `531:17261` is a dup/variant — build once.
- **DIFF vs F1 default:** `allPickedConfirmed = true` → enabled CTA; checkbox checked; all rows `scanned && captured`. No new component — it's the terminal enabled state of the SAME screen.
- **Routing:** tapping the enabled `Complete Pickup` → **F5 success** (`531:17554`).
- **Components:** all F1's; **Checkbox** in its checked state; primary pill **enabled**. No new component.
- **Data:** `PickupJob.allPickedConfirmed = true`; all `PickupOrderLine.scanned && .captured`.

### F5 — Pickup: shared Capture / Verify / Assigned surfaces  (`531:17362`, `531:17391`, `531:17554`, `531:17963`)  — **REUSE verdicts (Wave-3, all verified via screenshot)**
> **Verified.** None of the four F5 nodes is a net-new pickup screen — each REUSES an already-spec'd component/screen. Build verdicts:
- **`531:17362` — Capture (live camera)** = **REUSE C4 `CameraMockSurface`** (full-bleed native Android camera UI: top settings/flash/timer/aspect-Full/gallery row → PORTRAIT · **PHOTO** · MORE mode tabs → gallery-thumb + shutter + flip-camera, framing a parcel shipping label on a door). Pixel-identical to C4 `531:17034`. Invoked from F1's per-row `Scan` / `Capture Image` pills. **No new build.** (OQ-9 static mock.)
- **`531:17391` — Capture (captured / review state)** = **EXTEND `CameraMockSurface`** — same parcel-label viewfinder, but the bottom bar swaps the mode-tabs+shutter for a **retake (↻) + confirm (✓ in white circle) + disabled-shutter** row. **NET-NEW FINDING:** C4's spec said the "captured/review" state "is not separately designed" — it **IS designed here**. Add a `captured?: boolean` (or `mode: "live" | "review"`) prop to `CameraMockSurface` → swaps the control row to retake/confirm. Benefits C4/C9/E proof capture too (they all funnel through this surface).
- **`531:17554` — Verification (success)** = **REUSE C5 `SuccessSeal`** screen, with pickup copy. Layout identical to C5: nav app bar (← / ?) → centred 96px green **scalloped check-seal** + heading + StickyCtaBar primary pill **`View Orders`**. **COPY/COLOR DIFF vs C5:** heading is **`"Orders picked successfully!"`** and is rendered in **near-black** (`text-primary`), **NOT** the C5 Forest `#0B492B` green. So `SuccessSeal`'s title color must be a prop (default Forest for delivery/return; black for pickup) — confirm whether this is an intentional design decision or an inconsistency → OQ-8/new OQ-14. CTA `"View Orders"` constant.
- **`531:17963` — Assigned (pickup orders list)** = **REUSE E2 / C1 `OrderCard` list** (= the same returns/pickup "Assigned" list, see §4 E2). Store app bar (`"Fresh Mart"` + address + ?) → segmented tabs `Active | Assigned | History` (**Assigned** selected) → order cards (`"#0099887766"`, map-pin + phone IconButtons, olive time-window chip `"12:30 PM – 4:30 PM"`, 2-line address + copy icon) → StickyCtaBar primary pill **`Start Pickup`** → bottom tab bar (Orders active). Identical to E2 `587:31407` except CTA already reads `"Start Pickup"`. **No new build** — drive CTA via `RiderOrderType="Pickup"`.
- **F5 net REUSE summary:** 17362 = C4 (reuse) · 17391 = C4 review state (extend C4) · 17554 = C5 (reuse, title-color prop) · 17963 = E2/C1 (reuse, type-keyed CTA). **Zero new pickup-only screens.** The only new code F5 forces is the `CameraMockSurface` review-mode prop + the `SuccessSeal` title-color prop.

### H1 — Rider Account / Profile  (`332:18928`, scrolls to 1128px)  — **VERIFIED + refined (Wave-3, via screenshot)**
> **Verified.** The existing entry is accurate. Refinements below; **CORRECTION** to the sub-screen mapping (the §1 Vehicle/Identity node ids were swapped).
- **Regions, in order:** App bar = **store variant** (`"Fresh Mart"` bold + address `"5th block, Koramangala, Near Jyoti… 122001"` + help "?") → scrollable column of **3 section cards** (white `card.tsx`, `rounded-12`, `grey-200` border), each titled with a **Playfair Display SemiBold serif heading** (same H4 family as KYC A3/A4 — NOT Manrope):
  1. **"Personal information"** card: round **avatar** with a small **camera-overlay badge** (photo-edit affordance, brand-green circle bottom-right of the avatar) + name `"Rajesh Kumar"` (bold) + `"Rider since Mar 2026"` (grey) + `"4.8 ★ (124 deliveries)"` (rating star + count) → divider → **Phone Number** row (leading phone icon, label `"Phone Number"` over value `"+91 98765 43210"` grey) → **Rider ID** row (leading person icon, `"Rider ID"` over `"RID-12345"`) → **note box** (bg `surface-olive`/`brand-50` tint, `rounded`): `"Home store cannot be changed in app. Contact admin: admin@freshterra.com"` (the email bolded).
  2. **"Check Documents"** card: two **ListRows** (label + chevron): `"Vehicle & Compliance Documentation"` › and `"Identity & Financial Documents"` › .
  3. **"Settings & support"** card: three **ListRows** with leading icons: `"Call Support: 1800-XXX-XXXX"` › (phone icon), `"Terms & Privacy"` › (doc icon), `"App Version: 1.0.0"` › (info icon).
  - Then **outline pill `Logout`** (full-width, brand border/text) → **Bottom tab bar** (Profile active).
- **CORRECTED sub-screen routing:** `"Vehicle & Compliance Documentation"` → **H3 `332:19070` "Vehicle Verification"**; `"Identity & Financial Documents"` → **H2 `332:19026` "Identity Verification"**. (§1 labeled `332:19026` as "Vehicle" and `332:19070` as "Identity" — that is BACKWARDS; verified via the on-screen titles.)
- **Components:** ScreenScaffold, AppBar (store), Card ×3 with **Playfair serif titles**, Avatar (REUSE) + **camera-overlay badge** (small, BUILD-NEW or inline), **Rating display** (★ + count — BUILD-NEW per §2), labelled icon rows, note box, **ListRow** (REUSE — already built), outline pill **Logout**, BottomTabBar.
- **Data:** `RiderProfile` (already in `rider.ts`) `{id, name, photoUrl, joinedDate, rating, deliveriesCount, phone, homeStore, adminEmail, appVersion}`. No new top-level interface needed; add `supportPhone` if "1800-XXX-XXXX" should be data-driven (currently a placeholder).

### H2 — Account doc review: Identity Verification  (`332:19026`)  — **deepened (Wave-3, via design_context)**
> **Verified.** Reached from H1 → "Identity & Financial Documents". The Figma frame is literally named **"KYC Step 1/3 - I AND F"** — i.e. it **REUSES the exact KYC A3 review-screen archetype**, but in the account context it has **NO ProgressStepper and NO StickyCtaBar/Proceed** (it is a standalone doc-management view, not an onboarding step). App bar = the C3/F1 **nav variant** (hidden "Categories" title, Search/Heart `opacity-0`, Help "?" visible) → effectively back ← + help ?.
- **Regions, in order:**
  1. Status bar → App bar (← / "?").
  2. **Title block** (centered): H (**Playfair Display SemiBold 28** / `H4`) `"Identity Verification"`; sub (Manrope Regular 16, `text-primary-black-2 #131927`, ls 0.2) `"Complete these steps to get started"`.
  3. **Doc-review rows** ×5 — white `card.tsx`, `rounded-12`, 1px `grey-200` border, 16px pad, gap 8. Each row: left col (`w-237`) = title (Manrope Medium 16, black) + description (Manrope Regular 10, `text-grey #9ea2ae`); right = **action button** (two styles, see below); below = a status **Badge**. Sampled rows (exact copy, in order):
     - `"PAN Card"` — `"Required for TDS and payouts"` — **`Re upload`** — Badge **`Verified`**.
     - `"Driving license"` — `"Must be valid (MCWG for bike, LMV for van)"` — **`Re upload`** — Badge **`Verified`**.
     - `"Aadhar card"` — `"Required"` — **`Upload`** — Badge **`Unverified`**.
     - `"Passport Size Photo"` — `"Take a selfie or upload from gallery"` — **`Upload`** — Badge **`Unverified`**.
     - `"Bank Account Details"` — `"Cancelled cheque or passbook copy"` — **`Upload`** — Badge **`Unverified`**.
  - **No sticky CTA, no bottom tab bar** (back-arrow flow off H1).
- **TWO button styles (NET-NEW vs A3):** **`Upload`** = outline pill (1.5px brand `#18532f` border, brand text, Manrope Bold 12, `h-29 w-89`) for **unverified** docs; **`Re upload`** = **borderless** brand-green text button (same text style, NO border/bg) for **already-verified** docs. A3 only showed the outline `Upload`; account doc-review adds the borderless `Re upload` variant → drive by `status`.
- **Badge colors (NET-NEW token):** **`Verified`** = filled **`#107c10`** (Fluent success-green, white text, Manrope SemiBold 10) — distinct from brand `#18532f`; **`Unverified`** = neutral `#ebebeb` bg / `#616161` text (the already-mapped `badge.tsx variant="neutral"`). The `#107c10` success-green is a **new token gap** — see §3.
- **States:** mixed verified/unverified (shown). No error/rejected state designed → OQ-3.
- **Components:** ScreenScaffold, AppBar (nav), Playfair title block, Card (REUSE the A3 review-row pattern), **Badge** (`neutral` + new `success` variant), **outline pill `Upload`** (REUSE) + **borderless text button `Re upload`** (EXTEND button.tsx — `variant="link"`/`ghost-brand`).
- **Data:** REUSE `KycReviewRow[]` (§4b) — directly applicable. (See §4b note: account doc-review needs no new contract; reuse `KycReviewRow`.)

### H3 — Account doc review: Vehicle Verification  (`332:19070`)  — **deepened (Wave-3, via screenshot)**
> **Verified.** Reached from H1 → "Vehicle & Compliance Documentation". **Same archetype as H2** (and identical to the KYC A3 "Vehicle Verification" screen) — Playfair title + doc-review rows + Upload/Re upload + Verified/Unverified badges; **no stepper, no sticky CTA**. Build ONE doc-review screen shared by A3 / H2 / H3, parameterised by `{title, subtitle, rows}`.
- **Title block:** H (Playfair SemiBold 28) `"Vehicle Verification"`; sub (Manrope Regular 16) `"Finish these steps within 7 days to continue"`.
- **Doc-review rows** ×3 (exact copy, in order):
  - `"Registration Certificate (RC)"` — `"Vehicle ownership proof"` — **`Upload`** — Badge **`Unverified`**.
  - `"Vehicle Insurance"` — `"Commercial/delivery use coverage"` — **`Re upload`** — Badge **`Unverified`**.
  - `"PUC Certificate"` — `"Pollution Under Control"` — **`Upload`** — Badge **`Unverified`**.
- **NET-NEW doc type:** `"PUC Certificate"` (Pollution-Under-Control) is **not** in the current `KycDocType` union (which has `rc`/`insurance` but no PUC). Add `"puc"` to `KycDocType` if account doc-review is to reuse it → see §4b note + §3 gap. (Also note `Re upload` on an `Unverified` row here — so `Re upload` vs `Upload` may key off "has a prior upload" rather than strictly "verified"; confirm the rule → OQ-3.)
- **Components / Data:** identical to H2 — REUSE the shared doc-review screen + `KycReviewRow[]`.

### G1 — Help & Support  (`332:16190`)  — **deepened (Wave-3, via screenshot — OQ-8 largely RESOLVED)**
> **CORRECTION to §1/§8:** §1 called this a "Help / Verification panel … content TBD" and OQ-8 said the structure was unclear. **It is actually a FULLY designed Help & Support screen** with real, buildable structure (only the FAQ *answer bodies* are lorem placeholder). It is NOT a verification-layout panel and NOT empty.
- **Regions, in order:**
  1. Status bar → App bar = **nav variant, back ← only** (NO help "?" here — this IS the help screen).
  2. **Title block** (left-aligned): H (Manrope Bold ~24, black) `"Help & Support"`; sub (Manrope Regular ~14, grey) `"Need Help? Reach Us Anytime via Call or WhatsApp"`.
  3. **Call Support card-row** (white `card.tsx`, `rounded-12`, `grey-200` border, 12px pad): label `"Call Support"` (Manrope Medium 16, black) + trailing round **green phone IconButton** (soft olive/brand-50 bg) — **SAME `CallSupportRow` pattern as C7/C9/E1** (ListRow + IconButton). REUSE.
  4. **Section label** (Manrope Bold ~14, black): `"FAQ"`.
  5. **FAQ accordion list** — stacked rows separated by `grey-200` hairline dividers, each: question (Manrope Medium ~14, black) + trailing **chevron** (down = collapsed, up = expanded). Expanded rows reveal a body paragraph (Manrope Regular, `text-grey`). **Questions (exact copy, in order):**
     - `"How do I log in to the app?"` (collapsed)
     - `"Can I use the app on multiple devices?"` (collapsed)
     - `"How do I mark my attendance?"` (collapsed)
     - `"Forgot to check in for your shift?"` (collapsed)
     - `"How do I settle COD payments?"` (**expanded** — body is **lorem placeholder**: "Magnesium is a vital micronutrient for the synthesis of the hormone serotonin…" → real answer copy NOT written yet → OQ-8 residual).
     - `"How can I view my earnings?"` (collapsed)
- **States:** item collapsed / expanded (single-open accordion shown; whether multi-open allowed is unspecified → minor, default single-open). No empty/error/loading state designed.
- **Routing:** PROPOSED route `/rider/help`. Reached from the **AppBar "?" `onHelp`** on every screen (currently a no-op on all built AppBars — wire it to navigate here). Also note: the WhatsApp affordance in the subtitle has **no visible control** in this frame (only Call Support has a button) → OQ-8 residual.
- **Components:** ScreenScaffold, StatusBar, AppBar (nav, back-only), title block, **CallSupportRow** (REUSE — ListRow + IconButton), `"FAQ"` section label, **Accordion / FaqList** (BUILD-NEW — see §4d: question rows + chevron toggle + collapsible body). The FAQ bodies are real placeholder text → must be supplied as data.
- **Data:** `HelpContent` `{supportPhone, whatsappNumber?, faqs: {question, answer}[]}` — new lightweight contract (§4b). FAQ answer copy is a content gap (OQ-8).

> Capture/Scan/Verification/Loader screens (C4/C5, F5 capture/verify, A7) are device-surface or transient screens; re-fetch their node-ids when building. Camera/scanner is likely a native bridge (OQ-9).

---

## 4e. PICKUP & ACCOUNT ROUTING MAP  (Wave-3 — PROPOSED routes; transitions inferred, file shows screens not wiring)

### Pickup state machine (Flow F)
**Key fact (Wave-3):** the pickup flow is **ONE screen (F1) driven by state** plus three SHARED surfaces (camera, success, list) that are reused from C/E. F2/F3/F4 are NOT separate screens — they are progressive states of F1.

```
E2/F5-Assigned list (587:31407 / 531:17963)  ── [Start Pickup] ──▶  F1 "Scan Tracking ID of the Orders" (531:15739)
                                                                       │
   F1 is a single screen with a list of order rows. Per order row:    │
     ┌──────────────────────────────────────────────────────────────┘
     │  [row: Scan] ──▶ CameraMockSurface live (531:17362 = C4)
     │                     └─ scan barcode ─▶ back to F1 in SCANNED state (F2 531:15829):
     │                          preview shows barcode · tracking input filled + green check · row.scanned=true
     │  [row: Capture Image] ──▶ CameraMockSurface live (531:17362) → review state (531:17391, retake/✓)
     │                     └─ confirm photo ─▶ back to F1 in CAPTURED state (F3 531:15922):
     │                          row edit-slot shows captured thumbnail · row.captured=true
     │
     ▼  when ALL rows scanned && captured  →  F1 ENABLED state (F4 531:17162):
        checkbox "10 Orders have been Picked Up" checked · "Complete Pickup" CTA enabled
                                                                       │
                                                  [Complete Pickup] ──▶  F5 success (531:17554 = C5 SuccessSeal)
                                                                          "Orders picked successfully!" + [View Orders] → list
```

**F5 REUSE verdicts (decisive):**
| F5 node | What it is | Verdict |
|---|---|---|
| `531:17362` | live native camera (parcel label) | **REUSE C4 `CameraMockSurface`** — pixel-identical to `531:17034`. No new build. |
| `531:17391` | camera *review/captured* state (retake ↻ + confirm ✓) | **EXTEND `CameraMockSurface`** — add `mode:"live"|"review"` prop (review row = retake/confirm). NET-NEW: this state was undesigned in C4 but IS designed here; benefits C4/C9/E proof capture too. |
| `531:17554` | pickup success | **REUSE C5 `SuccessSeal`** — title `"Orders picked successfully!"` rendered **near-black, NOT C5 Forest green** → add a title-color prop (OQ-14). |
| `531:17963` | pickup "Assigned" list | **REUSE E2/C1 `OrderCard` list** — = `587:31407`; CTA `"Start Pickup"` via `RiderOrderType="Pickup"`. No new build. |

**PROPOSED pickup routes** (under `src/app/(rider)/rider/`):
```
orders/ (or returns/)                  reuse the existing list with tab="Assigned" & type filter → E2/F5 list (EXISTS as orders/)
orders/[id]/pickup/page.tsx            F1 pickup screen (single stateful screen; F2/F3/F4 = its states)   (PROPOSED)
  └─ Scan / Capture per row → reuse orders/[id]/capture (C4 CameraMockSurface)  ← REUSE existing route/overlay
  └─ Complete Pickup → reuse orders/[id]/verify (C5)  with successCopy="Orders picked successfully!"  ← REUSE
```
> The existing `orders/[id]/capture/` and `orders/[id]/verify/` routes (built for delivery) are **reusable for pickup** — only the success copy (+ title color) and the per-order capture context differ. The only genuinely pickup-specific screen to build is **F1** (`.../pickup/`).

### Account routing (Flow H)
```
BottomTabBar "Profile" ──▶ /rider/account  (H1 — REPLACE the current stub: src/app/(rider)/rider/account/page.tsx)
   ├─ "Identity & Financial Documents" ──▶ /rider/account/documents/identity  (H2 332:19026 "Identity Verification")
   └─ "Vehicle & Compliance Documentation" ──▶ /rider/account/documents/vehicle (H3 332:19070 "Vehicle Verification")
        (H2/H3 = ONE shared doc-review screen, parameterised by {title, subtitle, rows}; same archetype as KYC A3)
   └─ "Logout" → auth flow (out of scope)
   └─ each doc row "Upload"/"Re upload" → reuse /rider/kyc/[docType] upload screen (A2) in an account context (PROPOSED)
```
> **PROPOSED:** `/rider/account/documents/[group]` with `group ∈ {identity, vehicle}` driving the shared doc-review screen — mirrors the §4a decision to keep ONE review archetype. The current `account/page.tsx` is an EmptyState **stub to REPLACE** with H1.

### Help routing (Flow G)
```
AppBar "?" onHelp (EVERY built AppBar — currently a no-op everywhere) ──▶ /rider/help  (G1 Help & Support)
```
> **Wiring task:** every built screen's AppBar passes (or omits) `onHelp`; today no screen wires it. When G1 ships, point all `onHelp` handlers at `/rider/help`. The Help screen's own AppBar is **back-only** (no recursive "?").

---

## 5. EXISTING-CODE VERDICT

**The current dashboard does NOT correspond to any screen in scope.** It is a desktop web dispatcher console; the Figma scope is a mobile rider app. There is no extend path — these are different surfaces of the same product.

- `src/app/(dashboard)/dashboard/page.tsx`, `(dashboard)/layout.tsx` → **keep as-is** (out of scope; serves the dispatcher).
- **Build the rider app as a new route tree** (e.g. `src/app/(rider)/…`) with its own layout (mobile frame, bottom tab bar). **Do not rewrite the dashboard.**
- **Reuse from the repo:** the **data layer pattern** (`src/types/dashboard.ts` API-contract interfaces + `src/lib/dashboard-mock.ts` mock-then-swap-fetch) is excellent — replicate it for rider types (`src/types/rider.ts`, `src/lib/rider-mock.ts`). Reuse `cn`, the shadcn primitives (as EXTEND bases), and the brand green already present (`#18532F`).
- **Do NOT reuse:** the dashboard's arbitrary-pixel Tailwind style (`h-[93px]`, `text-[24px]`, hardcoded hex). Rider app must be token-first and use the standard Tailwind spacing scale (OQ-6).
- **Theme work is a prerequisite** (§3): add forest-green primary, Manrope, surface/beige tokens, status-banner colors to `globals.css` before screens.

---

## 6. DEPENDENCY GRAPH

```
TIER 0 — Theme & tooling (blocks everything)
  └─ globals.css tokens (forest-green primary, green-900, olive/brand-50, beige-100, ink, text, light-grey,
     status banner yellow/orange/blue, radius-full)  +  Manrope font (next/font) + text-style utilities
  └─ rider data layer: src/types/rider.ts, src/lib/rider-mock.ts (clone dashboard pattern)
  └─ rider route group + mobile layout: src/app/(rider)/layout.tsx

TIER 1 — Shared shell (blocks all screens)
  └─ Mobile screen scaffold · Status bar · App bar (back/help) · Bottom tab bar · Sticky bottom CTA bar

TIER 2 — Shared primitives (extend/build; block screens that use them)
  └─ Primary pill button · Outline pill button · Icon button   (button.tsx EXTEND)
  └─ Card (EXTEND) · Status banner · Segmented tabs (tabs.tsx EXTEND) · Badge (EXTEND)
  └─ Text input (input.tsx EXTEND) · OTP input · Radio group · Upload dropzone · Checkbox
  └─ Order card · Counter tile · List row · Empty state · ETA pill · Progress stepper · Avatar(REUSE)

TIER 3 — Screens (leaf; depend on Tiers 0–2)
  A (onboarding/KYC) · B (home/shift) · C/D (delivery ±OTP) · E (returns) · F (pickup) · G (help) · H (account)
```
Rule: nothing in Tier 3 starts until its Tier-1/2 dependencies exist. Order/Delivery (C) and Pickup (F) are the heaviest; Account (H) and Home (B) are mostly composition of Tier-2.

---

## 7. SUGGESTED PILOT (happy path, 5 screens)

Goal: exercise the full token/theme setup, the shared shell, and the two most-reused composite components before scaling to all 8 flows.

1. **A1 Splash / Get Started** (`303:6678`) — smallest screen; validates theme (green pill, brand wordmark, full-bleed image) end-to-end.
2. **B1 Home / Shift — GREEN** (`325:11695`) — validates app bar, **status banner**, empty state, card, time tiles, both pill variants, **bottom tab bar**. The home base of the app.
3. **C1 Orders list** (`531:17590`) — validates **segmented tabs** + **order card** (the most repeated list pattern across C/D/E/F).
4. **C2 Order detail / Out for Delivery** (`531:15569`) — validates header card, ETA pill, icon buttons, **radio group**, sticky dual-CTA. Core of the delivery job.
5. **C7 Enter OTP** (`531:18100`) — validates **OTP input** + keypad + the "complete delivery" terminal step (happy-path completion).

**Why this set:** A1→B1→C1→C2→C7 is a coherent demo-able slice (open app → see shift → pick an order → deliver → confirm OTP) that forces every Tier-0/1/2 dependency to be real. Pilot surfaces the big risks cheaply: Manrope loading, forest-green theme migration, status-banner color gaps, and whether the team builds token-first (vs the dashboard's arbitrary-px style). **Get user go-ahead before anything beyond these 5** (onboarding's 35+ upload frames, the issue/return clusters, camera/scan).

---

## 8. OPEN QUESTIONS (need human decision)

- **OQ-1 (scope / architecture):** Confirmed — the Figma scope is the **mobile rider app**, a different product from the repo's **desktop dispatcher dashboard**. Confirm we are building the rider app as a **new mobile route tree** (not modifying the dashboard), and confirm target: responsive web (mobile-first) vs. eventual React Native? The frames are native-styled (iOS status bar, keypad). This changes everything.
- **OQ-2 (B2B onboarding cluster): RESOLVED (Wave-4, 2026-06-04).** Investigated all 13 frames via screenshots. **Verdict: these are the rider app's MISSING pre-KYC entry/registration steps** (phone-OTP login, email-OTP login alt, Complete Profile, Select Home Store) — NOT a separate B2B product and NOT junk. The "B2B Onboarding Flow Design" frame name is a misleading author label. **They belong in `src/app/(rider)/` (a new `rider/onboarding/*` branch BEFORE the welcome→kyc chain).** Full spec: **§1-A6 VERDICT**, **§4 A0** (5 canonical screens A0a–A0f), **§4a-A0** routing, **§4b-A0** contracts, **§4d-A0** components (heavy reuse: OtpInput verbatim; only StoreSelectCard is genuinely new), **§3-A0** (no new tokens/fonts). Frame `303:6506` was misfiled into this cluster — it is the Identity Verification doc-review screen (= A3/H2), build there. Residual decisions split out as OQ-2a/OQ-2b below.
- **OQ-2a (A0 missing states):** No **error/edge states** are designed for the entry chain: invalid phone/email, OTP send-failed, **incorrect OTP** (reuse the built `OtpInput.error` + Toast error pattern), profile validation errors, A0f empty-search / no-stores-nearby, and the **returning-rider resume** behavior (where A0 short-circuits to). Also confirm the A0f selected-store highlight hex (`get_variable_defs` on `303:6467`). Need product/design decisions before building these branches.
- **OQ-2b (A0 phone-vs-email channel):** Two login tracks exist (A0a phone `303:6215`, A0c email `303:6579`) but **no toggle/"use email instead" control is shown** in any frame. Are both channels offered, mutually exclusive, or is one a fallback? How does the rider switch? And on A0e Complete Profile, when the rider logged in via email, is the email field prefilled/hidden? Confirm the channel model + switch UI.
- **OQ-3 (KYC states): partial evidence found (2026-06-04).** A2 upload has clearly designed **empty → upload-picker sheet → verifying (inline spinner) → uploaded → uploaded-with-Re-Upload** states (sampled from DL `304:12615` + PAN `304:7827`). **Error/rejected/too-large states are still NOT designed.** The only error-adjacent artifact is a toast frame literally named **"Couldn't save instructions.Please try again."** whose *visible* text is the success copy (`"… verified successfully"`) — i.e. the error toast variant is unfinished. A3/A4/A5 have **no** error states. Decision still needed: validation/rejection UI (too-large file, wrong type, OCR mismatch, doc rejected by ops). PROPOSED interim: reuse the toast slot for an error message (red) + a red helper line under the offending dropzone/input; reflect via `KycUploadStatus = "rejected"` + `KycDocUpload.message`.
- **OQ-4 (status colors): RESOLVED (sampled from design 2026-06-04).** Banner colors are still **not** Figma variables, so the values below are sampled hex that must be added to `globals.css` as **named aliases** (commented as design-sampled gaps), not hardcoded in components. Key finding: **the frame color-names are wrong** — the banner color is keyed by rider *state*, and the labels in the frame names ("GREEN"/"YELLOW"/"ORANGE") do not match the actual strip fills. In all states the dot + text are the brand green `#18532F`.
  - **Active · Idle / In-store** (frame `325:11695`, mislabeled "GREEN"): banner bg **`#FFE7A2`** (amber), text/dot **`#18532F`**.
  - **Active · On-Delivery** (frame `325:11519`, mislabeled "YELLOW"): banner bg **`#D6ECC0`** (light green), text/dot **`#18532F`**.
  - **Inactive / Location-unknown** (frame `325:11651`, mislabeled "ORANGE"): banner bg **`#FFDADA`** (red/pink), text/dot **`#18532F`**; companion alert card bg **`#FFCCCC`**.
  - **Out-for-Delivery (BLUE):** **does not exist.** The "(BLUE)" order-detail frames (`531:15569`, `587:26695`) have **no status strip** — just an app bar. Their header card is `surface-olive #E9F0E2`; the dark ETA pill is `surface-ink #1E1E1C` (text `#FEFEFE`); the sticky-CTA top border is `linen #E4DBC3`. **If a blue out-for-delivery banner is genuinely required, it must be designed/provided** — no blue token can be sampled.
  - **Olive time-window chip** (order card `531:17590`): already token-backed — bg `surface-olive #E9F0E2`, 1px border `brand-100 #B7CABF`, text `text-brand-1 #18532F`. Not a new gap.
  - **Dashboard palette overlap:** these warm/amber/red banner backgrounds are tints, not the dashboard's saturated `STATUS_COLORS` (amber/orange/red/green/blue); do not reuse the dashboard map — define fresh banner aliases.
- **OQ-5 (token hygiene):** The variable set leaks **Material 3 / M3 tokens** (`M3/sys/light/on-surface`, `Schemes/On Surface`) and iOS-system colors alongside the FreshTerra system — likely accidental. Which token system is canonical for new code? (Recommend FreshTerra `Foundation/*` + `Text Color/*`.)
- **OQ-6 (style convention conflict):** Existing dashboard uses **arbitrary pixel Tailwind + hardcoded hex** everywhere (`h-[93px]`, `#18532F`, `STATUS_COLORS` map). Skill rules require **tokens-only**. Confirm the rider app should be token-first (recommended) and that we won't retrofit the dashboard.
- **OQ-7 (empty/error/loading per list):** Orders list, pickup list — what do empty Active/Assigned/History tabs and load/error states look like? Only populated states shown.
- **OQ-8 (Help content): LARGELY RESOLVED (Wave-3, 2026-06-04).** `332:16190` is a **fully designed "Help & Support" screen** (NOT an empty/verification panel as §1 implied). Structure is buildable (see §4 G1): title + "Need Help? Reach Us Anytime via Call or WhatsApp" sub + a **Call Support** card-row (phone IconButton) + a **"FAQ" accordion** of 6 questions (exact copy captured in §4 G1). **Residual gaps:** (a) FAQ **answer bodies are lorem placeholder** ("Magnesium is a vital micronutrient…") — real answer copy needed; (b) the subtitle promises **WhatsApp** but there is **no WhatsApp control** in the frame (only Call Support) — confirm whether a WhatsApp button/link is expected; (c) accordion single-open vs multi-open unspecified (minor; default single-open). Wire every AppBar `onHelp` "?" → `/rider/help`.
- **OQ-14 (success-title color inconsistency — Wave-3):** the C5 delivery/return success heading uses **Forest `#0B492B`** (green), but the F5 **pickup** success heading "Orders picked successfully!" (`531:17554`) is rendered in **near-black**, not green. Is this an intentional differentiation or a design inconsistency? It forces a `titleColor`/`tone` prop on `SuccessSeal`. Confirm the canonical rule (recommend: same Forest green for all success screens unless product wants otherwise).
- **OQ-15 (account doc-review upload target + "Re upload" rule — Wave-3):** H2/H3 doc rows show two button styles — borderless **`Re upload`** vs outline **`Upload`**. On H3 a row with **`Unverified`** status shows **`Re upload`**, so the rule is likely "has a prior upload" rather than strictly "verified" — confirm. Also: where do these Upload/Re-upload taps go — reuse the KYC A2 `/kyc/[docType]` upload screen in an account context, or a separate account-upload flow? And does account doc-review need the `"puc"` (PUC Certificate) doc type added to `KycDocType`? (It appears on H3 but not in the current union.)
- **OQ-9 (camera / scanner / OTP source):** Capture (`531:17034`), Scan code (`531:15829`), and OTP-detect screens imply **device camera + barcode scan + WhatsApp OTP auto-read**. Are these real native integrations, web `getUserMedia`, or static mock for now? Affects pilot scope.
- **OQ-10 (duplicate variants):** ~110 frames collapse to ~28 canonical screens; many are pixel-dup variants (e.g. three identical "KYC Step 3/3"). Confirm we build canonical + state props and ignore exact-duplicate frames rather than 1 component per frame.
- **OQ-11 (data / API):** No API contract exists for rider endpoints (shifts, orders, pickup, KYC upload, OTP verify). Should we author rider `types/` + mock following the dashboard pattern, with TODO fetch stubs, pending real endpoints?
- **OQ-12 (delivery/return flow gaps — Wave-2):** Several flow details are **not designed**: (a) C3 wrong-parcel / tracking-ID-mismatch error; (b) C9/E5 **submit CTA copy** ("Submit"/"Report Issue"?) and the **landing after issue-submit** (back to verification? to C1 with order flagged?); (c) E1 **ADD → added/qty-stepper** state and the **empty "no returnable items"** state; (d) E2 whether an **Assigned-state badge** exists (none in the populated frame); (e) whether **capture & verify are routes or states/overlays** (esp. the native-camera mock). Need product/design decisions before building these branches.
- **OQ-13 (C2 sub-line copy conflict — Wave-2):** The built C2 shows "Call before arriving / Inform the customer before reaching", but the designed C8 frame (`533:29336`) shows **"Call before arriving / Gate code 1234"** (a gate-access code). Which is canonical? If gate code, add a `gateCode?` field + render it on C2/C8/E4.
```
