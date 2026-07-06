"use client";

import { PageSizeSelect } from "@/components/dashboard/page-size-select";

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export function RosterPagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  ariaLabel = "Roster pagination",
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  /** Selectable rows-per-page options. Defaults to PAGE_SIZE_OPTIONS [20, 50, 100]. */
  pageSizeOptions?: readonly number[];
  ariaLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const canPrev = page > 1;
  const canNext = page < totalPages;

  // Always include the active pageSize in the option list — a controlled
  // <select value={pageSize}> whose value isn't among its <option>s throws a
  // React warning and can desync SSR/client. Deterministic (no Date/random), so
  // it stays hydration-safe.
  const options = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  return (
    <nav
      aria-label={ariaLabel}
      className="flex shrink-0 items-center justify-center gap-2 bg-card py-1"
    >
      <span className="font-[family-name:var(--font-roboto)] text-[14px] font-normal leading-[100%] tracking-[0px] text-[#000000]">
        Page
      </span>

      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={!canPrev}
        aria-label="Previous page"
        className={`flex items-center justify-center transition-colors focus-visible:outline-none disabled:opacity-30 ${canPrev ? "text-[#18532F]" : "text-text-grey"}`}
      >
        <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor" aria-hidden="true">
          <path d="M7 0L0 6L7 12Z" />
        </svg>
      </button>

      <span
        aria-current="page"
        className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500 text-[11px] font-bold text-status-fg"
      >
        {page}
      </span>

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={!canNext}
        aria-label="Next page"
        className={`flex items-center justify-center transition-colors focus-visible:outline-none disabled:opacity-30 ${canNext ? "text-[#18532F]" : "text-text-grey"}`}
      >
        <svg width="7" height="12" viewBox="0 0 7 12" fill="currentColor" aria-hidden="true">
          <path d="M0 0L7 6L0 12Z" />
        </svg>
      </button>

      <PageSizeSelect
        value={pageSize}
        onChange={onPageSizeChange}
        options={options}
      />
    </nav>
  );
}
