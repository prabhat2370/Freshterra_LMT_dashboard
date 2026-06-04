"use client";

/**
 * ReassignRiderDrawer — spec §5.3 (Reassign-rider drawer, `566:32950` overlay).
 *
 * SideDrawer (default 700px width preset, §3) with an eligible-rider list from
 * fetchEligibleRiders. Single-select a candidate; confirm → sonner success toast
 * + close. The shared SideDrawer (ui/sheet under the hood) supplies the scrim,
 * focus trap/restore, Esc-to-close, and the close X (a11y for free).
 *
 * ENTRY POINT (supervisor note): §5.3 places the canonical reassign trigger on
 * Order details (`566:32950` is an overlay OVER Order details) and on the Rider
 * detail / Port View screen (§5.5) — BOTH are outside this dev's boundary
 * (riders/** roster page only; Rider detail is not in the pilot). So this drawer
 * is built standalone + exported cleanly so whoever owns those screens can import
 * and mount it. On THIS screen (Rider management roster, §5.4) the design shows NO
 * reassign trigger, so the roster page does not mount it by default. See the
 * client view for a gap-comment.
 *
 * gaps/OQs:
 *  - OQ-6: the drawer's eligible-rider list rows, search, and confirm copy "weren't
 *    fully captured at screenshot scale". Selection model (single-select radio
 *    list), the idle-since sub-line (from EligibleRider.idleSinceDisplay), and the
 *    footer Cancel/Confirm are inferred from the type + §3 drawer pattern.
 *  - Success toast copy is PROPOSED (no exact copy in §5.3 — only that a
 *    confirmation toast `589:47628` appears). Marked below.
 *  - OQ-5: empty/error/loading states for the candidate list aren't designed →
 *    minimal loading + empty text, gap-commented.
 */

import * as React from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { SideDrawer, DRAWER_WIDTH_PX } from "@/components/dashboard/side-drawer";
import { Button } from "@/components/ui/button";
import { fetchEligibleRiders } from "@/lib/dashboard-mock";
import type { EligibleRider } from "@/types/dashboard";
import { cn } from "@/lib/utils";

export interface ReassignRiderDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Order/rider context shown in the header sub-line (e.g. "Order #12456"). */
  contextLabel?: string;
  /**
   * Called after a successful confirm (parent can refetch / update local state so
   * the change is visible beyond the toast — spec CONSTRAINTS: toast not sole
   * feedback). Receives the chosen rider.
   */
  onReassigned?: (rider: EligibleRider) => void;
}

export function ReassignRiderDrawer({
  open,
  onOpenChange,
  contextLabel,
  onReassigned,
}: ReassignRiderDrawerProps) {
  const [riders, setRiders] = React.useState<EligibleRider[] | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Load candidates each time the drawer opens; reset selection on close.
  React.useEffect(() => {
    if (!open) {
      setSelectedId(null);
      return;
    }
    let active = true;
    setRiders(null); // loading
    fetchEligibleRiders().then((list) => {
      if (active) setRiders(list);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const handleConfirm = async () => {
    const chosen = riders?.find((r) => r.id === selectedId);
    if (!chosen) return;
    setSubmitting(true);
    // No dedicated reassign service fn in dashboard-mock; the canonical
    // host screen (Order details / Rider detail) owns the mutation. Here we
    // surface the choice via onReassigned + toast. (gap: wire a real
    // reassignRider(orderId, riderId) service when the host screen lands.)
    try {
      onReassigned?.(chosen);
      // PROPOSED copy — §5.3 only specifies "confirmation toast 589:47628",
      // exact string not captured (OQ-6). Replace when the design copy lands.
      toast.success(`Rider reassigned to ${chosen.name}`);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      widthPx={DRAWER_WIDTH_PX.default}
      title="Reassign Rider"
      description={contextLabel}
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedId || submitting}
          >
            {submitting ? "Reassigning…" : "Confirm"}
          </Button>
        </div>
      }
    >
      {/* Eligible-rider single-select list (OQ-6: exact row layout inferred). */}
      {riders === null ? (
        // OQ-5: loading state not designed.
        <p className="py-6 text-center text-[13px] text-text-grey">Loading riders…</p>
      ) : riders.length === 0 ? (
        // OQ-5: empty state not designed.
        <p className="py-6 text-center text-[13px] text-text-grey">
          No eligible riders available.
        </p>
      ) : (
        <fieldset>
          <legend className="sr-only">Select a rider to reassign</legend>
          <ul className="flex flex-col gap-2">
            {riders.map((rider) => {
              const selected = rider.id === selectedId;
              return (
                <li key={rider.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors",
                      selected
                        ? "border-brand-500 bg-brand-50"
                        : "border-grey-200 hover:bg-grey-50",
                      "focus-within:ring-2 focus-within:ring-brand-500",
                    )}
                  >
                    <input
                      type="radio"
                      name="eligible-rider"
                      value={rider.id}
                      checked={selected}
                      onChange={() => setSelectedId(rider.id)}
                      className="sr-only"
                    />
                    {/* Avatar (initials) */}
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-500"
                    >
                      {rider.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-foreground">
                        {rider.name}
                      </span>
                      <span className="block truncate text-xs text-text-secondary">
                        {rider.phone} · Idle {rider.idleSinceDisplay}
                      </span>
                    </span>
                    {/* Selection indicator (not color-only — a check icon). */}
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                        selected
                          ? "border-brand-500 bg-brand-500 text-status-fg"
                          : "border-grey-200 text-transparent",
                      )}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
    </SideDrawer>
  );
}

export default ReassignRiderDrawer;
