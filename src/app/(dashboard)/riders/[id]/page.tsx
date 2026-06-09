// ─────────────────────────────────────────────────────────────────────────────
// Rider detail / Port View — spec §5.5 (`585:33762`, frame "Port View"), screen
// #6, complexity L. DEV D deliverable. Boundary: src/app/(dashboard)/riders/[id]/**
// ONLY (new).
//
// Server component: decodes the route param (decodeURIComponent → fetchRiderDetail
// lookup → notFound() on unknown). Rider ids are like "R-1001" (no '#'), but the
// route segment is still decoded and ALL id-bearing navigation hrefs are
// encodeURIComponent'd (HOUSE RULE — two prior id-encoding bugs), mirroring the
// built order page (§5.10 routing).
//
// Shell contract: Dev A's (dashboard)/layout.tsx provides the SIDEBAR + MAIN
// column only. This page renders ONLY its own <TopBar variant="detail"> (back →
// /riders, title = rider name, badges = Active + R-1001 · ★rating meta) plus the
// body. We do NOT edit the layout / render a second shell.
//
// All interactive regions (tabs, Update-Attendance drawer trigger) live in the
// client view (./port-view). This file is a thin server wrapper: data fetch +
// TopBar + delegate.
//
// Tokens only (§4). Reuses shared primitives (TopBar, StatusBadge, Avatar,
// StatCard, DataTable, the existing UpdateAttendanceDrawer). No hex, no forks.
// ─────────────────────────────────────────────────────────────────────────────

import { notFound, redirect } from "next/navigation";
import { Star } from "lucide-react";

import { TopBar } from "@/components/dashboard/shell/TopBar";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { fetchRiderDetail } from "@/lib/dashboard-mock";
import type { RiderDetail } from "@/types/dashboard";
import { PortView } from "./port-view";

// Mirrors the fetch* service pattern (§6): the mock returns a single canned
// profile and never rejects, so a "not found" is modelled by guarding on a
// missing/blank id. Swapping mock → GET /api/riders/:id (returning null on 404)
// is a one-line body change.
async function fetchRiderDetailOrNull(id: string): Promise<RiderDetail | null> {
  // TODO(api): const res = await fetch(`/api/riders/${encodeURIComponent(id)}`);
  //            return res.ok ? res.json() : null;
  if (!id.trim()) return null;
  return fetchRiderDetail(id);
}

// Next.js 16 App Router: dynamic route params are a Promise.
interface RiderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RiderDetailPage({ params }: RiderDetailPageProps) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const rider = await fetchRiderDetailOrNull(id);
  if (!rider) notFound();

  return (
    <>
      {/* §5.5 region 2 — TopBar (detail variant). back → /riders. Title = rider
          name. The avatar (initials "RK") is custom for this screen; TopBar's
          `title` is a string, so per the spec note we render the avatar in the
          `badges` slot ahead of the Active badge + "R-1001 · ★ 4.8" meta row. */}
      <TopBar
        variant="detail"
        backHref="/riders" // §5.5 / §5.10 — back to roster
        title={rider.name}
        // VISUAL-QA (PV-02): the avatar LEADS the name/meta cluster (was rendered
        // after the title in the badges slot). The `leading` slot renders between
        // the back button and the title.
        leading={
          // VISUAL-QA (PV-01): avatar fill is SOLID honey #e39b08 with WHITE "RK"
          // text (was inverted: pale amber-50 tint with honey text).
          <Avatar className="h-12 w-12 bg-honey">
            <AvatarFallback className="bg-honey text-sm font-bold text-white">
              {rider.initials}
            </AvatarFallback>
          </Avatar>
        }
        badges={
          <>
            <StatusBadge status={rider.status} />
            <span className="ml-1 inline-flex items-center gap-2 truncate text-xs font-normal leading-[140%] text-text-grey">
              {rider.id}
              <span aria-hidden className="font-[family-name:var(--font-roboto)] text-xs font-normal leading-4 text-[#5C8A94]">·</span>
              <Star
                className="h-[13px] w-[13px] fill-[#D8D8D8] text-[#D8D8D8]"
                aria-hidden="true"
              />
              <span className="text-black">{rider.rating.toFixed(1)}</span>
            </span>
          </>
        }
        // VISUAL-QA (PV-03): the detail TopBar shows the Arrow-Exit (logout) icon
        // at the right edge on this screen (was absent). Server Action redirect —
        // valid to pass from this server component to the client TopBar; mock-only
        // (OQ-10, no real session to clear).
        onLogout={async () => {
          "use server";
          redirect("/signin");
        }}
      />

      {/* Body regions (KPI strip → two-column profile/performance/management +
          right column) all live in the interactive client view. */}
      <PortView rider={rider} />
    </>
  );
}
