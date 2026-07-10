"use client";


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
  contextLabel?: string;
  storeId?: string;
  onReassigned?: (rider: EligibleRider) => Promise<void>;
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
    getEligibleRidersAction(storeId)
      .then((list) => { if (!signal || signal.active) setRiders(list); })
      .catch(() => { if (!signal || signal.active) setRiders([]); });
  }, [storeId]);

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
      <div className="flex flex-col gap-6">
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
          <p className="py-6 text-center text-[13px] text-text-grey">Loading riders…</p>
        ) : riders.length === 0 ? (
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
