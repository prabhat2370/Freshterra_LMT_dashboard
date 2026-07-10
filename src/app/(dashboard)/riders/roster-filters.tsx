"use client";


import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Search, Calendar, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectValue } from "@/components/ui/select";

export function FilterTextInput({
  value,
  onChange,
  onEnter,
  placeholder,
  ariaLabel,
  icon = "search",
}: {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  placeholder: string;
  ariaLabel: string;
  icon?: "search" | "calendar";
}) {
  const Icon = icon === "calendar" ? Calendar : Search;
  return (
    <div className="flex w-full items-center gap-1.5 border-b border-text-grey pb-1">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter?.(); } }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(
          "w-full bg-transparent text-xs font-normal leading-[140%] text-text-secondary",
          "placeholder:font-normal placeholder:text-text-grey focus:outline-none",
        )}
      />
      <Icon className="h-3.5 w-3.5 shrink-0 text-text-grey" aria-hidden="true" />
    </div>
  );
}

export function FilterDateInput({
  value,
  onChange,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const openPicker = () => {
    const el = ref.current;
    if (!el) return;
    if (typeof el.showPicker === "function") el.showPicker();
    else el.focus();
  };
  return (
    <div
      onClick={openPicker}
      className="flex w-full cursor-pointer items-center gap-1.5 border-b border-text-grey pb-1"
    >
      <input
        ref={ref}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className={cn(
          "w-full cursor-pointer bg-transparent text-xs font-normal leading-[140%] focus:outline-none",
          "[&::-webkit-calendar-picker-indicator]:hidden",
          value ? "text-text-secondary" : "text-text-grey",
        )}
      />
      <Calendar className="h-3.5 w-3.5 shrink-0 text-text-grey" aria-hidden="true" />
    </div>
  );
}

export type FilterSelectOption = string | { label: string; value: string };

const ALL_VALUE = "__all__";

function FilterOption({
  value,
  active,
  children,
}: {
  value: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <SelectPrimitive.Item
      value={value}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-xs outline-none",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        active ? "bg-brand-500 text-status-fg" : "text-text-secondary focus:bg-grey-100",
      )}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export function FilterSelect({
  value,
  onChange,
  placeholder,
  ariaLabel,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  ariaLabel: string;
  options: FilterSelectOption[];
}) {
  return (
    <Select
      value={value || ALL_VALUE}
      onValueChange={(v) => onChange(v === ALL_VALUE ? "" : v)}
    >
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "flex w-full items-center justify-between gap-1.5 border-b border-text-grey pb-1",
          "bg-transparent text-xs font-normal leading-[140%] focus:outline-none",
          "focus-visible:ring-1 focus-visible:ring-brand-500 data-[state=open]:text-[#18532F]",
          value ? "text-text-secondary" : "text-text-grey",
        )}
      >
        <SelectValue placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-grey" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectContent
        position="popper"
        align="start"
        className="min-w-[var(--radix-select-trigger-width)]"
      >
        <FilterOption value={ALL_VALUE} active={!value}>
          {placeholder}
        </FilterOption>
        {options.map((o) => {
          const label = typeof o === "string" ? o : o.label;
          const val = typeof o === "string" ? o : o.value;
          return (
            <FilterOption key={val} value={val} active={val === value}>
              {label}
            </FilterOption>
          );
        })}
      </SelectContent>
    </Select>
  );
}
