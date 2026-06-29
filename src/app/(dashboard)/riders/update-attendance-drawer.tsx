"use client";

import * as React from "react";
import { toast } from "sonner";
import { Clock, ChevronLeft, ChevronRight, X } from "lucide-react";
import { SideDrawer, DRAWER_WIDTH_PX } from "@/components/dashboard/side-drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { submitAttendanceAction } from "@/lib/server-actions";
import { ATTENDANCE_REASON_MAX } from "@/types/dashboard";
import type { AttendanceDraft } from "@/types/dashboard";
import { cn } from "@/lib/utils";

export interface UpdateAttendanceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  riderId: string;
  riderName: string;
  /** Rider's store code — sent as store_id for mark-present (required). */
  storeId?: string;
  onUpdated?: (draft: AttendanceDraft) => void;
  // Prefill values (ISO) — the drawer seeds the pickers from today's latest entry
  // for convenience; submit still APPENDS a new entry (never edits in place).
  initialPunchIn?: string;   // ISO
  initialPunchOut?: string;  // ISO
  initialReason?: string;
}

/** Format an ISO timestamp as the DateTimePicker's "DD/MM/YYYY, HH:MM AM/PM". */
function isoToPickerValue(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy}, ${String(h).padStart(2, "0")}:${min} ${ampm}`;
}

function extractHM(val: string): { h: number; m: number } | null {
  // Parses both "HH:MM" and "DD/MM/YYYY, HH:MM AM/PM"
  const match = val.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const ap = match[3]?.toUpperCase();
  if (ap === "PM" && h !== 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return { h, m };
}

/** Parse a "DD/MM/YYYY, HH:MM AM/PM" value (DateTimePicker output) to a Date. */
function parseDateTime(val: string): Date | null {
  const m = val.match(/^(\d{2})\/(\d{2})\/(\d{4}),\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[4], 10);
  const min = parseInt(m[5], 10);
  const ap = m[6].toUpperCase();
  if (ap === "PM" && h !== 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10), h, min);
}

// ─── DateTimePicker ──────────────────────────────────────────────────────────
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function DateTimePicker({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string; // "HH:MM" 24h
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = React.useState(false);
  const now = new Date();
  const nowH = now.getHours();
  const nowH12 = nowH % 12 || 12;
  const [viewYear, setViewYear] = React.useState(now.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(now.getMonth());
  const [selectedDay, setSelectedDay] = React.useState<number | null>(now.getDate());
  const [selectedMonth, setSelectedMonth] = React.useState<number | null>(now.getMonth());
  const [selectedYear, setSelectedYear] = React.useState<number | null>(now.getFullYear());
  const [hours, setHours] = React.useState(String(nowH12).padStart(2, "0"));
  const [minutes, setMinutes] = React.useState(String(now.getMinutes()).padStart(2, "0"));
  const [ampm, setAmpm] = React.useState<"AM" | "PM">(nowH >= 12 ? "PM" : "AM");

  // Sync picker state when reopened with an existing value
  React.useEffect(() => {
    if (open && value) {
      const t = extractHM(value);
      if (t) {
        const isPm = t.h >= 12;
        setAmpm(isPm ? "PM" : "AM");
        setHours(String(isPm ? (t.h - 12 || 12) : (t.h || 12)).padStart(2, "0"));
        setMinutes(String(t.m).padStart(2, "0"));
      }
      // Parse stored date portion "DD/MM/YYYY, ..."
      const dateMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      if (dateMatch) {
        setSelectedDay(parseInt(dateMatch[1], 10));
        setSelectedMonth(parseInt(dateMatch[2], 10) - 1);
        setSelectedYear(parseInt(dateMatch[3], 10));
        setViewMonth(parseInt(dateMatch[2], 10) - 1);
        setViewYear(parseInt(dateMatch[3], 10));
      }
    }
  }, [open]);

  // Calendar grid
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
  const cells: { day: number; thisMonth: boolean }[] = [];
  for (let i = 0; i < firstDayOfWeek; i++)
    cells.push({ day: prevMonthDays - firstDayOfWeek + 1 + i, thisMonth: false });
  for (let d = 1; d <= daysInMonth; d++)
    cells.push({ day: d, thisMonth: true });
  const remaining = 42 - cells.length;
  for (let i = 1; i <= remaining; i++)
    cells.push({ day: i, thisMonth: false });

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const confirm = () => {
    const day = selectedDay ?? now.getDate();
    const month = selectedMonth ?? now.getMonth();
    const year = selectedYear ?? now.getFullYear();
    const dateStr = `${String(day).padStart(2, "0")}/${String(month + 1).padStart(2, "0")}/${year}`;
    const hh = String(parseInt(hours, 10) || 12).padStart(2, "0");
    const mm = String(parseInt(minutes, 10) || 0).padStart(2, "0");
    onChange(`${dateStr}, ${hh}:${mm} ${ampm}`);
    setOpen(false);
  };

  // Display label — value is already "DD/MM/YYYY, HH:MM AM/PM"
  const displayValue = value;

  // Close on outside click
  const popupRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        popupRef.current && !popupRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div className="relative">
      {/* Trigger field */}
      <div
        ref={triggerRef}
        id={id}
        role="button"
        tabIndex={0}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === "Enter" && setOpen((o) => !o)}
        className="flex h-9 cursor-pointer items-center justify-between rounded-md border border-grey-200 px-3 focus:outline-none focus:ring-1 focus:ring-brand-500"
      >
        <span className={cn("text-[12px] font-bold leading-[16px] tracking-[0px]", value ? "text-black" : "text-text-grey font-normal")}>
          {value ? displayValue : placeholder}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {/* Clear (×) — removes the selected time so the field can be left empty. */}
          {value && (
            <button
              type="button"
              aria-label="Clear time"
              onClick={(e) => { e.stopPropagation(); onChange(""); setOpen(false); }}
              className="flex h-4 w-4 items-center justify-center rounded-full text-text-grey hover:bg-grey-100 hover:text-black"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <Clock className="h-4 w-4 text-text-grey" aria-hidden="true" />
        </div>
      </div>

      {/* Popup */}
      {open && (
        <div
          ref={popupRef}
          className="absolute left-0 top-full z-50 mt-1 w-[328px] rounded-xl border border-grey-200 bg-white p-4 shadow-lg"
        >
          {/* Month / Year nav */}
          <div className="mb-3 flex items-center justify-between">
            {/* Left: month name + year with year-navigation arrows */}
            <div className="flex items-center gap-1">
              <span className="text-sm font-bold text-black">
                {MONTH_NAMES[viewMonth]}
              </span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y - 1)}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-grey-100"
              >
                <ChevronLeft className="h-3 w-3 text-text-grey" />
              </button>
              <span className="text-sm font-bold text-black">{viewYear}</span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y + 1)}
                className="flex h-6 w-6 items-center justify-center rounded hover:bg-grey-100"
              >
                <ChevronRight className="h-3 w-3 text-text-grey" />
              </button>
            </div>
            {/* Right: month navigation arrows */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                className="flex h-7 w-7 items-center justify-center rounded hover:bg-grey-100"
              >
                <ChevronLeft className="h-4 w-4 text-text-grey" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                className="flex h-7 w-7 items-center justify-center rounded hover:bg-grey-100"
              >
                <ChevronRight className="h-4 w-4 text-text-grey" />
              </button>
            </div>
          </div>

          {/* Day headers */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {DAY_NAMES.map((d) => (
              <div key={d} className="py-1 text-[10px] font-medium text-text-grey">{d}</div>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7 text-center">
            {cells.map((cell, i) => {
              const isSelected =
                cell.thisMonth &&
                cell.day === selectedDay &&
                viewMonth === selectedMonth &&
                viewYear === selectedYear;
              const isToday =
                cell.thisMonth &&
                cell.day === now.getDate() &&
                viewMonth === now.getMonth() &&
                viewYear === now.getFullYear();
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (cell.thisMonth) {
                      setSelectedDay(cell.day);
                      setSelectedMonth(viewMonth);
                      setSelectedYear(viewYear);
                    }
                  }}
                  className={cn(
                    "mx-auto my-0.5 flex h-8 w-8 items-center justify-center rounded-full text-sm",
                    !cell.thisMonth && "text-grey-300 cursor-default",
                    cell.thisMonth && !isSelected && "text-black hover:bg-grey-100",
                    isSelected && "bg-brand-500 text-white",
                    isToday && !isSelected && "font-bold text-brand-500",
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Time picker */}
          <div className="mt-3 flex items-center gap-3 border-t border-grey-100 pt-3">
            <span className="text-sm font-bold text-black">Time</span>
            {/* HH : MM */}
            <div className="flex items-center gap-0.5 rounded-md border border-grey-200 px-2 py-1">
              <input
                type="text"
                value={hours}
                maxLength={2}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                  const n = parseInt(v, 10);
                  if (!v || (n >= 1 && n <= 12)) setHours(v);
                }}
                onBlur={() => setHours((h) => String(parseInt(h || "12", 10)).padStart(2, "0"))}
                className="w-6 bg-transparent text-center text-sm font-medium text-black focus:outline-none"
              />
              <span className="text-sm font-medium text-black">:</span>
              <input
                type="text"
                value={minutes}
                maxLength={2}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                  const n = parseInt(v, 10);
                  if (!v || (n >= 0 && n <= 59)) setMinutes(v);
                }}
                onBlur={() => setMinutes((m) => String(parseInt(m || "0", 10)).padStart(2, "0"))}
                className="w-6 bg-transparent text-center text-sm font-medium text-black focus:outline-none"
              />
            </div>
            {/* AM / PM */}
            <div className="flex overflow-hidden rounded-md border border-grey-200">
              <button
                type="button"
                onClick={() => setAmpm("AM")}
                className={cn(
                  "px-3 py-1 text-sm font-medium",
                  ampm === "AM" ? "bg-brand-500 text-white" : "text-text-grey hover:bg-grey-50",
                )}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => setAmpm("PM")}
                className={cn(
                  "px-3 py-1 text-sm font-medium",
                  ampm === "PM" ? "bg-brand-500 text-white" : "text-text-grey hover:bg-grey-50",
                )}
              >
                PM
              </button>
            </div>
            <button
              type="button"
              onClick={confirm}
              className="ml-auto rounded-md bg-brand-500 px-3 py-1 text-sm font-bold text-white hover:bg-brand-400"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── UpdateAttendanceDrawer ───────────────────────────────────────────────────
export function UpdateAttendanceDrawer({
  open,
  onOpenChange,
  riderId,
  riderName,
  storeId,
  onUpdated,
  initialPunchIn,
  initialPunchOut,
  initialReason,
}: UpdateAttendanceDrawerProps) {
  const [punchIn, setPunchIn] = React.useState("");
  const [punchOut, setPunchOut] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  // §5.6 inline validation errors (Punch In required, Punch Out optional but must
  // be after Punch In, Reason required).
  const [errors, setErrors] = React.useState<{ punchIn?: string; punchOut?: string; reason?: string }>({});

  React.useEffect(() => {
    if (open) {
      // ✅ A2 — prefill from the session being edited (no-op in create mode).
      setPunchIn(isoToPickerValue(initialPunchIn ?? ""));
      setPunchOut(isoToPickerValue(initialPunchOut ?? ""));
      setReason(initialReason ?? "");
      setErrors({});
    } else {
      setPunchIn("");
      setPunchOut("");
      setReason("");
      setErrors({});
    }
  }, [open, initialPunchIn, initialPunchOut, initialReason]);

  const remaining = ATTENDANCE_REASON_MAX - reason.length;

  const handleSubmit = async () => {
    // §5.6 validation — surface inline errors instead of submitting bad input.
    const next: { punchIn?: string; punchOut?: string; reason?: string } = {};
    if (!punchIn) next.punchIn = "Please enter a punch-in time.";
    if (!reason.trim()) next.reason = "Please enter a reason for the manual update.";
    if (punchIn && punchOut) {
      const pin = parseDateTime(punchIn);
      const pout = parseDateTime(punchOut);
      if (pin && pout && pout.getTime() <= pin.getTime()) {
        next.punchOut = "Check-out time must be after check-in time.";
      }
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    // ✅ A1 — convert the picker's display strings to ISO for the API
    // (mark-present now accepts punch_in_time / punch_out_time).
    const pinDate = parseDateTime(punchIn);
    const poutDate = punchOut ? parseDateTime(punchOut) : null;
    const draft: AttendanceDraft = {
      riderId,
      riderName,
      storeId,
      punchInTime:  pinDate ? pinDate.toISOString() : "",
      punchOutTime: poutDate ? poutDate.toISOString() : "",
      reason,
    };
    try {
      // APPEND-ONLY flow: every save records a NEW attendance entry (mark-present)
      // — we never edit an existing session in place. The drawer prefills from
      // today's latest entry for convenience, but each submit creates a new row,
      // so the table keeps the full punch-in/punch-out history for the day.
      const res = await submitAttendanceAction(draft);
      if (!res.ok) {
        // Surface the failure (e.g. 403 for non-manager roles); keep the drawer
        // open so the user can retry.
        toast.error(res.message || "Couldn't update attendance. Please try again.");
        return;
      }
      onUpdated?.(draft);
      toast.success(`Attendance updated for ${riderName}`);
      onOpenChange(false);
    } catch {
      toast.error("Couldn't update attendance. Please try again.");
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
      headerClassName="px-5 pt-[30px] pb-[9px]"
      footerClassName="px-5 py-6"
      contentClassName="px-5 py-6"
      footer={
        <div className="flex items-center justify-end gap-3">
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
            onClick={handleSubmit}
            className="h-10 w-[163px] rounded-[6px] bg-brand-500 px-4 font-bold text-[#fcfaf5] hover:bg-brand-400"
            disabled={submitting}
          >
            {submitting ? "Updating…" : "Update"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Rider */}
        <div className="flex flex-col gap-1">
          <Label htmlFor="attendance-rider" className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
            Rider
          </Label>
          <input
            id="attendance-rider"
            value={riderName}
            readOnly
            className="flex h-9 w-full rounded-md border border-grey-200 bg-grey-50 px-3 text-sm text-foreground focus:outline-none"
          />
        </div>

        {/* Punch In / Punch Out */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="punch-in" className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
              Punch In Time
            </Label>
            <DateTimePicker
              id="punch-in"
              value={punchIn}
              onChange={(v) => { setPunchIn(v); setErrors((e) => ({ ...e, punchIn: undefined })); }}
              placeholder="Select Punch In Time"
            />
            {errors.punchIn && (
              <span className="text-xs text-status-breach">{errors.punchIn}</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="punch-out" className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
              Punch Out Time
            </Label>
            <DateTimePicker
              id="punch-out"
              value={punchOut}
              onChange={(v) => { setPunchOut(v); setErrors((e) => ({ ...e, punchOut: undefined })); }}
              placeholder="Select Punch Out Time"
            />
            {errors.punchOut && (
              <span className="text-xs text-status-breach">{errors.punchOut}</span>
            )}
          </div>
        </div>

        {/* Reason */}
        <div className="flex flex-col gap-1">
          <Label htmlFor="attendance-reason" className="text-[12px] font-normal leading-[140%] tracking-[0px] text-black">
            Reason
          </Label>
          <Textarea
            id="attendance-reason"
            value={reason}
            maxLength={ATTENDANCE_REASON_MAX}
            onChange={(e) => { setReason(e.target.value); setErrors((er) => ({ ...er, reason: undefined })); }}
            placeholder={`Enter reason for manual attendance update (max ${ATTENDANCE_REASON_MAX} characters)`}
            className="min-h-[96px] border-grey-200 text-sm"
            aria-describedby="attendance-reason-counter"
          />
          <div className="flex items-center justify-between">
            {errors.reason ? (
              <span className="text-xs text-status-breach">{errors.reason}</span>
            ) : <span />}
            <span
              id="attendance-reason-counter"
              className={cn("text-xs", remaining === 0 ? "text-status-breach" : "text-text-grey")}
            >
              {reason.length}/{ATTENDANCE_REASON_MAX}
            </span>
          </div>
        </div>
      </div>
    </SideDrawer>
  );
}

export default UpdateAttendanceDrawer;
