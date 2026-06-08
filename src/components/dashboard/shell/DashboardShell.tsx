// ─────────────────────────────────────────────────────────────────────────────
// DashboardShell — WP-T1a (shell)
// Composition wrapper: AppSidebar (overlay icon rail) + TopBar + main content
// slot. Designed for (dashboard)/layout.tsx to adopt in WP-T2 — this WP does
// NOT edit the layout itself.
//
// Layout model: the sidebar reserves only its COLLAPSED gutter in flow and
// expands as an overlay (see AppSidebar), so `children` never reflow on hover.
// The main column owns the TopBar + a scrollable content region with the
// grey-100 page background (§5.1).
//
// Tokens only (WP-T0). No hex. No arbitrary px here.
// ─────────────────────────────────────────────────────────────────────────────

import { AppSidebar, type AppSidebarProps } from "./AppSidebar";
import { TopBar, type TopBarProps } from "./TopBar";
import { cn } from "@/lib/utils";

export interface DashboardShellProps {
  /** Props forwarded to AppSidebar (nav items, online-rider stats). */
  sidebar?: AppSidebarProps;
  /**
   * Props forwarded to the TopBar. When omitted, no TopBar is rendered (a screen
   * may supply its own header inside `children`).
   */
  topBar?: TopBarProps;
  /** Main page content. */
  children: React.ReactNode;
  /** Extra classes for the scrollable content region. */
  contentClassName?: string;
  className?: string;
}

export function DashboardShell({
  sidebar,
  topBar,
  children,
  contentClassName,
  className,
}: DashboardShellProps) {
  return (
    <div
      className={cn(
        "flex h-screen w-full overflow-hidden bg-grey-100",
        className,
      )}
    >
      <AppSidebar {...sidebar} />

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {topBar && <TopBar {...topBar} />}

        <main
          className={cn(
            "min-h-0 flex-1 overflow-auto bg-grey-100",
            contentClassName,
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default DashboardShell;
