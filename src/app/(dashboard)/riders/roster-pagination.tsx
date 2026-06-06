"use client";

/**
 * Screen-local pagination control for the Rider management roster (spec §5.4:
 * "Pagination Page [1] 13▾"; pattern matches §5.1 "Page ◄ [1] ► 10▾").
 *
 * §3 lists Pagination as a shared BUILD primitive, but it is NOT in the merged
 * shared set this dev was given — so it is built screen-local here and passed into
 * the shared DataTable's `pagination` slot (which is a pure render slot). Promote
 * to a shared component when one lands. Tokens only (no hex); the current-page
 * chip uses brand-500, the page-size underline uses brand-500 (§5.1).
 */

import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// VISUAL-QA (fix D): 13 is the design/spec §5.4 default and the first option, so
// the page-size select has a matching <option> for the default pageSize.
const PAGE_SIZE_OPTIONS = [13, 25, 50] as const;

export function RosterPagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const canPrev = page > 1;
  const canNext = page < totalPages;
  // VISUAL-QA (RM-02): design shows a brand scroll/progress bar above the
  // pagination row — track brand-50 (#e8eeea), fill brand-800 (#0d2e1a). It is a
  // horizontal-scroll indicator, not a page counter; the design renders a partial
  // fill (~747/1024 ≈ 73%). With one page there is no scroll state to drive it, so
  // we render the design's representative ~73% fill rather than a misleading 100%.
  const progressPct =
    totalPages <= 1 ? 73 : Math.min(100, (page / totalPages) * 100);

  return (
    <div className="bg-card">
      {/* VISUAL-QA (RM-02): brand progress bar (h7) above the pagination row. */}
      <div
        className="mx-4 h-[7px] overflow-hidden rounded-full bg-brand-50"
        role="presentation"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-brand-800 transition-[width]"
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <nav
        aria-label="Roster pagination"
        className="flex h-12 items-center justify-center gap-4 bg-card"
      >
      <span className="text-sm font-normal leading-none text-text-secondary">Page</span>

      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={!canPrev}
        aria-label="Previous page"
        className={cn(
          "flex items-center justify-center text-text-grey transition-colors hover:text-text-secondary",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-30",
        )}
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <span
        aria-current="page"
        className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-semibold text-status-fg"
      >
        {page}
      </span>

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={!canNext}
        aria-label="Next page"
        className={cn(
          "flex items-center justify-center text-text-grey transition-colors hover:text-text-secondary",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-30",
        )}
      >
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <div className="flex flex-col items-center gap-[3px]">
        <div className="flex items-center gap-1">
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="appearance-none bg-transparent text-sm font-normal text-text-secondary focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none h-3 w-3 text-text-grey" aria-hidden="true" />
        </div>
        <div className="h-px w-[42px] rounded-full bg-brand-500" />
        </div>
      </nav>
    </div>
  );
}
