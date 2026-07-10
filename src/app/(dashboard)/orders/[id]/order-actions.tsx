"use client";


import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReassignRiderDrawer } from "@/app/(dashboard)/riders/reassign-rider-drawer";
import { type OrderInvoice } from "@/lib/services";
import { reassignOrderRiderAction } from "@/lib/server-actions";
import { ApiError } from "@/lib/api/client";
import { loadSession, type StaffRole } from "@/lib/auth/session";
import type { EligibleRider, OrderStatus } from "@/types/dashboard";

const ASSIGNABLE_STATUSES: readonly OrderStatus[] = ["Ready", "Assigned"];

const ASSIGN_ROLES: readonly StaffRole[] = ["lm_dispatcher", "lm_store_manager", "lm_ops_admin"];

const INVOICE_STATUS_MSG: Record<string, string> = {
  NOT_FOUND:        "No invoice found for this order.",
  NO_DELIVERY_NOTE: "Invoice unavailable — no delivery note yet.",
  UNCONFIGURED:     "Invoicing isn't configured yet.",
  UNAVAILABLE:      "Invoice is currently unavailable.",
};

export interface OrderActionsProps {
  orderId: string;
  riderName: string | null;
  invoice: OrderInvoice | null;
  storeId?: string;
  contextLabel?: string;
  status: OrderStatus;
}

export function OrderActions({ orderId, riderName, invoice, storeId, contextLabel, status }: OrderActionsProps) {
  const lifecycleAllows = ASSIGNABLE_STATUSES.includes(status);
  const [canAssignRole, setCanAssignRole] = React.useState(false);
  React.useEffect(() => {
    const r = loadSession()?.role;
    setCanAssignRole(!!r && ASSIGN_ROLES.includes(r));
  }, []);
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [assignedTo, setAssignedTo] = React.useState<string | null>(riderName);

  const handleReassigned = async (rider: EligibleRider) => {
    const res = await reassignOrderRiderAction(orderId, rider.id);
    if (!res.ok) throw new ApiError(res.code, res.status, res.message);
    setAssignedTo(rider.name);
    router.refresh();
  };

  const invoiceReady = invoice?.status === "READY" && !!invoice.invoiceUrl;

  const handleDownloadInvoice = () => {
    if (invoiceReady && invoice?.invoiceUrl) {
      const a = document.createElement("a");
      a.href = invoice.invoiceUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    toast.error(INVOICE_STATUS_MSG[invoice?.status ?? ""] ?? "Invoice is currently unavailable.");
  };

  return (
    <Card className="rounded-[length:var(--radius-panel)] p-4 shadow-none">
      <h2 className="mb-3 text-[14px] font-bold leading-[16px] tracking-[0%] text-black">Actions</h2>
      <div className="flex flex-col gap-2">
        {canAssignRole && (
          <>
            <Button
              type="button"
              disabled={!lifecycleAllows}
              title={!lifecycleAllows ? "Reassignment isn't available for this order's current status." : undefined}
              className="h-[40px] w-full rounded-[6px] bg-brand-500 px-4 py-3 text-[14px] font-semibold text-white hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-500"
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
          </>
        )}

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
        contextLabel={contextLabel ?? orderId}
        storeId={storeId}
        onReassigned={handleReassigned}
        isReassignment={assignedTo !== null}
      />
    </Card>
  );
}
