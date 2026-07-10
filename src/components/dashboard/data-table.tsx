"use client";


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

export interface ColumnDef<T> {
  id: string;
  header: React.ReactNode;
  cell: (row: T, rowIndex: number) => React.ReactNode;
  width?: string;
  align?: ColumnAlign;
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
  getRowId: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;

  stickyHeader?: boolean;

  filterRow?: (React.ReactNode | null)[];

  pagination?: React.ReactNode;

  loading?: boolean;
  loadingSlot?: React.ReactNode;
  emptySlot?: React.ReactNode;

  sortable?: boolean;

  ariaLabel?: string;
  caption?: React.ReactNode;

  className?: string;
  shrinkToFit?: boolean;
  hideScrollbar?: boolean;
  rowHeightPx?: number;
  headerHeightPx?: number;
}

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
      return null;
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
        </div>
      </div>

      {hideScrollbar ? null : (
        <div className="relative h-[7px] w-full shrink-0 rounded-[3px] bg-brand-50">
          <div
            onMouseDown={onThumbMouseDown}
            className="absolute top-[1px] h-[5px] cursor-grab rounded-[3px] bg-brand-800 active:cursor-grabbing"
            style={{ width: thumb.w, left: thumb.x }}
          />
        </div>
      )}

      {pagination ? <div className="shrink-0">{pagination}</div> : null}
    </div>
  );
}
