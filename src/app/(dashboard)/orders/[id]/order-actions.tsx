"use client";

// Order-details Actions card, client island (§5.2 + §5.3).
//
// Supervisor post-merge wiring: hosts the Assign/Reassign trigger and mounts
// Dev B's ReassignRiderDrawer (built standalone in riders/). The server page
// renders everything else; only this card needs client state.

import * as React from "react";
import { UserPlus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";
import type { EligibleRider } from "@/types/dashboard";

export interface OrderActionsProps {
  orderId: string;
  /** Currently assigned rider name (null = unassigned → "Assign Order"). */
  riderName: string | null;
}

export function OrderActions({ orderId, riderName }: OrderActionsProps) {
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // Mock-visible state change beyond the toast (per §5.3 CONSTRAINTS): track
  // the rider chosen in the drawer so the card reflects the reassignment.
  // TODO(api): POST /api/orders/{id}/reassign then refetch the order.
  const [assignedTo, setAssignedTo] = React.useState<string | null>(riderName);

  const handleReassigned = (rider: EligibleRider) => {
    setAssignedTo(rider.name);
  };

  return (
    <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
      {/* VISUAL-QA (fix E): design shows an "Actions" heading on this card. */}
      <h2 className="mb-4 text-base font-bold text-foreground">Actions</h2>
      <div className="flex flex-col gap-3">
        {/* §5.2: filled green Assign/Reassign trigger → §5.3 reassign drawer. */}
        <Button
          type="button"
          className="w-full bg-brand-500 text-status-fg hover:bg-brand-400"
          aria-label={assignedTo ? "Reassign order" : "Assign order"}
          onClick={() => setDrawerOpen(true)}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {assignedTo ? "Reassign Order" : "Assign Order"}
        </Button>
        {assignedTo && assignedTo !== riderName && (
          // Mock confirmation line — replaced by a real refetch on integration.
          <p className="text-xs text-text-secondary" role="status">
            Reassigned to {assignedTo}
          </p>
        )}

        {/* Download Invoice (§5.2 outline green).
            gap-comment(OQ-5): download interaction not designed → no-op. */}
        <Button
          type="button"
          variant="outline"
          className="w-full border-brand-500 text-brand-500 hover:bg-brand-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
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
