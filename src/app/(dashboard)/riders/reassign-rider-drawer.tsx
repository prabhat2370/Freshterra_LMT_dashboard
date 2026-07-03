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
import { getEligibleRidersAction } from "./actions";
import { ApiError } from "@/lib/api/client";
import type { EligibleRider } from "@/types/dashboard";

export interface ReassignRiderDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Order context shown read-only in the drawer body (e.g. "DN-2025-0002"). */
  contextLabel?: string;
  /** The order's store — scopes the eligible-riders list to that store (§5.3). */
  storeId?: string;
  /**
   * Called on confirm — parent owns the mutation. Must return a Promise so the
   * drawer can await success before closing, and catch CONFLICT to refresh the list.
   */
  onReassigned?: (rider: EligibleRider) => Promise<void>;
  /** True when a rider is already assigned — controls title, button, and toast copy. */
  isReassignment?: boolean;
}

export function ReassignRiderDrawer({
  open,
  onOpenChange,
  contextLabel,
  storeId,
  onReassigned,
  isReassignment = false,
}: ReassignRiderDrawerProps) {
  const [riders, setRiders] = React.useState<EligibleRider[] | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadRiders = React.useCallback((signal?: { active: boolean }) => {
    setRiders(null);
    // Server Action (runs on the server) — on-click fetch, no SSR moment to use.
    getEligibleRidersAction(storeId)
      .then((list) => { if (!signal || signal.active) setRiders(list); })
      .catch(() => { if (!signal || signal.active) setRiders([]); });
  }, [storeId]);

  // Load candidates each time the drawer opens; reset selection on close.
  React.useEffect(() => {
    if (!open) {
      setSelectedId(null);
      return;
    }
    const signal = { active: true };
    loadRiders(signal);
    return () => { signal.active = false; };
  }, [open, loadRiders]);

  const handleConfirm = async () => {
    const chosen = riders?.find((r) => r.id === selectedId);
    if (!chosen) return;
    setSubmitting(true);
    try {
      await onReassigned?.(chosen);
      toast.success(
        isReassignment
          ? `Order reassigned to ${chosen.name} successfully.`
          : `Order assigned to ${chosen.name} successfully.`,
      );
      onOpenChange(false);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      const isConflict = err?.status === 409 || err?.code === "CONFLICT";
      if (isConflict) {
        // Stale list — rider was suspended, moved store, or KYC revoked after
        // the list loaded. Refresh so the unavailable rider disappears.
        setSelectedId(null);
        loadRiders();
        toast.error(err?.message ?? "This rider is no longer available. Please select a different rider.");
      } else {
        toast.error(err?.message ?? "Unable to complete the assignment. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      widthPx={DRAWER_WIDTH_PX.default}
      title={isReassignment ? "Reassign Rider" : "Assign Rider"}
      headerClassName="px-5 pt-[30px] pb-[9px]"
      footerClassName="px-5 py-6"
      contentClassName="px-5 py-6"
      footer={
        <div className="flex items-center justify-end gap-3">
          {/* VISUAL-QA: Cancel = green outline. */}
          <Button
            type="button"
            variant="outline"
            className="h-10 w-[163px] rounded-[6px] border-brand-500 px-4 font-bold text-brand-500 hover:bg-brand-50"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-10 w-[163px] rounded-[6px] bg-brand-500 px-4 font-bold text-[#fcfaf5] hover:bg-brand-400"
            onClick={handleConfirm}
            disabled={!selectedId || submitting}
          >
            {submitting
              ? isReassignment ? "Reassigning…" : "Assigning…"
              : isReassignment ? "Reassign" : "Assign"}
          </Button>
        </div>
      }
    >
      {/* VISUAL-QA (fix F): body is a single labeled "Rider" field with a Select
          dropdown of eligible riders (screenshot beats spec — the spec's radio
          card list reading of frame 566:32950 was corrected by visual QA). */}
      <div className="flex flex-col gap-6">
        {/* §5.3: the order is shown read-only, pre-filled. */}
        {contextLabel && (
          <div className="flex flex-col gap-1">
            <Label className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
              Order
            </Label>
            <div className="flex h-9 items-center rounded-[6px] border border-grey-200 bg-grey-50 px-3 text-[12px] font-bold leading-[16px] text-black">
              {contextLabel}
            </div>
          </div>
        )}

        {riders === null ? (
          // OQ-5: loading state not designed.
          <p className="py-6 text-center text-[13px] text-text-grey">Loading riders…</p>
        ) : riders.length === 0 ? (
          // OQ-5: empty state not designed.
          <p className="py-6 text-center text-[13px] text-text-grey">
            No eligible riders available.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <Label
              htmlFor="reassign-rider-select"
              className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black"
            >
              Rider
            </Label>
            <Select
              value={selectedId ?? undefined}
              onValueChange={(value) => setSelectedId(value)}
            >
              <SelectTrigger
                id="reassign-rider-select"
                aria-label="Select a rider to assign"
                className="h-9 w-full text-[12px] font-bold leading-[16px] text-black"
              >
                <SelectValue placeholder="Select Rider" />
              </SelectTrigger>
              <SelectContent nativeScroll viewportMaxHeight={173}>
                {riders.map((rider) => (
                  <SelectItem
                    key={rider.id}
                    value={rider.id}
                    className="h-[33px] rounded-none px-2 text-[14px] text-black focus:bg-grey-100 data-[state=checked]:bg-grey-100 [&>span:first-child]:hidden"
                  >
                    {/* PRD: [Name] · phone · Idle [X min] (list already idle-sorted). */}
                    {rider.name}
                    {rider.phone ? ` · ${rider.phone}` : ""}
                    {` · Idle ${rider.idleSinceDisplay}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}

export default ReassignRiderDrawer;
