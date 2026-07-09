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
//           Auto-Assignment Timeout (40, "sec") on its own row below.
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
  /** FRES-805: ONLY lm_ops_admin may edit; all other roles (incl. lm_store_manager)
   *  get a read-only view. */
  canEdit?: boolean;
  /** Stores for the navbar store switcher (same store filter as Deliveries/Riders). */
  storeList?: RawStoreListItem[];
  /** The store the settings are scoped to (navbar switcher → ?storeId=). */
  activeStoreId?: string;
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
  /** Inline validation message (§5.7) — shown below the input, red. */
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
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          // VISUAL-QA (ST-05): input value is Manrope Bold 12 (was regular 16).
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
  /** Read-only mode — the toggle is locked. */
  disabled?: boolean;
  children: React.ReactNode;
}

function Section({ title, enabled, onToggle, switchId, disabled, children }: SectionProps) {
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
          disabled={disabled}
          className={BRAND_SWITCH}
          aria-label={`Toggle ${title}`}
        />
      </div>
      {/* §9 Q5: fields disabled (not hidden) when the section is off. */}
      {children}
    </section>
  );
}

export function SettingsView({ initialSettings, canEdit = true, storeList = [], activeStoreId = "" }: SettingsViewProps) {
  const router = useRouter();
  const [settings, setSettings] = React.useState<DispatchSettings>(initialSettings);
  const [saving, setSaving] = React.useState(false);

  // Dirty-state — "anything changed since load" (Save enabled only when dirty).
  // Read-only roles can't edit, so there's never a dirty state for them.
  const dirty = React.useMemo(
    () => canEdit && JSON.stringify(settings) !== JSON.stringify(initialSettings),
    [settings, initialSettings, canEdit],
  );

  // §5.7 field validation — bounds (1–99 for the three %s), required-when-on for
  // the OTP/Geofence values, and the cross-field rule (Second Breach > Breach).
  // Save stays disabled while any error is present.
  const errors = React.useMemo(() => {
    const e: Partial<Record<"breach" | "second" | "auto" | "otp" | "geofence", string>> = {};
    const inPct = (v: number) => Number.isFinite(v) && v >= 1 && v <= 99;
    if (settings.dispatchEnabled) {
      if (!inPct(settings.breachThresholdPct)) e.breach = "Must be between 1 and 99.";
      if (!inPct(settings.secondBreachThresholdPct)) e.second = "Must be between 1 and 99.";
      else if (inPct(settings.breachThresholdPct) && settings.secondBreachThresholdPct <= settings.breachThresholdPct)
        e.second = "Second Breach must be greater than Breach.";
      // Auto-Assignment Timeout is in SECONDS (not a %) — positive, up to 1 hour.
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

  // §5.7 unsaved-changes guard (browser-level): warn before refresh / tab-close
  // while there are pending edits.
  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // §5.7 "Discard changes?" dialog for IN-APP navigation. App Router has no
  // route-change-abort, so we intercept in-app link clicks (back-arrow, sidebar)
  // in the capture phase while dirty, hold the target, and only navigate after
  // the user confirms Discard.
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      // Only plain left-clicks (let ctrl/cmd/middle-click open new tabs).
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      // Ignore in-page anchors, new-tab links, and the current route.
      if (!href || href.startsWith("#") || anchor.target === "_blank") return;
      if (href === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(href);
    };
    document.addEventListener("click", onClick, true); // capture phase
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  const confirmDiscard = () => {
    const href = pendingHref;
    setPendingHref(null);
    if (href) router.push(href);
  };

  // Store switch + logout navigate via router.push, which the anchor-click discard
  // guard can't intercept — so route them through the same unsaved-changes dialog.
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
      // PROPOSED copy — §5.7 specifies a Save action + toast but not exact text.
      toast.success("Settings saved");
      // Re-pull the server-rendered initialSettings so `dirty` clears (Save
      // re-disables, the discard guard stands down) and the form reflects what
      // the backend actually persisted — mirrors the board/reassign refresh.
      router.refresh();
    } catch {
      // The action itself failing (network) — surface a generic message.
      toast.error("Couldn't save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Cancel — clear every numeric field (toggles stay on so the inputs remain
  // visible and editable). Save re-disables until something is entered again.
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
      {/* FRES-812: 2-min background poll. Paused while the form is dirty so a
          refresh can't reset the baseline under the user's unsaved edits. */}
      <AutoRefresh paused={dirty} />
      {/* §5.7 region 2: detail TopBar — back + title, plus the shared store switcher
          (Settings is store-scoped via ?storeId=) and logout, matching the board. */}
      <TopBar
        variant="detail"
        title="Settings"
        backHref="/dashboard"
        // Match the Deliveries board's compressed 48px header (default detail bar
        // is min-h-[93px] py-4) so the top navbar gap is consistent across pages.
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
              disabled={!canEdit}
            >
              <div className="flex flex-col gap-4">
                {/* Two side-by-side fields: each 400px wide, 24px gap (Figma). */}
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
                {/* Auto-Assignment Timeout on its own row below (400px wide). */}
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

            {/* Sections B + C — Value Based OTP and Geofence as two side-by-side
                section columns, each 400px wide with a 24px gap so the columns
                line up with the Dispatch row above (Figma). */}
            <div className="flex flex-col gap-8 sm:flex-row sm:gap-6">
              <Section
                title="Value Based OTP"
                switchId="otp-toggle"
                enabled={settings.otpEnabled}
                onToggle={(v) => update("otpEnabled", v)}
                disabled={!canEdit}
              >
                {/* §5.7: the threshold field is HIDDEN (not just disabled) when
                    the toggle is off. */}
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
                {/* §5.7: HIDDEN (not disabled) when the toggle is off. */}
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

            {/* §5.7 Save — VISUAL-QA: solid brand-green w/ white label + save
                (floppy) icon, ~w-40. Disabled-until-dirty kept; disabled = opacity
                treatment of the SAME shape (default Button disabled:opacity-50).
                PRD: Save is HIDDEN for read-only roles (dispatcher / view-only). */}
            {canEdit ? (
              <div className="flex items-center gap-3">
                {/* VISUAL-QA (ST-06 / ST-07): label Manrope Bold 14, color #fcfaf5;
                    button ~164×40 (h-10). */}
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !dirty || hasErrors}
                  className="h-10 w-40 bg-brand-500 text-sm font-bold text-[#fcfaf5] hover:bg-brand-500/90"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {saving ? "Saving…" : "Save"}
                </Button>
                {/* Cancel — clears all field values. */}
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

      {/* §5.7 "Discard changes?" — confirm before leaving with unsaved edits
          (in-app navigation; back-arrow + sidebar). */}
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
