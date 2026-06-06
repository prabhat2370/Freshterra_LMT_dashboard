"use client";

/**
 * ReassignRiderDrawer — spec §5.3 (Reassign-rider drawer, `566:32950` overlay).
 *
 * SideDrawer (default 700px width preset, §3). VISUAL-QA (fix F): the body is a
 * single labeled "Rider" field with a Select dropdown of eligible riders (from
 * fetchEligibleRiders); the drawer title is "Assign Rider" and the confirm button
 * is "Assign". This corrects the spec's radio-card-list reading of frame
 * 566:32950 — the Figma-vs-app screenshot comparison shows a Select dropdown, and
 * the SCREENSHOT wins. Choose a rider; confirm → sonner success toast + close. The
 * shared SideDrawer (ui/sheet under the hood) supplies the scrim, focus
 * trap/restore, Esc-to-close, and the close X (a11y for free).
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
 *  - OQ-6 (SUPERSEDED by visual QA, fix F): the earlier radio-card-list reading
 *    was corrected to a single "Rider" Select dropdown per the screenshot. Each
 *    option shows name · phone · idle-since (EligibleRider.idleSinceDisplay).
 *  - Success toast copy is PROPOSED (no exact copy in §5.3 — only that a
 *    confirmation toast `589:47628` appears). Marked below.
 *  - OQ-5: empty/error/loading states for the candidate list aren't designed →
 *    minimal loading + empty text, gap-commented.
 */

import * as React from "react";
import { toast } from "sonner";
import { SideDrawer, DRAWER_WIDTH_PX } from "@/components/dashboard/side-drawer";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetchEligibleRiders } from "@/lib/dashboard-mock";
import type { EligibleRider } from "@/types/dashboard";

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
      // VISUAL-QA (fix F): title is "Assign Rider" INSIDE the drawer (the
      // "Reassign" naming was dropped here; the Order-details trigger button label
      // logic — "Assign Order" vs "Reassign Order" — stays as-is).
      title="Assign Rider"
      // VISUAL-QA (RD-04): design node 566:32950 has NO header subtitle line —
      // the order-id second line is dropped. (contextLabel kept in the signature
      // for callers but intentionally not rendered as a header sub-line.)
      footer={
        <div className="flex items-center justify-end gap-3">
          {/* VISUAL-QA: Cancel = green outline. */}
          <Button
            type="button"
            variant="outline"
            className="border-brand-500 text-brand-500 hover:bg-brand-50"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          {/* VISUAL-QA: confirm label "Assign" = solid brand-green, enabled once a
              rider is chosen. */}
          {/* VISUAL-QA (RD-10): Assign = h-40, Manrope Bold (700), text #fcfaf5. */}
          <Button
            type="button"
            className="h-10 bg-brand-500 font-bold text-[#fcfaf5] hover:bg-brand-400"
            onClick={handleConfirm}
            disabled={!selectedId || submitting}
          >
            {submitting ? "Assigning…" : "Assign"}
          </Button>
        </div>
      }
    >
      {/* VISUAL-QA (fix F): body is a single labeled "Rider" field with a Select
          dropdown of eligible riders (screenshot beats spec — the spec's radio
          card list reading of frame 566:32950 was corrected by visual QA). */}
      {riders === null ? (
        // OQ-5: loading state not designed.
        <p className="py-6 text-center text-[13px] text-text-grey">Loading riders…</p>
      ) : riders.length === 0 ? (
        // OQ-5: empty state not designed.
        <p className="py-6 text-center text-[13px] text-text-grey">
          No eligible riders available.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reassign-rider-select" className="text-sm text-text-secondary">
            Rider
          </Label>
          <Select
            value={selectedId ?? undefined}
            onValueChange={(value) => setSelectedId(value)}
          >
            {/* VISUAL-QA (RD-08 / RD-09): trigger height 36px; placeholder is
                Manrope Bold 12px (#9ea2ae via the select's data-[placeholder] token). */}
            <SelectTrigger
              id="reassign-rider-select"
              aria-label="Select a rider to assign"
              className="h-9 text-xs data-[placeholder]:font-bold"
            >
              {/* VISUAL-QA (RD-05): placeholder copy is "Select Rider". */}
              <SelectValue placeholder="Select Rider" />
            </SelectTrigger>
            <SelectContent>
              {riders.map((rider) => (
                <SelectItem key={rider.id} value={rider.id}>
                  {rider.name} · {rider.phone} · Idle {rider.idleSinceDisplay}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </SideDrawer>
  );
}

export default ReassignRiderDrawer;
