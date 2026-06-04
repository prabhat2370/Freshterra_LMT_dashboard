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

import { fetchDispatchSettings } from "@/lib/dashboard-mock";
import { SettingsView } from "./settings-view";

export default async function SettingsPage() {
  // §5.7: load via fetchDispatchSettings (GET /api/settings). Server-fetched so
  // the client view hydrates with real initial values (and a clean dirty state).
  const settings = await fetchDispatchSettings();

  return <SettingsView initialSettings={settings} />;
}
