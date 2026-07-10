"use client";


import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { type RawStoreListItem } from "@/lib/api/adapters";
import { setSelectedStore } from "@/lib/selected-store";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { saveDispatchSettingsAction } from "@/lib/server-actions";
import type { DispatchSettings } from "@/types/dashboard";
import { cn } from "@/lib/utils";

export interface SettingsViewProps {
  initialSettings: DispatchSettings;
  canEdit?: boolean;
  storeList?: RawStoreListItem[];
  activeStoreId?: string;
}

const BRAND_SWITCH = "data-[state=checked]:bg-brand-500";

interface NumericFieldProps {
  id: string;
  label: string;
  suffix: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
  className?: string;
  error?: string;
}

function NumericField({ id, label, suffix, value, disabled, onChange, className, error }: NumericFieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label
        htmlFor={id}
        className={cn(
          "text-sm text-text-secondary",
          disabled && "opacity-50",
        )}
      >
        {label}
      </Label>
      <div className={cn("flex items-center gap-2", disabled && "opacity-50")}>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          value={Number.isNaN(value) ? "" : value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          className={cn(
            "flex-1 border-grey-200 text-xs font-bold focus-visible:ring-brand-500",
            error && "border-status-breach focus-visible:ring-status-breach",
          )}
        />
        <span className="shrink-0 text-sm text-text-grey" aria-hidden="true">
          {suffix}
        </span>
      </div>
      {error && (
        <span id={`${id}-error`} className="text-xs text-status-breach">
          {error}
        </span>
      )}
    </div>
  );
}

interface SectionProps {
  title: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  switchId: string;
  disabled?: boolean;
  children: React.ReactNode;
}

function Section({ title, enabled, onToggle, switchId, disabled, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Label htmlFor={switchId} className="text-base font-bold text-foreground">
          {title}
        </Label>
        <Switch
          id={switchId}
          checked={enabled}
          onCheckedChange={onToggle}
          disabled={disabled}
          className={BRAND_SWITCH}
          aria-label={`Toggle ${title}`}
        />
      </div>
      {children}
    </section>
  );
}

export function SettingsView({ initialSettings, canEdit = true, storeList = [], activeStoreId = "" }: SettingsViewProps) {
  const router = useRouter();
  const [settings, setSettings] = React.useState<DispatchSettings>(initialSettings);
  const [saving, setSaving] = React.useState(false);

  const dirty = React.useMemo(
    () => canEdit && JSON.stringify(settings) !== JSON.stringify(initialSettings),
    [settings, initialSettings, canEdit],
  );

  const errors = React.useMemo(() => {
    const e: Partial<Record<"breach" | "second" | "auto" | "otp" | "geofence", string>> = {};
    const inPct = (v: number) => Number.isFinite(v) && v >= 1 && v <= 99;
    if (settings.dispatchEnabled) {
      if (!inPct(settings.breachThresholdPct)) e.breach = "Must be between 1 and 99.";
      if (!inPct(settings.secondBreachThresholdPct)) e.second = "Must be between 1 and 99.";
      else if (inPct(settings.breachThresholdPct) && settings.secondBreachThresholdPct <= settings.breachThresholdPct)
        e.second = "Second Breach must be greater than Breach.";
      if (!(Number.isFinite(settings.autoAssignTimeoutPct) && settings.autoAssignTimeoutPct >= 1 && settings.autoAssignTimeoutPct <= 3600))
        e.auto = "Must be between 1 and 3600 seconds.";
    }
    if (settings.otpEnabled && !(settings.valueBasedOtpAmount > 0))
      e.otp = "Enter an amount greater than 0.";
    if (settings.geofenceEnabled && !(settings.geofenceRadiusMeters > 0))
      e.geofence = "Enter a radius greater than 0.";
    return e;
  }, [settings]);
  const hasErrors = Object.keys(errors).length > 0;

  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || anchor.target === "_blank") return;
      if (href === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  const confirmDiscard = () => {
    const href = pendingHref;
    setPendingHref(null);
    if (href) router.push(href);
  };

  const navigateGuarded = (href: string) => {
    if (href === window.location.pathname + window.location.search) return;
    if (dirty) setPendingHref(href);
    else router.push(href);
  };

  const update = <K extends keyof DispatchSettings>(key: K, value: DispatchSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveDispatchSettingsAction(settings, activeStoreId || undefined);
      if (!res.ok) {
        toast.error(res.message || "Couldn't save settings. Please try again.");
        return;
      }
      toast.success("Settings saved");
      router.refresh();
    } catch {
      toast.error("Couldn't save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setSettings((prev) => ({
      ...prev,
      breachThresholdPct:       0,
      secondBreachThresholdPct: 0,
      autoAssignTimeoutPct:     0,
      valueBasedOtpAmount:      0,
      geofenceRadiusMeters:     0,
    }));
  };

  return (
    <>
      <AutoRefresh paused={dirty} />
      <TopBar
        variant="detail"
        title="Settings"
        backHref="/dashboard"
        className="min-h-[48px] py-2"
        location={(() => {
          const active = storeList.find((s) => s.store_id === activeStoreId);
          if (!active) return undefined;
          const chipLabel = [active.name, active.address_line, active.city, active.pincode]
            .filter(Boolean).join(", ");
          return {
            address: chipLabel,
            dropdownContent: storeList.length <= 1 ? null : (
              <>
                <DropdownMenuLabel className="text-xs text-text-grey">Select Store</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {storeList.map((s) => {
                  const label = [s.name, s.address_line, s.city].filter(Boolean).join(", ");
                  return (
                    <DropdownMenuItem
                      key={s.store_id}
                      onSelect={() => { setSelectedStore(s.store_id); navigateGuarded(`/settings?storeId=${encodeURIComponent(s.store_id)}`); }}
                      className={s.store_id === activeStoreId ? "font-medium text-brand-600" : ""}
                    >
                      {label}
                    </DropdownMenuItem>
                  );
                })}
              </>
            ),
          };
        })()}
        onLogout={() => navigateGuarded("/signin?logout=1")}
      />

      <main className="min-h-0 flex-1 overflow-y-auto bg-grey-75 p-6">
        <Card className="w-full rounded-[length:var(--radius-panel)] p-4 shadow-none">
          <div className="flex flex-col gap-8">

            <Section
              title="Dispatch Settings"
              switchId="dispatch-toggle"
              enabled={settings.dispatchEnabled}
              onToggle={(v) => update("dispatchEnabled", v)}
              disabled={!canEdit}
            >
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-6 sm:flex-row">
                  <NumericField
                    id="breach-threshold"
                    label="Breach Threshold %"
                    suffix="%"
                    value={settings.breachThresholdPct}
                    disabled={!canEdit || !settings.dispatchEnabled}
                    onChange={(v) => update("breachThresholdPct", v)}
                    error={errors.breach}
                    className="w-full sm:w-[400px]"
                  />
                  <NumericField
                    id="second-breach-threshold"
                    label="Second Breach Threshold %"
                    suffix="%"
                    value={settings.secondBreachThresholdPct}
                    disabled={!canEdit || !settings.dispatchEnabled}
                    onChange={(v) => update("secondBreachThresholdPct", v)}
                    error={errors.second}
                    className="w-full sm:w-[400px]"
                  />
                </div>
                <NumericField
                  id="auto-assign-timeout"
                  label="Auto-Assignment Timeout (seconds)"
                  suffix="sec"
                  value={settings.autoAssignTimeoutPct}
                  disabled={!canEdit || !settings.dispatchEnabled}
                  onChange={(v) => update("autoAssignTimeoutPct", v)}
                  error={errors.auto}
                  className="w-full sm:w-[400px]"
                />
              </div>
            </Section>

            <div className="flex flex-col gap-8 sm:flex-row sm:gap-6">
              <Section
                title="Value Based OTP"
                switchId="otp-toggle"
                enabled={settings.otpEnabled}
                onToggle={(v) => update("otpEnabled", v)}
                disabled={!canEdit}
              >
                {settings.otpEnabled && (
                  <NumericField
                    id="value-based-otp"
                    label="Value based OTP"
                    suffix="₹"
                    value={settings.valueBasedOtpAmount}
                    disabled={!canEdit}
                    onChange={(v) => update("valueBasedOtpAmount", v)}
                    error={errors.otp}
                    className="w-full sm:w-[400px]"
                  />
                )}
              </Section>

              <Section
                title="Geofence"
                switchId="geofence-toggle"
                enabled={settings.geofenceEnabled}
                onToggle={(v) => update("geofenceEnabled", v)}
                disabled={!canEdit}
              >
                {settings.geofenceEnabled && (
                  <NumericField
                    id="geofence-radius"
                    label="Geofence Radius"
                    suffix="meters"
                    value={settings.geofenceRadiusMeters}
                    disabled={!canEdit}
                    onChange={(v) => update("geofenceRadiusMeters", v)}
                    error={errors.geofence}
                    className="w-full sm:w-[400px]"
                  />
                )}
              </Section>
            </div>

            {canEdit ? (
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !dirty || hasErrors}
                  className="h-10 w-40 bg-brand-500 text-sm font-bold text-[#fcfaf5] hover:bg-brand-500/90"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving ? "Saving…" : "Save"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={saving}
                  className="h-10 w-40 border-[1.5px] border-brand-500 text-sm font-bold text-brand-500 hover:bg-brand-50"
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <p className="text-sm text-text-grey">
                You have view-only access to settings.
              </p>
            )}
          </div>
        </Card>
      </main>

      <Dialog open={pendingHref !== null} onOpenChange={(open) => { if (!open) setPendingHref(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Discard changes?</DialogTitle>
            <DialogDescription>
              You have unsaved changes. If you leave now, they&apos;ll be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="border-brand-500 font-bold text-brand-500 hover:bg-brand-50"
              onClick={() => setPendingHref(null)}
            >
              Keep editing
            </Button>
            <Button
              type="button"
              className="bg-brand-500 font-bold text-[#fcfaf5] hover:bg-brand-500/90"
              onClick={confirmDiscard}
            >
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default SettingsView;
