"use client";

/**
 * StatCard (KpiStatCard) — KPI stat card for the dashboard KPI strips.
 *
 * Spec refs: §3 (KpiStatCard ⚑, BUILD, used by screens 1/5/6), §5.1 (Express Hub
 * order strip of 4 + rider strip of 3), §5.4 (Rider management strip of 5),
 * §5.5 (Rider detail strips).
 *
 * Reproduces the existing Express Hub KPI look (page.tsx lines 316–327 / 506–516):
 * a flat bordered div, label 12px over value 20px semibold, value color optionally
 * tinted amber ("at risk") or red ("breach"). Tokenized — no arbitrary hex/px beyond
 * the design's documented 12/20px type sizes (mapped to text-xs / text-xl).
 */

import * as React from "react";
import { cn } from "@/lib/utils";

/** Semantic accent for the VALUE color (§5.1: at-risk amber, breach red). */
export type StatAccent = "default" | "warn" | "danger" | "brand";

const ACCENT_VALUE_CLASS: Record<StatAccent, string> = {
  default: "text-black",
  warn:    "text-black",
  danger:  "text-black",
  brand:   "text-black",
};

export interface StatCardProps {
  /** Top label, e.g. "Orders Today" (12px). */
  label: string;
  /** KPI value, e.g. 136 or "94.8%" (20px semibold). */
  value: React.ReactNode;
  /** Tints the value color (§5.1 amber/red). Default = foreground. */
  accent?: StatAccent;
  /**
   * Optional delta line under the value, e.g. "+18 min". Color follows `accent`
   * unless `deltaAccent` overrides. Not used on Express Hub but spec allows it.
   */
  delta?: React.ReactNode;
  deltaAccent?: StatAccent;
  /** Optional leading icon (lucide element). Rendered left of the label. */
  icon?: React.ReactNode;
  className?: string;
  /** When true renders the card with a brand border + tinted bg (selected filter state). */
  isSelected?: boolean;
  /** Makes the card clickable; pair with isSelected for toggle-filter UX. */
  onClick?: () => void;
  /**
   * Compact mode (opt-in) — tightens the label/value line-heights so the card can
   * shrink to a short fixed height (e.g. the Deliveries board's 40px KPI row).
   * Off by default, so every other caller renders exactly as before.
   */
  compact?: boolean;
}

/**
 * Flat bordered KPI card. Use inside a flex/grid strip; the card stretches to
 * fill its track (flex-1 friendly via w-full) so a strip of N renders evenly.
 */
export function StatCard({
  label,
  value,
  accent = "default",
  delta,
  deltaAccent,
  icon,
  className,
  isSelected = false,
  onClick,
  compact = false,
}: StatCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "flex w-full flex-col gap-2 rounded-md border p-3 transition-colors",
        isSelected
          ? "border-brand-500 bg-brand-50"
          : "border-grey-200 bg-card",
        onClick && "cursor-pointer",
        className,
      )}
    >
      <span
        className={cn(
          "flex items-center gap-1.5 whitespace-nowrap text-xs font-normal text-black",
          // compact: line-box == font-size (12px) so label+value fit the 40px card
          // exactly (12 + 20 + 2×4px padding), letting justify-center truly center.
          compact ? "leading-none" : "leading-[140%]",
        )}
      >
        {icon ? <span className="text-text-grey">{icon}</span> : null}
        {label}
      </span>
      <span className={cn("font-semibold", compact ? "text-base leading-5" : "text-xl leading-8", ACCENT_VALUE_CLASS[accent])}>
        {value}
      </span>
      {delta != null ? (
        <span
          className={cn(
            "text-xs font-medium leading-4",
            ACCENT_VALUE_CLASS[deltaAccent ?? accent],
          )}
        >
          {delta}
        </span>
      ) : null}
    </div>
  );
}
