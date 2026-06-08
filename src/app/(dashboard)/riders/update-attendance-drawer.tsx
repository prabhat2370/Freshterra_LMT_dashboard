"use client";

/**
 * UpdateAttendanceDrawer — spec §5.6 (Update Attendance drawer, `585:33762`
 * overlay).
 *
 * SideDrawer (attendance width preset, §5.6 narrower variant) with the §5.6
 * fields: Rider (read-only, pre-filled), Punch In Time / Punch Out Time
 * (clock-icon time pickers), a "Time" label, and a Reason textarea with a
 * `0/240` counter (ATTENDANCE_REASON_MAX). Sticky footer: Cancel (outline) /
 * Update (filled green). Confirm → submitAttendance → sonner success toast +
 * close. SideDrawer (ui/sheet) provides scrim/focus-trap/Esc/close-X.
 *
 * ENTRY POINT (supervisor note): §5.6 places this drawer as an overlay on the
 * Rider detail / Port View screen (§5.5), which is NOT in the pilot and is outside
 * this dev's boundary (riders/** roster page). So it is built standalone +
 * exported cleanly for the Rider-detail owner to import. The roster page (§5.4)
 * mounts it from a roster row action as a usable entry point on THIS screen (see
 * client view).
 *
 * gaps/OQs:
 *  - OQ-6: the "Time" label has no field beneath it in the design ("computed
 *    duration?"). Rendered as a read-only computed worked-duration line derived
 *    from punch-in/out; gap-commented — confirm intent.
 *  - Time pickers use native <input type="time"> (the clock affordance is native;
 *    §3 TimePicker is an undesigned-internals BUILD). No custom clock popover.
 *  - OQ-5: validation/error states aren't designed; Update is disabled until both
 *    punch times are set (minimal, gap-commented).
 */

import * as React from "react";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { SideDrawer, DRAWER_WIDTH_PX } from "@/components/dashboard/side-drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { submitAttendance } from "@/lib/dashboard-mock";
import { ATTENDANCE_REASON_MAX } from "@/types/dashboard";
import type { AttendanceDraft } from "@/types/dashboard";
import { cn } from "@/lib/utils";

export interface UpdateAttendanceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rider this attendance update is for (id + display name). */
  riderId: string;
  riderName: string;
  /** Called after a successful submit (parent can refetch — visible state change). */
  onUpdated?: (draft: AttendanceDraft) => void;
}

/** Computes a "Xh Ym" worked-duration label from two HH:MM time strings. */
function workedDuration(punchIn: string, punchOut: string): string | null {
  if (!punchIn || !punchOut) return null;
  const [inH, inM] = punchIn.split(":").map(Number);
  const [outH, outM] = punchOut.split(":").map(Number);
  if ([inH, inM, outH, outM].some((n) => Number.isNaN(n))) return null;
  let mins = outH * 60 + outM - (inH * 60 + inM);
  if (mins < 0) mins += 24 * 60; // wrap past midnight
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

export function UpdateAttendanceDrawer({
  open,
  onOpenChange,
  riderId,
  riderName,
  onUpdated,
}: UpdateAttendanceDrawerProps) {
  const [punchIn, setPunchIn] = React.useState("");
  const [punchOut, setPunchOut] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Reset the form whenever the drawer closes.
  React.useEffect(() => {
    if (!open) {
      setPunchIn("");
      setPunchOut("");
      setReason("");
    }
  }, [open]);

  const duration = workedDuration(punchIn, punchOut);
  const remaining = ATTENDANCE_REASON_MAX - reason.length;

  const handleSubmit = async () => {
    setSubmitting(true);
    const draft: AttendanceDraft = {
      riderId,
      riderName,
      punchInTime: punchIn,
      punchOutTime: punchOut,
      reason,
    };
    try {
      await submitAttendance(draft);
      onUpdated?.(draft);
      // PROPOSED copy — §5.6 specifies a confirmation toast but not its exact
      // string (OQ-6). Replace when the design copy lands.
      toast.success(`Attendance updated for ${riderName}`);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      widthPx={DRAWER_WIDTH_PX.attendance}
      title="Update Attendance"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            className="border-brand-500 text-brand-500 hover:bg-brand-50"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          {/* VISUAL-QA (AD-01 / AD-04 / AD-05): Update = solid brand-green
              (#18532f) — was the shadcn default near-black --primary leaking
              zinc-900; h-40; Manrope Bold (700); text #fcfaf5. */}
          <Button
            type="button"
            onClick={handleSubmit}
            className="h-10 bg-brand-500 font-bold text-[#fcfaf5] hover:bg-brand-400"
            // OQ-5: validation not designed — require both punch times.
            disabled={submitting || !punchIn || !punchOut}
          >
            {submitting ? "Updating…" : "Update"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Rider — read-only, pre-filled (§5.6 "filled 'Pankaj Kumar'"). */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="attendance-rider" className="text-xs text-text-secondary">
            Rider
          </Label>
          <input
            id="attendance-rider"
            value={riderName}
            readOnly
            className="flex h-9 w-full rounded-md border border-grey-200 bg-grey-50 px-3 text-sm text-foreground focus:outline-none"
          />
        </div>

        {/* Punch In / Punch Out time pickers (clock-icon). */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="punch-in" className="text-xs text-text-secondary">
              Punch In Time
            </Label>
            <div className="flex items-center gap-2 rounded-md border border-grey-200 px-3 focus-within:ring-1 focus-within:ring-brand-500">
              <input
                id="punch-in"
                type="time"
                value={punchIn}
                onChange={(e) => setPunchIn(e.target.value)}
                className="h-9 w-full bg-transparent text-sm text-foreground focus:outline-none"
              />
              <Clock className="h-4 w-4 shrink-0 text-text-grey" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="punch-out" className="text-xs text-text-secondary">
              Punch Out Time
            </Label>
            <div className="flex items-center gap-2 rounded-md border border-grey-200 px-3 focus-within:ring-1 focus-within:ring-brand-500">
              <input
                id="punch-out"
                type="time"
                value={punchOut}
                onChange={(e) => setPunchOut(e.target.value)}
                className="h-9 w-full bg-transparent text-sm text-foreground focus:outline-none"
              />
              <Clock className="h-4 w-4 shrink-0 text-text-grey" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* "Time" label (§5.6). OQ-6: no field beneath in design — rendered as a
            computed worked-duration read-out. Confirm intent. */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-text-secondary">Time</span>
          <span className="text-sm font-medium text-foreground">
            {duration ?? "—"}
          </span>
        </div>

        {/* Reason textarea with 0/240 counter. */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="attendance-reason" className="text-xs text-text-secondary">
            Reason
          </Label>
          <Textarea
            id="attendance-reason"
            value={reason}
            maxLength={ATTENDANCE_REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
            placeholder={`Enter reason for manual attendance update (max ${ATTENDANCE_REASON_MAX} characters)`}
            className="min-h-[96px] border-grey-200 text-sm"
            aria-describedby="attendance-reason-counter"
          />
          <span
            id="attendance-reason-counter"
            className={cn(
              "self-end text-xs",
              remaining === 0 ? "text-status-breach" : "text-text-grey",
            )}
          >
            {reason.length}/{ATTENDANCE_REASON_MAX}
          </span>
        </div>
      </div>
    </SideDrawer>
  );
}

export default UpdateAttendanceDrawer;
