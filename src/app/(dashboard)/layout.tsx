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
import { AuthGate } from "@/components/auth/auth-gate";
import { Toaster } from "@/components/ui/sonner";
import { fetchRiderShiftCounts } from "@/lib/services";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // §5.2 expanded-sidebar bottom slot. Online-rider stats from the service layer.
  // In-Store = Available + Assigned (both physically in the store geofence);
  // En Route = In Route (out_for_delivery); total = all on-shift buckets.
  const counts = await fetchRiderShiftCounts();
  const onlineRiders = {
    totalOnline: counts.available + counts.assigned + counts.inRoute,
    inStore: counts.available + counts.assigned,
    enRoute: counts.inRoute,
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-grey-100">
      {/* Redirects to /signin when unauthenticated (live mode only). */}
      <AuthGate />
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
