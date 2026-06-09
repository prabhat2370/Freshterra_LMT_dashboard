"use client";

/**
 * DataTable<T> — generic table built on ui/table primitives.
 *
 * Spec refs: §3 (DataTable ⚑, BUILD, used by screens 1/5/6), §5.1 (Express Hub
 * orders table: column header row + inline filter row + sticky header + green
 * scrollbar + pagination footer), §5.4 (Rider management roster: different cols,
 * different badge family, select filters, pagination), §5.5 (rider-detail orders
 * sub-table).
 *
 * Must express BOTH the Express Hub orders table and the Rider management roster:
 *  - typed column defs (header, cell renderer, width, align)
 *  - row click handler
 *  - sticky header (opt-in)
 *  - loading / empty slots
 *  - optional inline filter row (rendered between header and body)
 *  - pagination slot (footer)
 *  - optional client-side sort PER COLUMN — OFF by default. §5 designs no sort
 *    affordance on either table (filters are server query params, §3/§5), so this
 *    is opt-in only and never invented.
 *
 * Constraints: built on ui/table (no raw <table>), tokens only, a11y (th scope,
 * caption/aria-label, keyboard-accessible rows).
 */

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type ColumnAlign = "left" | "center" | "right";

/** One column definition for DataTable<T>. */
export interface ColumnDef<T> {
  /** Stable key (used for React keys + sort identity). */
  id: string;
  /** Header label or node (14px bold per §5.1). */
  header: React.ReactNode;
  /** Cell renderer. Receives the row and its index. */
  cell: (row: T, rowIndex: number) => React.ReactNode;
  /** Fixed column width, e.g. "143px" or "20%". */
  width?: string;
  /** Text alignment for header + cells. Default "left". */
  align?: ColumnAlign;
  /**
   * Enables client-side sort on this column when `sortable` (table-level) is on.
   * `accessor` returns the comparable value; defaults to no sort if omitted.
   */
  accessor?: (row: T) => string | number;
}

const ALIGN_CLASS: Record<ColumnAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

type SortDir = "asc" | "desc";

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  rows: T[];
  /** Stable key per row. */
  getRowId: (row: T, index: number) => string;
  /** Row click → row detail navigation (§5.1 order row, §5.4 rider row). */
  onRowClick?: (row: T) => void;

  /** Sticky header on vertical scroll (§5.1 table scrolls under fixed header). */
  stickyHeader?: boolean;

  /**
   * Inline filter row rendered as a second header row (§5.1/§5.4 search/date/
   * select inputs). One node per column; pass `null` for columns with no filter.
   * Caller owns the inputs + filter state (filters are server query params, §3).
   */
  filterRow?: (React.ReactNode | null)[];

  /** Footer slot for the Pagination control (§5.1/§5.4 "Page ◄ [1] ► 10▾"). */
  pagination?: React.ReactNode;

  /** Loading slot — replaces the body. Defaults to "Loading…" (§6: built page). */
  loading?: boolean;
  loadingSlot?: React.ReactNode;
  /** Empty slot — shown when !loading && rows.length === 0. */
  emptySlot?: React.ReactNode;

  /**
   * Opt-in client-side sort. OFF by default (no sort designed in §5). When true,
   * columns with an `accessor` get clickable headers with asc/desc toggle.
   */
  sortable?: boolean;

  /** a11y: accessible name for the table (one of caption/ariaLabel required). */
  ariaLabel?: string;
  /** a11y: visible caption (overrides ariaLabel if both given). */
  caption?: React.ReactNode;

  /** Extra classes on the scroll container. */
  className?: string;
  /**
   * When true, DataTable sizes to its content height instead of filling its
   * container. Use on full-page tables (Riders roster) to avoid an empty gap
   * between the last row and pagination. The parent is responsible for overflow.
   */
  shrinkToFit?: boolean;
  /**
   * When true, hides the custom horizontal scrollbar track. Use on embedded
   * sub-tables that never overflow horizontally (e.g. rider-detail orders).
   */
  hideScrollbar?: boolean;
  /**
   * Fixed body-row height in px. Defaults to 42. Set to keep rows uniform when a
   * cell can wrap to multiple lines (e.g. the attendance "Reason" column).
   */
  rowHeightPx?: number;
  /**
   * Fixed column-header row height in px. When set, header cells use this height
   * with tight vertical padding (keeps a multi-line header — e.g. "Hours Worked
   * (Excluding Break)" — from stretching the header row). Default: auto (py-3).
   */
  headerHeightPx?: number;
}

/**
 * Generic, fully-typed table. Express Hub and Rider management are both just a set
 * of ColumnDefs + a filterRow + a pagination node over this component.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  onRowClick,
  stickyHeader = false,
  filterRow,
  pagination,
  loading = false,
  loadingSlot,
  emptySlot,
  sortable = false,
  ariaLabel,
  caption,
  className,
  shrinkToFit = false,
  hideScrollbar = false,
  rowHeightPx,
  headerHeightPx,
}: DataTableProps<T>) {
  const [sort, setSort] = React.useState<{ id: string; dir: SortDir } | null>(null);

  // ── Custom scrollbar (Figma: 7px track / 5px thumb / brand-50 / brand-800) ──
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = React.useState({ w: 214, x: 0 });
  const dragRef = React.useRef<{ startX: number; startThumbX: number; trackW: number; thumbW: number } | null>(null);

  const syncThumb = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const w = Math.max(214, Math.round((clientWidth / scrollWidth) * clientWidth));
    const maxLeft = clientWidth - w;
    const x = scrollWidth > clientWidth
      ? Math.round((scrollLeft / (scrollWidth - clientWidth)) * maxLeft)
      : 0;
    setThumb({ w, x });
  }, []);

  React.useEffect(() => {
    syncThumb();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", syncThumb, { passive: true });
    const ro = new ResizeObserver(syncThumb);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", syncThumb); ro.disconnect(); };
  }, [syncThumb]);

  const onThumbMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = scrollRef.current;
    if (!el) return;
    dragRef.current = { startX: e.clientX, startThumbX: thumb.x, trackW: el.clientWidth, thumbW: thumb.w };
    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current; if (!d) return;
      const newX = Math.max(0, Math.min(d.trackW - d.thumbW, d.startThumbX + ev.clientX - d.startX));
      el.scrollLeft = (newX / (d.trackW - d.thumbW)) * (el.scrollWidth - el.clientWidth);
    };
    const onUp = () => { dragRef.current = null; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const sortedRows = React.useMemo(() => {
    if (!sortable || !sort) return rows;
    const col = columns.find((c) => c.id === sort.id);
    if (!col?.accessor) return rows;
    const accessor = col.accessor;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = accessor(a);
      const vb = accessor(b);
      if (va < vb) return -1 * factor;
      if (va > vb) return 1 * factor;
      return 0;
    });
  }, [rows, sort, sortable, columns]);

  const toggleSort = (id: string) => {
    setSort((prev) => {
      if (prev?.id !== id) return { id, dir: "asc" };
      if (prev.dir === "asc") return { id, dir: "desc" };
      return null; // third click clears
    });
  };

  const colCount = columns.length;

  return (
    <div className={shrinkToFit ? "flex flex-col" : "flex min-h-0 flex-1 flex-col"}>
      <div className={cn(shrinkToFit ? "overflow-hidden" : "relative min-h-0 flex-1 overflow-hidden", className)}>
        <div
          ref={scrollRef}
          className={shrinkToFit
            ? "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "absolute inset-x-0 top-0 overflow-x-auto overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          }
          style={shrinkToFit ? undefined : { bottom: "-20px" }}
        >
        <table
          className="w-full table-fixed border-separate border-spacing-0 caption-bottom text-sm"
          aria-label={!caption ? ariaLabel : undefined}
        >
          {caption ? <caption className="sr-only">{caption}</caption> : null}

          <TableHeader
            className={cn(
              stickyHeader && "sticky top-0 z-10 [&_th]:bg-card [&_td]:bg-card",
            )}
          >
            {/* Column header row (14px bold, §5.1) */}
            <TableRow className="hover:bg-transparent">
              {columns.map((col) => {
                const align = col.align ?? "left";
                const canSort = sortable && !!col.accessor;
                const active = sort?.id === col.id;
                return (
                  <TableHead
                    key={col.id}
                    scope="col"
                    style={{
                      ...(col.width ? { width: col.width, minWidth: col.width } : {}),
                      ...(headerHeightPx ? { height: `${headerHeightPx}px` } : {}),
                    }}
                    className={cn(
                      "h-auto px-4 align-middle text-sm font-bold leading-[150%] text-foreground",
                      headerHeightPx ? "py-0" : "py-3",
                      ALIGN_CLASS[align],
                    )}
                    aria-sort={
                      active ? (sort?.dir === "asc" ? "ascending" : "descending") : undefined
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.id)}
                        className={cn(
                          "inline-flex items-center gap-1 font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          align === "right" && "flex-row-reverse",
                          align === "center" && "justify-center",
                        )}
                      >
                        {col.header}
                        {active ? (
                          sort?.dir === "asc" ? (
                            <ChevronUp className="size-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="size-3.5 shrink-0" />
                          )
                        ) : (
                          <ChevronDown className="size-3.5 shrink-0 opacity-30" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>

            {/* Inline filter row (§5.1/§5.4) — optional */}
            {filterRow ? (
              <TableRow className="hover:bg-transparent">
                {columns.map((col, i) => (
                  <TableCell key={col.id} className="border-b border-grey-200 pl-4 pr-[42px] pb-3 pt-2.5 align-middle">
                    {filterRow[i] ?? null}
                  </TableCell>
                ))}
              </TableRow>
            ) : null}
          </TableHeader>

          <TableBody className="[&_tr:last-child>td]:border-b-0">
            {loading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={colCount}
                  className="py-8 text-center text-[13px] text-text-grey"
                >
                  {loadingSlot ?? "Loading…"}
                </TableCell>
              </TableRow>
            ) : sortedRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={colCount}
                  className="py-8 text-center text-[13px] text-text-grey"
                >
                  {emptySlot ?? "No results found."}
                </TableCell>
              </TableRow>
            ) : (
              sortedRows.map((row, rowIndex) => {
                const clickable = !!onRowClick;
                return (
                  <TableRow
                    key={getRowId(row, rowIndex)}
                    onClick={clickable ? () => onRowClick!(row) : undefined}
                    // Keyboard access for clickable rows (a11y).
                    {...(clickable
                      ? {
                          role: "button" as const,
                          tabIndex: 0,
                          onKeyDown: (e: React.KeyboardEvent) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick!(row);
                            }
                          },
                        }
                      : {})}
                    className={cn(
                      clickable &&
                        "cursor-pointer transition-colors hover:bg-grey-50 focus-visible:bg-grey-50 focus-visible:outline-none",
                    )}
                  >
                    {columns.map((col) => {
                      const align = col.align ?? "left";
                      return (
                        <TableCell
                          key={col.id}
                          style={{
                            ...(col.width ? { width: col.width } : {}),
                            ...(rowHeightPx ? { height: `${rowHeightPx}px` } : {}),
                          }}
                          className={cn(
                            "h-[42px] border-b border-grey-200 px-4 py-0 align-middle text-[13px] text-text-secondary",
                            ALIGN_CLASS[align],
                          )}
                        >
                          {col.cell(row, rowIndex)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </table>
        </div>{/* end inner scroll div */}
      </div>{/* end outer clip wrapper */}

      {/* Custom scrollbar — track 7px / thumb 5px, min-width 214px (Figma spec).
          Hidden on embedded sub-tables that never overflow (hideScrollbar). */}
      {hideScrollbar ? null : (
        <div className="relative h-[7px] w-full shrink-0 rounded-[3px] bg-brand-50">
          <div
            onMouseDown={onThumbMouseDown}
            className="absolute top-[1px] h-[5px] cursor-grab rounded-[3px] bg-brand-800 active:cursor-grabbing"
            style={{ width: thumb.w, left: thumb.x }}
          />
        </div>
      )}

      {/* Pagination footer slot (§5.1/§5.4) */}
      {pagination ? <div className="shrink-0">{pagination}</div> : null}
    </div>
  );
}
