"use client";


import { cn } from "@/lib/utils";

type OrderBadgeStatus =
  | "To be Packed"
  | "Ready"
  | "Assigned"
  | "Picked"
  | "Out for Delivery"
  | "Reached Delivery"
  | "Delivery in Progress"
  | "Delivered"
  | "Delivery Attempted"
  | "Delivery attempted"
  | "RTO"
  | "RTO Complete"
  | "Cancelled"
  | "Out for Pickup"
  | "Pickup Completed";

type MonitoringBadgeStatus = "On Time" | "At Risk" | "Breach";

type PresenceBadgeStatus = "Active" | "Inactive" | "Not Present";

type KycBadgeStatus = "Verified" | "Pending" | "Rejected";

type LogBadgeStatus = "Order Assigned" | "Delayed";

type ManagementBadgeStatus = "In Store" | "On Track";

export type BadgeStatus =
  | OrderBadgeStatus
  | MonitoringBadgeStatus
  | PresenceBadgeStatus
  | KycBadgeStatus
  | LogBadgeStatus
  | ManagementBadgeStatus;

type StatusStyle =
  | { kind: "solid"; bg: string }
  | { kind: "soft"; bg: string; fg: string }
  | { kind: "text"; fg: string };

const STATUS_MAP: Record<BadgeStatus, StatusStyle> = {
  "To be Packed":        { kind: "solid", bg: "bg-status-packing" },
  "Ready":               { kind: "solid", bg: "bg-status-ready" },
  "Assigned":            { kind: "solid", bg: "bg-status-assigned" },
  "Picked":              { kind: "solid", bg: "bg-status-assigned" },
  "Out for Delivery":    { kind: "solid", bg: "bg-status-ofd" },
  "Reached Delivery":    { kind: "solid", bg: "bg-status-ofd" },
  "Delivery in Progress":{ kind: "solid", bg: "bg-status-ofd" },
  "Delivered":           { kind: "solid", bg: "bg-status-delivered" },
  "Delivery Attempted":  { kind: "solid", bg: "bg-status-attempted" },
  "Delivery attempted":  { kind: "solid", bg: "bg-status-attempted" },
  "RTO":                 { kind: "solid", bg: "bg-status-rto" },
  "RTO Complete":        { kind: "solid", bg: "bg-status-rto" },
  "Cancelled":           { kind: "soft", bg: "bg-grey-100", fg: "text-text-secondary" },
  "Out for Pickup":      { kind: "solid", bg: "bg-status-pickup" },
  "Pickup Completed":    { kind: "solid", bg: "bg-status-pickup" },

  "On Time": { kind: "solid", bg: "bg-status-ontime" },
  "At Risk": { kind: "solid", bg: "bg-status-atrisk" },
  "Breach":  { kind: "solid", bg: "bg-status-breach" },

  "Active":      { kind: "solid", bg: "bg-status-ontime" },
  "Inactive":    { kind: "solid", bg: "bg-status-atrisk" },
  "Not Present": { kind: "solid", bg: "bg-status-breach" },

  "Verified": { kind: "text", fg: "text-[#039855]" },
  "Pending":  { kind: "text", fg: "text-status-atrisk" },
  "Rejected": { kind: "text", fg: "text-status-breach" },

  "Order Assigned": { kind: "solid", bg: "bg-status-assigned" },
  "Delayed":        { kind: "soft", bg: "bg-amber-50", fg: "text-status-atrisk" },

  "In Store":  { kind: "solid", bg: "bg-status-delivered" },
  "On Track":  { kind: "solid", bg: "bg-status-delivered" },
};

export interface StatusBadgeProps {
  status: BadgeStatus;
  label?: string;
  emphasis?: "solid";
  className?: string;
}

const SOFT_FG_TO_SOLID_BG: Record<string, string> = {
  "text-status-atrisk": "bg-status-atrisk",
  "text-status-breach": "bg-status-breach",
  "text-status-ontime": "bg-status-ontime",
};

export function StatusBadge({ status, label, emphasis, className }: StatusBadgeProps) {
  const style = STATUS_MAP[status] as StatusStyle | undefined;
  const text = label ?? status;

  if (!style) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-sm bg-grey-100 px-2 py-[3px] text-xs font-medium text-text-secondary",
          className,
        )}
      >
        {text}
      </span>
    );
  }

  if (style.kind === "text") {
    return (
      <span className={cn("inline-flex items-center text-[12px] font-bold leading-4 tracking-[0px]", style.fg, className)}>
        {text}
      </span>
    );
  }

  const chipBase =
    "inline-flex h-5 items-center justify-center rounded-md px-1 text-[10px] font-semibold leading-[14px] whitespace-nowrap";

  if (style.kind === "soft") {
    if (emphasis === "solid") {
      const solidBg = SOFT_FG_TO_SOLID_BG[style.fg] ?? "bg-status-atrisk";
      return (
        <span className={cn(chipBase, solidBg, "text-status-fg", className)}>{text}</span>
      );
    }
    return <span className={cn(chipBase, style.bg, style.fg, className)}>{text}</span>;
  }

  return <span className={cn(chipBase, style.bg, "text-status-fg", className)}>{text}</span>;
}
