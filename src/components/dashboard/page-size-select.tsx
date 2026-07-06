"use client";

/**
 * PageSizeSelect — the "rows per page" control shared by every pagination footer
 * (RosterPagination on the roster / rider-detail tables + the Deliveries
 * Pagination). Replaces the raw native <select>, whose open menu rendered as an
 * unstyled, cramped OS list, with the project's styled Radix Select so the popup
 * gets proper padding + margin, rounded corners, a shadow, and a check on the
 * active option. The trigger keeps the compact number + chevron + green-underline
 * look so the footer is visually unchanged when closed.
 */

import * as SelectPrimitive from "@radix-ui/react-select";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectValue,
} from "@/components/ui/select";

interface PageSizeSelectProps {
  value: number;
  onChange: (value: number) => void;
  /** Selectable rows-per-page options. */
  options: readonly number[];
  ariaLabel?: string;
}

export function PageSizeSelect({
  value,
  onChange,
  options,
  ariaLabel = "Rows per page",
}: PageSizeSelectProps) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <div className="flex flex-col items-center gap-[3px]">
        <SelectPrimitive.Trigger
          aria-label={ariaLabel}
          className="flex items-center gap-1 rounded-sm bg-transparent font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000] focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 data-[state=open]:text-[#18532F]"
        >
          <SelectValue />
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-[8px] w-[8px] text-text-grey" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <div className="h-[1px] w-[42px] rounded-[23px] bg-[#18532F]" />
      </div>

      <SelectContent position="popper" align="center" className="min-w-0">
        {options.map((n) => (
          <SelectPrimitive.Item
            key={n}
            value={String(n)}
            className={cn(
              // No check indicator — the active option is marked by a filled
              // background in the same green as the (removed) check. Tight
              // horizontal padding so the highlight hugs the number.
              "relative flex w-full cursor-pointer select-none items-center justify-center rounded-sm px-2 py-1.5 font-[family-name:var(--font-roboto)] text-[14px] outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
              n === value ? "bg-brand-500 text-status-fg" : "focus:bg-grey-100",
            )}
          >
            <SelectPrimitive.ItemText>{n}</SelectPrimitive.ItemText>
          </SelectPrimitive.Item>
        ))}
      </SelectContent>
    </Select>
  );
}

export default PageSizeSelect;
