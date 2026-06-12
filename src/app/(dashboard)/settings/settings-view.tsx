"use client";

// ─────────────────────────────────────────────────────────────────────────────
// SettingsView — client view for the Settings screen (spec §5.7).
//
// Renders (per §5.7, in order):
//   • TopBar variant="detail", title "Settings", back → /dashboard (§5.10:
//     design back-arrow has no explicit target → PROPOSED /dashboard).
//   • A single bordered Settings card spanning the full content area (~1180px @
//     1440 viewport — VISUAL-QA fix A), containing three toggle-gated sections:
//       A — Dispatch Settings (Switch) → Breach Threshold % (20, "%") +
//           Second Breach Threshold % (40, "%") side-by-side, then
//           Auto-Assignment Timeout (40, "%") on its own row below.
//       B/C — Value Based OTP (Switch) → Value based OTP (500, "₹") and
//           Geofence (Switch) → Geofence Radius (500, "meters") rendered as TWO
//           side-by-side section columns; each toggle inline beside its label.
//   • Save button (solid brand-green, white label + save/floppy icon, ~w-40,
//     bottom-left of the card) → saveDispatchSettings → sonner toast.
//   • VISUAL-QA fix A: full-width horizontal divider rules between sections were
//     REMOVED (design separates sections with whitespace only).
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
import { Save } from "lucide-react";
import { TopBar } from "@/components/dashboard/shell/TopBar";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { saveDispatchSettings } from "@/lib/services";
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
  /** Optional extra classes on the field wrapper (e.g. a fixed width). */
  className?: string;
}

function NumericField({ id, label, suffix, value, disabled, onChange, className }: NumericFieldProps) {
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
      {/* VISUAL-QA (ST-02): the unit suffix sits OUTSIDE the bordered input box,
          to its right with gap 8 (was rendered inside the border). */}
      <div className={cn("flex items-center gap-2", disabled && "opacity-50")}>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          value={Number.isNaN(value) ? "" : value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          // VISUAL-QA (ST-05): input value is Manrope Bold 12 (was regular 16).
          className="flex-1 border-grey-200 text-xs font-bold focus-visible:ring-brand-500"
        />
        <span className="shrink-0 text-sm text-text-grey" aria-hidden="true">
          {suffix}
        </span>
      </div>
    </div>
  );
}

// ── A toggle-gated section: heading + INLINE Switch, then gated fields (§5.7).
// VISUAL-QA (fix A): the Switch sits inline near the section label (gap-2), not
// pushed to the far card edge (was justify-between). Fields layout is supplied by
// the caller via `children` so Dispatch (2-up + 1 below) and the OTP/Geofence
// columns (single field) can each own their grid.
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
      {/* VISUAL-QA: toggle inline beside the label (design), not far-edge. */}
      <div className="flex items-center gap-3">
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
      {children}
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
    } catch (e) {
      // Surface save failures (down backend / 403) instead of crashing or
      // silently doing nothing.
      toast.error(
        e instanceof Error ? e.message : "Couldn't save settings. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* §5.7 region 2: detail TopBar — title only, back only (no right controls). */}
      <TopBar variant="detail" title="Settings" backHref="/dashboard" />

      {/* VISUAL-QA (ST-03): Settings frame bg is #f8f8f8 (grey-75) — this screen
          intentionally differs from the other screens' #f3f4f6 page bg. */}
      <main className="min-h-0 flex-1 overflow-y-auto bg-grey-75 p-6">
        {/* §5.7 region 3 / VISUAL-QA (fix A): single bordered Settings card spanning
            the full content area (~1180px at the 1440 viewport). No full-width
            horizontal divider rules between sections (design uses whitespace). */}
        <Card className="w-full rounded-[length:var(--radius-panel)] p-4 shadow-none">
          <div className="flex flex-col gap-8">
            {/* Section A — Dispatch Settings (§5.7).
                VISUAL-QA: Breach Threshold % + Second Breach Threshold % sit
                side-by-side; Auto-Assignment Timeout is on its own row below. */}
            <Section
              title="Dispatch Settings"
              switchId="dispatch-toggle"
              enabled={settings.dispatchEnabled}
              onToggle={(v) => update("dispatchEnabled", v)}
            >
              <div className="flex flex-col gap-4">
                {/* Two side-by-side fields: each 400px wide, 24px gap (Figma). */}
                <div className="flex flex-col gap-6 sm:flex-row">
                  <NumericField
                    id="breach-threshold"
                    label="Breach Threshold %"
                    suffix="%"
                    value={settings.breachThresholdPct}
                    disabled={!settings.dispatchEnabled}
                    onChange={(v) => update("breachThresholdPct", v)}
                    className="w-full sm:w-[400px]"
                  />
                  <NumericField
                    id="second-breach-threshold"
                    label="Second Breach Threshold %"
                    suffix="%"
                    value={settings.secondBreachThresholdPct}
                    disabled={!settings.dispatchEnabled}
                    onChange={(v) => update("secondBreachThresholdPct", v)}
                    className="w-full sm:w-[400px]"
                  />
                </div>
                {/* Auto-Assignment Timeout on its own row below (400px wide). */}
                <NumericField
                  id="auto-assign-timeout"
                  label="Auto-Assignment Timeout"
                  suffix="%"
                  value={settings.autoAssignTimeoutPct}
                  disabled={!settings.dispatchEnabled}
                  onChange={(v) => update("autoAssignTimeoutPct", v)}
                  className="w-full sm:w-[400px]"
                />
              </div>
            </Section>

            {/* Sections B + C — Value Based OTP and Geofence as two side-by-side
                section columns, each 400px wide with a 24px gap so the columns
                line up with the Dispatch row above (Figma). */}
            <div className="flex flex-col gap-8 sm:flex-row sm:gap-6">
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
                  className="w-full sm:w-[400px]"
                />
              </Section>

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
                  className="w-full sm:w-[400px]"
                />
              </Section>
            </div>

            {/* §5.7 Save — VISUAL-QA: solid brand-green w/ white label + save
                (floppy) icon, ~w-40. Disabled-until-dirty kept; disabled = opacity
                treatment of the SAME shape (default Button disabled:opacity-50). */}
            <div className="flex">
              {/* VISUAL-QA (ST-06 / ST-07): label Manrope Bold 14, color #fcfaf5;
                  button ~164×40 (h-10). */}
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
                className="h-10 w-40 bg-brand-500 text-sm font-bold text-[#fcfaf5] hover:bg-brand-500/90"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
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
