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
import { fetchDispatchSettings, fetchStoreList, getDefaultStoreId } from "@/lib/services";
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

interface SettingsPageProps {
  // Next.js 16 App Router: searchParams is a Promise.
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const jar = await cookies();
  const token = jar.get(ACCESS_KEY)?.value;
  const role = token ? roleFromToken(token) : null;

  // No token at all → not authenticated; bounce to sign-in.
  if (!token) redirect("/signin?returnTo=/settings");

  // FRES-805 (client/product decision 2026-07-08): ONLY lm_ops_admin may EDIT
  // settings — including the Value Based OTP amount. Every other role
  // (lm_store_manager, dispatcher, operations_manager, support_viewer) gets a
  // READ-ONLY view rather than a redirect. (Previously lm_store_manager could
  // also edit; product narrowed edit access to admin only.)
  const canEdit = role === "lm_ops_admin";

  const sp = await searchParams;
  const storeId = (Array.isArray(sp.storeId) ? sp.storeId[0] : sp.storeId) ?? "";

  // Full parity with Deliveries/Riders: the navbar store switcher scopes the
  // settings via ?storeId=. Normalize a fresh load with no ?storeId= to a concrete
  // store so the chip and the settings read/write agree (backend-gaps #2).
  if (!storeId) {
    const defaultStore = await getDefaultStoreId();
    if (defaultStore) redirect(`/settings?storeId=${encodeURIComponent(defaultStore)}`);
  }

  // §5.7: load via fetchDispatchSettings (GET /api/settings), scoped to the selected
  // store. Server-fetched so the client view hydrates with real initial values.
  const [settings, stores] = await Promise.all([
    fetchDispatchSettings(storeId || undefined),
    fetchStoreList().catch(() => []),
  ]);

  return (
    <SettingsView
      // Remount per store so the edit state re-initialises from the new store's
      // settings on a store switch (useState ignores changed props otherwise).
      key={storeId}
      initialSettings={settings}
      canEdit={canEdit}
      storeList={stores}
      activeStoreId={storeId}
    />
  );
}
