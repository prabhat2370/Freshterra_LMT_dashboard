"use client";

// ─────────────────────────────────────────────────────────────────────────────
// TopBar — WP-T1a (shell)
// Page header bar. Spec refs: §3 TopBar/PageHeader, §5.1 (Express Hub: title +
// location selector + logout), §5.2/§5.4–5.8 (detail pages: back-arrow + title
// + status badges). Two shapes are unified behind one prop-driven component:
//   • "page"   — h≈93px, large title only on the left  (§5.1 Express Hub,
//                 §5.4 Rider management).
//   • "detail" — smaller, back-arrow + title + status-badge slot (§5.2 Order
//                 details, §5.5 Rider detail, §5.7 Settings, §5.8 Logs).
//
// OQ-3 / OQ-4 GAP (TopBar variance, §9): the right-side control set is
// inconsistent across frames — Express Hub design shows LocationSelector +
// Logout; the BUILT page.tsx additionally shows a Settings icon; detail pages
// show only back+title. This component takes the right-side controls as a
// `actions` slot + explicit `showLocation`/`onLogout` props so each screen
// supplies its own canonical set rather than us guessing one. LocationSelector
// is pure-display per §3 (no dropdown designed → OQ-4); `onLocationClick` is
// optional and left unwired by default.
//
// Tokens only (WP-T0). No hex. h-[93px]: spec-exact bar height (gap-commented).
// ─────────────────────────────────────────────────────────────────────────────

import Link from "next/link";
import { ArrowLeft, ChevronDown, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface LocationSelectorData {
  /** Truncated address shown in the chip (§3 LocationSelector). */
  address: string;
  /** When provided the chip becomes a DropdownMenuTrigger; content is rendered inside. */
  dropdownContent?: React.ReactNode;
  /** Optional click handler (used when no dropdownContent). */
  onClick?: () => void;
}

export interface TopBarProps {
  /** Page title (e.g. "Deliveries", "DN #12456"). */
  title: string;
  /**
   * "page"   = tall bar, title only (§5.1, §5.4).
   * "detail" = back-arrow + title + badges (§5.2, §5.5, §5.7, §5.8).
   */
  variant?: "page" | "detail";
  /** Back link/href for the "detail" variant back-arrow. */
  backHref?: string;
  /** Back click handler (used when `backHref` is not supplied). */
  onBack?: () => void;
  /**
   * Leading slot rendered between the back button and the title (e.g. the Rider
   * detail avatar — VISUAL-QA PV-02: the avatar LEADS the name/meta cluster).
   */
  leading?: React.ReactNode;
  /**
   * Status-badge slot rendered after the title on detail pages (§5.2: At Risk +
   * Out for Delivery badges, "Fresh Mart · Slot ..." meta). Caller supplies the
   * actual StatusBadge nodes (StatusBadge is WP-T2, out of this boundary).
   */
  badges?: React.ReactNode;
  /** LocationSelector chip data (§5.1). Omit on detail pages. */
  location?: LocationSelectorData;
  /** Logout handler — renders the Arrow-Exit icon button (§5.1) when provided. */
  onLogout?: () => void;
  /** Extra right-aligned controls (e.g. a Settings icon — see OQ-4 variance). */
  actions?: React.ReactNode;
  className?: string;
}

export function TopBar({
  title,
  variant = "page",
  backHref,
  onBack,
  leading,
  badges,
  location,
  onLogout,
  actions,
  className,
}: TopBarProps) {
  const isDetail = variant === "detail";

  return (
    <header
      className={cn(
        // h-[93px]: spec-exact bar height (§5.1). Detail pages render "smaller"
        // (§3) via reduced vertical padding while keeping a consistent baseline.
        "flex w-full shrink-0 items-center justify-between gap-4",
        "border-b border-grey-200 bg-background px-6",
        // Client feedback: compact 48px header across the app, flush with the
        // sidebar logo block (also 48px). Detail keeps min-h + small py so a
        // title+badges header (Order/Rider detail) can still grow past 48px
        // instead of clipping; badge-free detail pages (Settings/Logs) sit at 48.
        isDetail ? "min-h-[48px] py-2" : "h-[48px]",
        className,
      )}
    >
      {/* Left: (back) + title + badges */}
      <div className="flex min-w-0 items-center gap-4">
        {isDetail && (backHref || onBack) && (
          backHref ? (
            <Link
              href={backHref}
              // FRES-796 follow-up: prefetch={false}. This back link is on every
              // detail/log page and its target (list or parent detail) is a
              // server component, so prefetch ran that route's data fetches in the
              // background on every detail view. Defer to the click.
              prefetch={false}
              aria-label="Go back"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
                "text-black transition-colors hover:bg-grey-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
                "text-black transition-colors hover:bg-grey-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          )
        )}

        {/* VISUAL-QA (PV-02): leading slot (e.g. avatar) precedes the title. */}
        {leading && <div className="flex shrink-0 items-center">{leading}</div>}

        {/* Detail variant: title stacked above badges (Figma: vertical, gap 16px) */}
        {isDetail && badges ? (
          <div className="flex min-w-0 flex-col gap-[6px]">
            <h1 className="truncate text-2xl font-semibold leading-[100%] tracking-[0px] text-black">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-2">{badges}</div>
          </div>
        ) : (
          <h1
            className={cn(
              "truncate font-semibold text-black",
              "text-2xl",
            )}
          >
            {title}
          </h1>
        )}
      </div>

      {/* Right: location selector + actions + logout */}
      <div className="flex shrink-0 items-center gap-2">
        {location && (
          location.dropdownContent ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex h-[33px] items-center gap-[5px] rounded-[length:var(--radius-chip)]",
                    "border border-grey-200 bg-background px-3",
                    "transition-colors hover:bg-grey-50",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  )}
                >
                  <span className="text-xs font-normal leading-[140%] text-black">{location.address}</span>
                  <ChevronDown className="h-[14px] w-[14px] shrink-0 text-text-grey" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[220px]">
                {location.dropdownContent}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <button
              type="button"
              onClick={location.onClick}
              className={cn(
                "flex h-[33px] items-center gap-[5px] rounded-[length:var(--radius-chip)]",
                "border border-grey-200 bg-background px-3",
                "transition-colors hover:bg-grey-50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <span className="text-xs font-normal leading-[140%] text-black">{location.address}</span>
              <ChevronDown className="h-[14px] w-[14px] shrink-0 text-text-grey" aria-hidden="true" />
            </button>
          )
        )}

        {actions}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            className={cn(
              "flex h-[33px] w-[33px] items-center justify-center rounded-md",
              "text-black transition-colors hover:bg-grey-100",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
            )}
          >
            <LogOut className="h-[18px] w-[19px]" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}

export default TopBar;
