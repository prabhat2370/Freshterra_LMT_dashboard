"use client";

// Order-details Actions card, client island (§5.2 + §5.3).
//
// Supervisor post-merge wiring: hosts the Assign/Reassign trigger and mounts
// Dev B's ReassignRiderDrawer (built standalone in riders/). The server page
// renders everything else; only this card needs client state.

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";
import { type OrderInvoice } from "@/lib/services";
import { reassignOrderRiderAction } from "@/lib/server-actions";
import { ApiError } from "@/lib/api/client";
import type { EligibleRider } from "@/types/dashboard";

// O3 — human-readable copy for non-READY invoice statuses.
const INVOICE_STATUS_MSG: Record<string, string> = {
  NOT_FOUND:        "No invoice found for this order.",
  NO_DELIVERY_NOTE: "Invoice unavailable — no delivery note yet.",
  UNCONFIGURED:     "Invoicing isn't configured yet.",
  UNAVAILABLE:      "Invoice is currently unavailable.",
};

export interface OrderActionsProps {
  orderId: string;
  /** Currently assigned rider name (null = unassigned → "Assign Order"). */
  riderName: string | null;
  /** Invoice availability, probed SERVER-side and passed in (O3). null → unavailable. */
  invoice: OrderInvoice | null;
}

export function OrderActions({ orderId, riderName, invoice }: OrderActionsProps) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // Track the rider chosen in the drawer so the card reflects the reassignment
  // (visible state change beyond the toast, §5.3 CONSTRAINTS).
  const [assignedTo, setAssignedTo] = React.useState<string | null>(riderName);

  const handleReassigned = async (rider: EligibleRider) => {
    // Let the error propagate to the drawer — it owns CONFLICT-specific feedback
    // (KYC not approved, suspended, wrong store) and list refresh. Update local
    // state only after the API confirms success.
    const res = await reassignOrderRiderAction(orderId, rider.id);
    // Re-throw as an ApiError so the drawer's CONFLICT (409) handling still fires;
    // the structured result carries the code/status across the Server Action boundary.
    if (!res.ok) throw new ApiError(res.code, res.status, res.message);
    setAssignedTo(rider.name);          // optimistic — card reflects it immediately
    router.refresh();                   // re-pull the server page so the rest stays in sync
  };

  // O3 — invoice availability is probed SERVER-side (passed as a prop). The
  // ERPNext invoice is only READY once a delivery note exists; other statuses
  // (UNCONFIGURED, NOT_FOUND, …) mean there's nothing to download.
  const invoiceReady = invoice?.status === "READY" && !!invoice.invoiceUrl;

  const handleDownloadInvoice = () => {
    if (invoiceReady && invoice?.invoiceUrl) {
      // Opened synchronously inside the click gesture so popup blockers don't
      // intercept it; fall back to a same-tab navigation if a blocker still wins.
      const win = window.open(invoice.invoiceUrl, "_blank", "noopener,noreferrer");
      if (!win) window.location.href = invoice.invoiceUrl;
      return;
    }
    toast.error(INVOICE_STATUS_MSG[invoice?.status ?? ""] ?? "Invoice is currently unavailable.");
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

        {/* Download Invoice — outline, 40px, 6px radius, 1.5px border. Disabled
            once we've confirmed no invoice is available (e.g. UNCONFIGURED). */}
        <Button
          type="button"
          variant="outline"
          disabled={!invoiceReady}
          onClick={handleDownloadInvoice}
          className="h-[40px] w-full rounded-[6px] border-[1.5px] border-brand-500 px-4 py-3 text-[14px] font-semibold text-brand-500 hover:bg-brand-50"
        >
          {invoiceReady ? "Download Invoice" : "Invoice Unavailable"}
        </Button>
      </div>

      <ReassignRiderDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        contextLabel={orderId}
        onReassigned={handleReassigned}
        isReassignment={assignedTo !== null}
      />
    </Card>
  );
}
