"use client";

// ─────────────────────────────────────────────────────────────────────────────
// SettingsView — client view for the Settings screen (spec §5.7).
//
// Renders (per §5.7, in order):
//   • TopBar variant="detail", title "Settings", back → /dashboard (§5.10:
//     design back-arrow has no explicit target → PROPOSED /dashboard).
//   • A single bordered Settings card containing three toggle-gated sections:
//       A — Dispatch Settings (Switch) → Breach Threshold % (20, "%"),
//           Second Breach Threshold % (40, "%"), Auto-Assignment Timeout (40, "%").
//       B — Value Based OTP    (Switch) → Value based OTP (500, "₹").
//       C — Geofence           (Switch) → Geofence Radius (500, "meters").
//   • Save button (filled brand green, bottom-left of the card) →
//     saveDispatchSettings → sonner toast.
//
// Tokens only — brand-500/grey-200/text-secondary/etc.; no raw hex, no arbitrary
// [Npx]. ui/Switch is neutral-black by default; recolored to brand green here
// via a token className (the design switch is green pill — §3/§5.7).
//
// GAPS / OPEN QUESTIONS (undesigned, gap-commented):
//  - §9 Q5: section toggle-off behaviour is not designed. Per the supervisor
//    brief ("toggle off disables/hides the section's numeric fields") we DISABLE
//    (not hide) the inputs when a section's Switch is off — keeps layout stable
//    and the values visible/recoverable. Flag: confirm disable-vs-hide intent.
//  - §9 Q5: Save copy/icon not in metadata → label = "Save" (per §5.7 note).
//  - §9 Q5: field validation / numeric bounds not designed → inputs are plain
//    numeric (type="number", min 0); no min/max/error UI invented. Dirty-state
//    tracking is the minimal "anything changed since load" check below.
//  - Save toast copy is PROPOSED (§5.7 does not specify toast text).
// ─────────────────────────────────────────────────────────────────────────────

import * as React from "react";
import { toast } from "sonner";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { saveDispatchSettings } from "@/lib/dashboard-mock";
import type { DispatchSettings } from "@/types/dashboard";
import { cn } from "@/lib/utils";

export interface SettingsViewProps {
  initialSettings: DispatchSettings;
}

/** Brand-green pill styling for ui/Switch (default is neutral-black). §5.7. */
const BRAND_SWITCH = "data-[state=checked]:bg-brand-500";

// ── A single numeric field row: label + boxed input + unit suffix (§5.7). ─────
interface NumericFieldProps {
  id: string;
  label: string;
  /** Unit suffix shown to the right of the input ("%", "₹", "meters"). */
  suffix: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

function NumericField({ id, label, suffix, value, disabled, onChange }: NumericFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label
        htmlFor={id}
        className={cn(
          "text-sm text-text-secondary",
          disabled && "opacity-50",
        )}
      >
        {label}
      </Label>
      <div
        className={cn(
          "flex items-center rounded-md border border-grey-200 bg-background",
          "focus-within:ring-1 focus-within:ring-brand-500",
          disabled && "opacity-50",
        )}
      >
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          value={Number.isNaN(value) ? "" : value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          // Strip the Input's own border/ring — the wrapper owns them so the
          // suffix sits flush inside one bordered box (§5.7 boxed input + suffix).
          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
        <span className="shrink-0 px-3 text-sm text-text-grey" aria-hidden="true">
          {suffix}
        </span>
      </div>
    </div>
  );
}

// ── A toggle-gated section: heading + Switch, then gated fields (§5.7). ────────
interface SectionProps {
  title: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  /** Accessible id linking the Switch to its section label. */
  switchId: string;
  children: React.ReactNode;
}

function Section({ title, enabled, onToggle, switchId, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Label htmlFor={switchId} className="text-base font-bold text-foreground">
          {title}
        </Label>
        <Switch
          id={switchId}
          checked={enabled}
          onCheckedChange={onToggle}
          className={BRAND_SWITCH}
          aria-label={`Toggle ${title}`}
        />
      </div>
      {/* §9 Q5: fields disabled (not hidden) when the section is off. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{children}</div>
    </section>
  );
}

export function SettingsView({ initialSettings }: SettingsViewProps) {
  const [settings, setSettings] = React.useState<DispatchSettings>(initialSettings);
  const [saving, setSaving] = React.useState(false);

  // Minimal dirty-state (§9 Q5: undesigned) — "anything changed since load".
  const dirty = React.useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(initialSettings),
    [settings, initialSettings],
  );

  const update = <K extends keyof DispatchSettings>(key: K, value: DispatchSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveDispatchSettings(settings);
      // PROPOSED copy — §5.7 specifies a Save action + toast but not exact text.
      toast.success("Settings saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* §5.7 region 2: detail TopBar — title only, back only (no right controls). */}
      <TopBar variant="detail" title="Settings" backHref="/dashboard" />

      <main className="min-h-0 flex-1 overflow-y-auto p-6">
        {/* §5.7 region 3: single bordered Settings card. */}
        <Card className="max-w-3xl rounded-[length:var(--radius-panel)] p-6 shadow-none">
          <div className="flex flex-col gap-8">
            {/* Section A — Dispatch Settings (§5.7) */}
            <Section
              title="Dispatch Settings"
              switchId="dispatch-toggle"
              enabled={settings.dispatchEnabled}
              onToggle={(v) => update("dispatchEnabled", v)}
            >
              <NumericField
                id="breach-threshold"
                label="Breach Threshold %"
                suffix="%"
                value={settings.breachThresholdPct}
                disabled={!settings.dispatchEnabled}
                onChange={(v) => update("breachThresholdPct", v)}
              />
              <NumericField
                id="second-breach-threshold"
                label="Second Breach Threshold %"
                suffix="%"
                value={settings.secondBreachThresholdPct}
                disabled={!settings.dispatchEnabled}
                onChange={(v) => update("secondBreachThresholdPct", v)}
              />
              <NumericField
                id="auto-assign-timeout"
                label="Auto-Assignment Timeout"
                suffix="%"
                value={settings.autoAssignTimeoutPct}
                disabled={!settings.dispatchEnabled}
                onChange={(v) => update("autoAssignTimeoutPct", v)}
              />
            </Section>

            <div className="h-px w-full bg-grey-200" />

            {/* Section B — Value Based OTP (§5.7) */}
            <Section
              title="Value Based OTP"
              switchId="otp-toggle"
              enabled={settings.otpEnabled}
              onToggle={(v) => update("otpEnabled", v)}
            >
              <NumericField
                id="value-based-otp"
                label="Value based OTP"
                suffix="₹"
                value={settings.valueBasedOtpAmount}
                disabled={!settings.otpEnabled}
                onChange={(v) => update("valueBasedOtpAmount", v)}
              />
            </Section>

            <div className="h-px w-full bg-grey-200" />

            {/* Section C — Geofence (§5.7) */}
            <Section
              title="Geofence"
              switchId="geofence-toggle"
              enabled={settings.geofenceEnabled}
              onToggle={(v) => update("geofenceEnabled", v)}
            >
              <NumericField
                id="geofence-radius"
                label="Geofence Radius"
                suffix="meters"
                value={settings.geofenceRadiusMeters}
                disabled={!settings.geofenceEnabled}
                onChange={(v) => update("geofenceRadiusMeters", v)}
              />
            </Section>

            {/* §5.7 Save — filled brand green, bottom-left of the card. */}
            <div className="flex">
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
                className="bg-brand-500 text-white hover:bg-brand-500/90"
              >
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </Card>
      </main>
    </>
  );
}

export default SettingsView;
