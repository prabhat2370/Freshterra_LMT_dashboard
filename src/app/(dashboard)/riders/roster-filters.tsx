"use client";

/**
 * Screen-local filter inputs for the Rider management roster table (spec §5.4).
 *
 * The shared DataTable (src/components/dashboard/data-table.tsx) takes a
 * `filterRow` of caller-supplied nodes — "Caller owns the inputs + filter state".
 * These are those caller-supplied inputs, styled per §5.1/§5.4: underlined
 * (bottom-border-only) text inputs with a trailing icon, and underlined selects
 * with a trailing chevron. Tokens only (no hex).
 *
 * a11y: every field carries an aria-label (the visible UI is placeholder-only per
 * the design, so the label is the accessible name — spec CONSTRAINTS: labeled
 * filters).
 *
 * Boundary note: these live in riders/ (screen-local) rather than being promoted
 * to a shared SearchInput primitive. §3 lists SearchInput as a shared EXTEND, but
 * it is NOT in the merged shared set this dev was given (data-table/stat-card/
 * status-badge/side-drawer only) — STOP-AND-ASK before forking a shared primitive,
 * so the underlined-input style is kept local here. Promote to ui/ when the
 * shared SearchInput lands. (gap: OQ-5 — focus/hover states for inputs aren't designed.)
 */

import * as React from "react";
import { Search, Calendar, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Underlined text filter with a trailing icon (search / date). §5.1 style. */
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

/** Underlined date filter — a native <input type="date"> so clicking it opens a
 *  real calendar picker (which, with an empty value, opens on the current month
 *  with today highlighted). Value is YYYY-MM-DD (what the API present_on wants).
 *  The trailing calendar icon also triggers the picker. §5.4 style. */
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
    // showPicker() opens the native calendar on demand (Chromium/modern browsers);
    // fall back to focus() where it's unavailable.
    if (typeof el.showPicker === "function") el.showPicker();
    else el.focus();
  };
  return (
    // The WHOLE field is the click target → opens the picker. The native
    // calendar indicator is hidden ([&::-webkit-calendar-picker-indicator]:hidden)
    // so only our single trailing icon shows.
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

/** A select option: either a bare string (label === value) or an explicit
 *  { label, value } pair (used where the display label differs from the API
 *  value sent — e.g. Warehouse shows the store name but sends the store code). */
export type FilterSelectOption = string | { label: string; value: string };

/** Underlined select filter with a trailing chevron. §5.4 style. */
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
    <div className="flex w-full items-center gap-1.5 border-b border-text-grey pb-1">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className={cn(
          "w-full appearance-none bg-transparent text-xs font-normal leading-[140%] focus:outline-none",
          value ? "text-text-secondary" : "text-text-grey",
        )}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => {
          const label = typeof o === "string" ? o : o.label;
          const val = typeof o === "string" ? o : o.value;
          return (
            <option key={val} value={val}>
              {label}
            </option>
          );
        })}
      </select>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-grey" aria-hidden="true" />
    </div>
  );
}
