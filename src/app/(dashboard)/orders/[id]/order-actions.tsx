"use client";

// Order-details Actions card, client island (§5.2 + §5.3).
//
// Supervisor post-merge wiring: hosts the Assign/Reassign trigger and mounts
// Dev B's ReassignRiderDrawer (built standalone in riders/). The server page
// renders everything else; only this card needs client state.

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";
import { reassignOrderRider } from "@/lib/services";
import type { EligibleRider } from "@/types/dashboard";

export interface OrderActionsProps {
  orderId: string;
  /** Currently assigned rider name (null = unassigned → "Assign Order"). */
  riderName: string | null;
}

export function OrderActions({ orderId, riderName }: OrderActionsProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // Track the rider chosen in the drawer so the card reflects the reassignment
  // (visible state change beyond the toast, §5.3 CONSTRAINTS).
  const [assignedTo, setAssignedTo] = React.useState<string | null>(riderName);

  const handleReassigned = async (rider: EligibleRider) => {
    const previous = assignedTo;
    setAssignedTo(rider.name); // optimistic
    try {
      await reassignOrderRider(orderId, rider.id);
    } catch (e) {
      // Persistence failed — revert the optimistic UI and tell the user, rather
      // than leaving a wrong "Reassigned to …" state or crashing on the rejection.
      setAssignedTo(previous);
      toast.error(
        e instanceof Error ? e.message : "Couldn't reassign the rider. Please try again.",
      );
    }
  };

  return (
    <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
      {/* VISUAL-QA (fix E): design shows an "Actions" heading on this card. */}
      <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">Actions</h2>
      <div className="flex flex-col gap-2">
        {/* Reassign / Assign — filled, 40px, 6px radius */}
        <Button
          type="button"
          className="h-[40px] w-full rounded-[6px] bg-brand-500 px-4 py-3 text-[14px] font-semibold text-white hover:bg-brand-400"
          aria-label={assignedTo ? "Reassign order" : "Assign order"}
          onClick={() => setDrawerOpen(true)}
        >
          {assignedTo ? "Reassign Rider" : "Assign Rider"}
        </Button>
        {assignedTo && assignedTo !== riderName && (
          <p className="text-xs text-text-secondary" role="status">
            Reassigned to {assignedTo}
          </p>
        )}

        {/* Download Invoice — outline, 40px, 6px radius, 1.5px border */}
        <Button
          type="button"
          variant="outline"
          className="h-[40px] w-full rounded-[6px] border-[1.5px] border-brand-500 px-4 py-3 text-[14px] font-semibold text-brand-500 hover:bg-brand-50"
        >
          Download Invoice
        </Button>
      </div>

      <ReassignRiderDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        contextLabel={orderId}
        onReassigned={handleReassigned}
      />
    </Card>
  );
}
