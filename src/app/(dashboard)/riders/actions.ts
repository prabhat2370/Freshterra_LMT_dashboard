"use server";

// ─────────────────────────────────────────────────────────────────────────────
// Server Actions for the riders screens.
//
// The Reassign drawer opens on a click (no page-render moment), so its
// eligible-riders fetch can't be done at SSR time. Instead of a client-side
// fetch, the drawer invokes this Server Action on open — it runs on the server
// (the API client reads the auth cookie via next/headers there).
// ─────────────────────────────────────────────────────────────────────────────

import { fetchEligibleRiders } from "@/lib/services";
import type { EligibleRider } from "@/types/dashboard";

export async function getEligibleRidersAction(storeId?: string): Promise<EligibleRider[]> {
  return fetchEligibleRiders(storeId);
}
