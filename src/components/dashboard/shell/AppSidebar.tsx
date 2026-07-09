"use client";

// ─────────────────────────────────────────────────────────────────────────────
// AppSidebar — WP-T1a (shell)
// Icon rail (collapsed, ~73px) that EXPANDS ON HOVER (and on focus-within for
// keyboard users), OVERLAYING the page content so the main column does NOT
// reflow. Spec refs: §3 AppSidebar, §5.2 (expanded nav items + bottom online-
// riders slot), §7 Tier 1, OQ-2 (hover-only transient) / OQ-3 (nav mapping).
//
// Supervisor decisions baked in:
//   • Default = icon rail; expands on hover OVER content (absolute overlay).
//   • Nav mapping = spec's PROPOSED canonical set: Deliveries / Riders / Settings
//     (§5.2 expanded sidebar). Gap-comments mark the OQ-3 ambiguities.
//
// Tokens only (WP-T0 utilities): brand-500/grey-200/text-grey/text-secondary,
// radius-md/radius-chip/radius-panel. No hex, no arbitrary [Npx] except the two
// spec-exact rail/expanded widths (gap-commented below).
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Package, Users, Settings, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadSession, type StaffRole } from "@/lib/auth/session";

export interface NavItem {
  /** Visible label shown when the rail is expanded. */
  label: string;
  /** Route the item links to (matched against usePathname for active state). */
  href: string;
  /** lucide-react icon component. */
  icon: LucideIcon;
}

export interface OnlineRiderStats {
  /** Bottom slot (§5.2): "Total Online Riders" headline count. */
  totalOnline: number;
  inStore: number;
  enRoute: number;
}

export interface AppSidebarProps {
  /**
   * Nav items, top → bottom. Defaults to the spec's PROPOSED canonical mapping
   * (§5.2 / OQ-3): Deliveries → /dashboard, Riders → /riders, Settings → /settings.
   */
  items?: NavItem[];
  /** Optional bottom slot data (§5.2). Only rendered on the expanded form. */
  onlineRiders?: OnlineRiderStats;
  className?: string;
}

// OQ-3 GAP: Express Hub icon rail shows package/users/truck, but the expanded
// sidebar in §5.2 is labelled Deliveries / Riders / Settings. Per supervisor
// decision we follow the labelled (canonical) set and map "Settings" to the
// gear icon (not "truck"). Routes follow §2 screen inventory.
export const DEFAULT_NAV_ITEMS: NavItem[] = [
  { label: "Deliveries", href: "/dashboard", icon: Package },
  { label: "Riders", href: "/riders", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
];

/** True when `href` is the active route (exact match or a nested sub-route). */
function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  return pathname.startsWith(href + "/");
}

export function AppSidebar({
  items = DEFAULT_NAV_ITEMS,
  onlineRiders,
  className,
}: AppSidebarProps) {
  const pathname = usePathname();

  // Detail pages (Order details /orders/:id, Rider Profile /riders/:id) render a
  // taller TopBar (variant="detail": min-h-[48px] py-2 + a title-over-badges
  // cluster ⇒ ~66px) than the flat 48px "page" header used on the list screens.
  // Match the logo block to that height so its bottom border stays flush with the
  // navbar's on those pages. List/board routes keep the 48px header.
  const isDetailHeader = /^\/(orders|riders)\/[^/]+$/.test(pathname ?? "");

  // undefined = not yet hydrated (server + first client render both use undefined
  // so the HTML matches). After useEffect the real role is set and items re-filter.
  const [role, setRole] = useState<StaffRole | null | undefined>(undefined);
  useEffect(() => {
    setRole(loadSession()?.role ?? null);
  }, []);

  // When role is undefined (pre-hydration) show all items so server and client
  // render identical HTML. Items are filtered correctly once useEffect fires.
  // PRD: Settings = Store Manager + Admin only. All other nav items visible to every role.
  const visibleItems = role === undefined
    ? items
    : items.filter((item) => {
        if (item.href === "/settings")
          return role === "lm_store_manager" || role === "lm_ops_admin";
        return true;
      });

  return (
    // Outer slot reserves the rail's gutter in normal flow. It is 73px collapsed
    // and GROWS to the expanded width on hover/focus, so the main column reflows
    // (content is pushed right) rather than being overlaid. The inner <nav> fills
    // the slot at both widths. w-[73px]/260px: spec-exact rail widths (§3 / §5.1).
    <div
      className={cn(
        "group relative z-30 h-full w-[73px] shrink-0",
        "transition-[width] duration-200 ease-out",
        "hover:w-[260px] focus-within:w-[260px]",
        className,
      )}
    >
      <nav
        aria-label="Primary"
        className={cn(
          // Absolute overlay: collapsed width by default, expanded on hover or
          // when any descendant is focused (keyboard accessibility).
          "absolute inset-y-0 left-0 flex h-full w-[73px] flex-col",
          "border-r border-grey-200 bg-background",
          "overflow-hidden transition-[width] duration-200 ease-out",
          // EXPANDS ON HOVER / FOCUS-WITHIN. w-[260px]: spec-exact expanded
          // width (Figma 259px → 260px). Arbitrary px is spec-sanctioned.
          "group-hover:w-[260px] focus-within:w-[260px]",
        )}
      >
        {/* Logo header — aligns with the TopBar height. Flat 48px on list/board
            pages; grows to 66px on the detail pages (Order details / Rider Profile)
            whose "detail" TopBar is taller, keeping the rail header flush with the
            navbar baseline across the app. */}
        <div
          className={cn(
            "flex shrink-0 items-center border-b border-grey-200 px-[16px]",
            isDetailHeader ? "h-[66px]" : "h-[48px]",
          )}
        >
          {/* Logo scales with the rail: small on the collapsed icon rail,
              enlarged when the rail expands (hover/focus-within), animating in
              step with the width transition (same 200ms ease-out). Header
              padding trimmed to 14px so the collapsed mark can use the full
              73px rail (73 − 2×14 = 45px). */}
          <Image
            src="/logo.png"
            alt="FreshTerra"
            width={40}
            height={40}
            style={{ height: "40px", minHeight: "40px" }}
            className="w-[40px] shrink-0 object-cover object-left transition-[width] duration-200 ease-out group-hover:!w-[140px] group-focus-within:!w-[140px]"
          />
        </div>

        {/* Nav items */}
        <ul className="flex flex-1 flex-col gap-2 px-[16px] py-3" role="list">
          {visibleItems.map(({ label, href, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  // FRES-796 follow-up: disable route prefetch on the nav rail. The
                  // sidebar is on EVERY dashboard page and its links are always
                  // in-viewport, so App Router prefetched Dashboard + Riders +
                  // Settings on every load/refresh — and each target is a server
                  // component, so the prefetch silently ran that route's full data
                  // fetch set (metrics/orders/riders/store list/…) in the background.
                  // prefetch={false} defers the fetch to an actual click, so landing
                  // on a page only fires that page's own calls.
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  // After a MOUSE click the link keeps :focus, and focus-within
                  // would hold the rail open after the cursor leaves. Blur on
                  // pointer activation (e.detail > 0) so the rail collapses on
                  // mouse-out; keyboard activation (Enter, detail === 0) keeps
                  // focus for a11y.
                  onClick={(e) => {
                    if (e.detail > 0) e.currentTarget.blur();
                  }}
                  className={cn(
                    "flex h-[40px] items-center gap-3 rounded-md px-[8px]",
                    "text-sm font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2",
                    "focus-visible:ring-brand-500 focus-visible:ring-offset-1",
                    active
                      ? // Active = forest-green (brand) fill (§3).
                        "bg-brand-500 text-status-fg"
                      : "text-text-secondary hover:bg-brand-50 hover:text-brand-500",
                  )}
                >
                  <Icon
                    className="h-6 w-6 shrink-0"
                    strokeWidth={active ? 2.25 : 2}
                    aria-hidden="true"
                  />
                  {/* Label fades/slides in as the rail expands. Hidden from AT
                      when collapsed-but-visible is avoided via whitespace; the
                      title attr + icon keep the link labelled when collapsed. */}
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate whitespace-nowrap",
                      "opacity-0 transition-opacity duration-150",
                      "group-hover:opacity-100 group-focus-within:opacity-100",
                    )}
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Bottom slot — online-rider stats (§5.2). Full-width footer with a 1px
            top border, fixed 113px height, 17px top / 16px side padding, 8px gap
            (Figma). Only meaningful on the expanded form, so it fades in with the
            labels. */}
        {onlineRiders && (
          <div
            className={cn(
              "flex h-[113px] flex-col gap-2 border-t border-grey-200 bg-background px-4 pt-[17px]",
              "opacity-0 transition-opacity duration-150",
              "group-hover:opacity-100 group-focus-within:opacity-100",
            )}
            aria-hidden="true"
          >
            <p className="text-xs font-medium text-text-secondary">
              Total Online Riders
            </p>
            <p className="text-2xl font-bold leading-none text-black">
              {onlineRiders.totalOnline}
            </p>
            <div className="flex items-center gap-2 text-xs text-text-grey">
              <span>In-Store: {onlineRiders.inStore}</span>
              <span aria-hidden="true" className="h-3 w-px bg-grey-200" />
              <span>En Route: {onlineRiders.enRoute}</span>
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}

export default AppSidebar;
