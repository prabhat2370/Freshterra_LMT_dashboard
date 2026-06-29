"use client";

// O2 — Return-OTP control (client island).
//
// A forward-delivery OTP is SMS'd to the CUSTOMER at RIDER_REACHED (it proves the
// customer received the order) and must NOT be shown to an admin. So the
// "Generate OTP" control is rendered ONLY for return shipments, and it calls the
// dedicated return-OTP endpoint (POST /admin-lm/shipments/:id/return-otp/generate).

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { generateReturnOtpAction } from "@/lib/server-actions";

export function ReturnOtp({ orderId, isReturn }: { orderId: string; isReturn: boolean }) {
  const [otp, setOtp] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  if (!isReturn) {
    return (
      <span className="text-[12px] font-normal leading-[140%] tracking-[0px] text-text-grey">
        Not applicable
      </span>
    );
  }

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await generateReturnOtpAction(orderId);
      if (!res.ok) { toast.error(res.message || "Couldn't generate the return OTP."); return; }
      setOtp(res.data);
      toast.success("Return OTP generated.");
    } catch {
      toast.error("Couldn't generate the return OTP.");
    } finally {
      setLoading(false);
    }
  };

  // Return OTP is 6 digits.
  const digits = otp.padEnd(6, " ").slice(0, 6).split("");
  return (
    <div className="flex items-end gap-3">
      <div className="flex gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            type="text"
            maxLength={1}
            readOnly
            value={d.trim()}
            className="h-[28px] w-[21px] border-0 border-b border-grey-200 bg-transparent p-0 text-center text-[12px] font-bold leading-[28px] text-black focus:outline-none"
          />
        ))}
      </div>
      <button
        type="button"
        disabled={loading}
        onClick={handleGenerate}
        className="inline-flex h-6 w-[120px] shrink-0 items-center justify-center gap-1.5 rounded-[6px] border-[1.5px] border-brand-500 bg-brand-500 px-2 py-[6px] text-[12px] font-semibold leading-[100%] text-white hover:bg-brand-400 disabled:opacity-60"
      >
        <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
        {loading ? "…" : "Generate"}
      </button>
    </div>
  );
}
