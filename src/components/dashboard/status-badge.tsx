"use client";

/**
 * StatusBadge — ONE central status→style map for every §4 status family.
 *
 * Spec refs: §3 (StatusBadge ⚑, EXTEND badge.tsx), §4 TOKEN MAP (status-* tokens),
 * §5 (Express Hub order statuses, Rider management presence/KYC, Logs event statuses,
 * Order details monitoring badges).
 *
 * Driven entirely by the WP-T0 status tokens in globals.css (bg-status-*).
 * Text label is ALWAYS rendered — never color-only (a11y, spec CONSTRAINTS).
 * Typed by the union of every status string the design uses across screens, so a
 * caller passing an Order["status"], RiderPresenceStatus, KycStatus, MonitoringStatus
 * or LogStatus value gets a compile-time-checked badge.
 */

import { cn } from "@/lib/utils";

// ─── Status union (covers all §4 families) ──────────────────────────────────
// Order lifecycle (types/dashboard.ts OrderStatus) + Express Hub copy (§5.1):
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
  | "Delivery attempted" // §5.1 screenshot casing variant
  | "RTO"
  | "RTO Complete"
  | "Out for Pickup"
  | "Pickup Completed";

// Monitoring (§5.2 / types MonitoringStatus):
type MonitoringBadgeStatus = "On Time" | "At Risk" | "Breach";

// Rider presence (§5.4 / types RiderPresenceStatus):
type PresenceBadgeStatus = "Active" | "Inactive" | "Not Present";

// KYC (§5.4 / types KycStatus):
type KycBadgeStatus = "Verified" | "Pending" | "Rejected";

// Logs event statuses (§5.8 / types LogStatus):
type LogBadgeStatus = "Order Assigned" | "Delayed";
// (At Risk / Delivered / Delivery Attempted already covered above.)

// Management table statuses (§5.5):
type ManagementBadgeStatus = "In Store" | "On Track";

export type BadgeStatus =
  | OrderBadgeStatus
  | MonitoringBadgeStatus
  | PresenceBadgeStatus
  | KycBadgeStatus
  | LogBadgeStatus
  | ManagementBadgeStatus;

// ─── Style families ─────────────────────────────────────────────────────────
// "solid"  = filled bg + white text (Express Hub / Logs status pills, §5.1/§5.8).
// "soft"   = tinted bg + colored text (monitoring badges on Order details, §5.2).
// "text"   = colored text only, no chip (KYC "Verified" green text, §5.4).
type StatusStyle =
  | { kind: "solid"; bg: string } // bg-* token; text is status-fg (white)
  | { kind: "soft"; bg: string; fg: string }
  | { kind: "text"; fg: string };

// Single source of truth. Every value below maps to a WP-T0 token (no raw hex).
const STATUS_MAP: Record<BadgeStatus, StatusStyle> = {
  // ── Order lifecycle (solid pills) ──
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
  "Out for Pickup":      { kind: "solid", bg: "bg-status-pickup" },
  "Pickup Completed":    { kind: "solid", bg: "bg-status-pickup" },

  // ── Monitoring (§5.2 TopBar badges) ──
  // VISUAL-QA (OD-02 / SUMMARY fix 2): the audit's computed comparison REVERSES
  // the earlier soft-tint reading — the final design renders these as SOLID fills
  // with white text (#e39b08-family amber / red), not pale tints with colored
  // text. Switched soft→solid; bg uses the design status hue.
  "On Time": { kind: "solid", bg: "bg-status-ontime" },
  "At Risk": { kind: "solid", bg: "bg-status-atrisk" },
  "Breach":  { kind: "solid", bg: "bg-status-breach" },

  // ── Rider presence (solid — §5.4: Active=green, Inactive=amber, Not Present=red) ──
  "Active":      { kind: "solid", bg: "bg-status-ontime" },
  "Inactive":    { kind: "solid", bg: "bg-status-atrisk" },
  "Not Present": { kind: "solid", bg: "bg-status-breach" },

  // ── KYC (§5.4: "Verified" shown as green text, not a chip) ──
  "Verified": { kind: "text", fg: "text-[#039855]" },
  "Pending":  { kind: "text", fg: "text-status-atrisk" },
  "Rejected": { kind: "text", fg: "text-status-breach" },

  // ── Logs (§5.8) ──
  "Order Assigned": { kind: "solid", bg: "bg-status-assigned" },
  "Delayed":        { kind: "soft", bg: "bg-amber-50", fg: "text-status-atrisk" },

  // ── Management table (§5.5) ──
  "In Store":  { kind: "solid", bg: "bg-status-delivered" },
  "On Track":  { kind: "solid", bg: "bg-status-delivered" },
};

export interface StatusBadgeProps {
  status: BadgeStatus;
  /** Override the rendered label (defaults to the status string itself). */
  label?: string;
  /**
   * ADDITIVE (fix C, Logs §5.8): "solid" forces a soft/tinted badge to render as a
   * filled chip (solid bg + white fg) for the design's all-solid Logs badge
   * treatment. Default (undefined) leaves the central STATUS_MAP treatment
   * UNCHANGED — every existing render is unaffected. Only soft entries are
   * affected; solid/text kinds already render as designed.
   */
  emphasis?: "solid";
  className?: string;
}

/**
 * Renders the status as a chip (solid/soft) or colored text (KYC) per the central
 * map. Unknown statuses fall back to a neutral grey chip rather than throwing, so a
 * stray backend value never breaks a table row.
 */
// Maps a soft badge's tinted fg token → a solid bg token for emphasis="solid".
// Keeps the central map's soft treatment intact; only the local emphasis path
// uses this (fix C). Falls back to the at-risk amber for unmapped soft colors.
const SOFT_FG_TO_SOLID_BG: Record<string, string> = {
  "text-status-atrisk": "bg-status-atrisk", // At Risk / Delayed → solid amber
  "text-status-breach": "bg-status-breach", // Breach → solid red
  "text-status-ontime": "bg-status-ontime", // On Time → solid green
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
    // VISUAL-QA (RM-07): KYC "Verified" is green TEXT ONLY — no leading dot
    // (the design shows the label without a status dot). Meaning is still carried
    // by the visible text label, not color alone, so a11y is preserved.
    return (
      <span className={cn("inline-flex items-center text-[12px] font-bold leading-4 tracking-[0px]", style.fg, className)}>
        {text}
      </span>
    );
  }

  // solid | soft — VISUAL-QA (OD-04 / LG-08 / LG-09): design badges are
  // radius 6 (rounded-md), white SemiBold (600) 10px / lh 14, height 20, paddingX 4.
  const chipBase =
    "inline-flex h-5 items-center justify-center rounded-md px-1 text-[10px] font-semibold leading-[14px] whitespace-nowrap";

  if (style.kind === "soft") {
    // ADDITIVE emphasis="solid" (fix C): render this soft badge as a filled chip
    // (solid bg + white text) without touching the central map.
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
