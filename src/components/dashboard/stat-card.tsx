"use client";


import * as React from "react";
import { cn } from "@/lib/utils";

export type StatAccent = "default" | "warn" | "danger" | "brand";

const ACCENT_VALUE_CLASS: Record<StatAccent, string> = {
  default: "text-black",
  warn:    "text-black",
  danger:  "text-black",
  brand:   "text-black",
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  accent?: StatAccent;
  delta?: React.ReactNode;
  deltaAccent?: StatAccent;
  icon?: React.ReactNode;
  className?: string;
  isSelected?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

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
