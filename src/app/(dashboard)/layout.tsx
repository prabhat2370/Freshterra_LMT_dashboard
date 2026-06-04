// ─────────────────────────────────────────────────────────────────────────────
// (dashboard)/layout.tsx — shared shell for every dashboard route (WP-T2).
//
// Spec refs: §6.5 (lift AppSidebar into the layout), §7 Tier 1, §5.2 (expanded
// sidebar bottom slot = online-rider stats), DELIVERABLE #1.
//
// Provides SIDEBAR + MAIN only. Each PAGE renders its own <TopBar> because the
// title/variant varies per screen (§5.1 "Deliveries" vs §5.2 "DN #12456" …).
// Mounts <Toaster /> once here so all dashboard routes (incl. Dev B's reassign
// flow) can fire toasts.
//
// Boundary: this file + dashboard/** are DEV A's. AppSidebar/TopBar/StatCard/…
// are merged shared primitives consumed read-only via their public APIs.
//
// Tokens only — no raw hex, no arbitrary [Npx] (sidebar's spec-exact rail widths
// are gap-commented inside AppSidebar, not here).
// ─────────────────────────────────────────────────────────────────────────────

import { AppSidebar } from "@/components/dashboard/shell/AppSidebar";
import { Toaster } from "@/components/ui/sonner";
import { MOCK_RIDER_COUNTS } from "@/lib/dashboard-mock";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // §5.2 expanded-sidebar bottom slot. The Express Hub sidebar shows online-rider
  // stats; sourced from the canonical rider counts (In-Store / En Route map onto
  // the In Store / Busy shift buckets — the only live counts the data layer
  // exposes; total = their sum). Data via dashboard-mock accessor, no inline copy.
  const onlineRiders = {
    totalOnline: MOCK_RIDER_COUNTS.inStore + MOCK_RIDER_COUNTS.busy,
    inStore: MOCK_RIDER_COUNTS.inStore,
    enRoute: MOCK_RIDER_COUNTS.busy,
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-grey-100">
      <AppSidebar onlineRiders={onlineRiders} />

      {/* Main column — each page supplies its own TopBar + body. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>

      {/* Single Toaster for all dashboard routes (§ DELIVERABLE #1). */}
      <Toaster />
    </div>
  );
}
