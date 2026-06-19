// ─────────────────────────────────────────────────────────────────────────────
// (dashboard)/settings/page.tsx — Settings screen (spec §5.7, route §5.10).
//
// Server component: loads the canonical DispatchSettings via the mock data layer
// (fetchDispatchSettings) and hands it to the client view. Renders inside the
// (dashboard) shell (sidebar + main provided by the layout); this file supplies
// the page body. Per §5.7 the screen is ONE Settings page with three
// toggle-gated sections + a Save button (NOT three screens — §9 Q7 resolved).
//
// Boundary: settings/** is DEV F's. TopBar / ui primitives / dashboard-mock are
// merged shared code consumed read-only via their public APIs.
// ─────────────────────────────────────────────────────────────────────────────

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { fetchDispatchSettings } from "@/lib/services";
import { SettingsView } from "./settings-view";
import { ACCESS_KEY } from "@/lib/auth/session";

/** Decode the role claim from a JWT without verification (display/claims only). */
function roleFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    ) as Record<string, unknown>;
    const scope = payload.scope ?? payload.roles;
    return Array.isArray(scope) ? (scope[0] as string) : (scope as string) ?? null;
  } catch {
    return null;
  }
}

export default async function SettingsPage() {
  const jar = await cookies();
  const token = jar.get(ACCESS_KEY)?.value;
  const role = token ? roleFromToken(token) : null;

  // No token at all → not authenticated; bounce to sign-in.
  if (!token) redirect("/signin?returnTo=/settings");

  // PRD: only lm_store_manager and lm_ops_admin can EDIT settings. Other roles
  // (dispatcher, operations_manager, support_viewer) get a READ-ONLY view — the
  // cross-cutting "Dispatcher = settings read-only" rule — rather than a redirect
  // (was: hard redirect to /dashboard for everyone but manager/admin).
  const canEdit = role === "lm_store_manager" || role === "lm_ops_admin";

  // §5.7: load via fetchDispatchSettings (GET /api/settings). Server-fetched so
  // the client view hydrates with real initial values (and a clean dirty state).
  const settings = await fetchDispatchSettings();

  return <SettingsView initialSettings={settings} canEdit={canEdit} />;
}
