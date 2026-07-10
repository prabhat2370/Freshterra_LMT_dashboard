
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { fetchDispatchSettings, fetchStoreList, getDefaultStoreId } from "@/lib/services";
import { SettingsView } from "./settings-view";
import { ACCESS_KEY } from "@/lib/auth/session";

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
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const jar = await cookies();
  const token = jar.get(ACCESS_KEY)?.value;
  const role = token ? roleFromToken(token) : null;

  if (!token) redirect("/signin?returnTo=/settings");

  const canEdit = role === "lm_ops_admin";

  const sp = await searchParams;
  const storeId = (Array.isArray(sp.storeId) ? sp.storeId[0] : sp.storeId) ?? "";

  if (!storeId) {
    const defaultStore = await getDefaultStoreId();
    if (defaultStore) redirect(`/settings?storeId=${encodeURIComponent(defaultStore)}`);
  }

  const [settings, stores] = await Promise.all([
    fetchDispatchSettings(storeId || undefined),
    fetchStoreList().catch(() => []),
  ]);

  return (
    <SettingsView
      key={storeId}
      initialSettings={settings}
      canEdit={canEdit}
      storeList={stores}
      activeStoreId={storeId}
    />
  );
}
