"use client";

/**
 * SideDrawer — right-anchored overlay drawer built on ui/sheet.
 *
 * Spec refs: §3 (Drawer/SidePanel ⚑, BUILD, used by screens 2/3/6/7 —
 * "Right-anchored ~700px panel, dimmed scrim, title + close X, sticky footer
 * (Cancel / primary action)"), §5.3 (Reassign-rider drawer over Order details),
 * §5.6 (Update Attendance drawer).
 *
 * ui/sheet (Radix dialog) gives us the scrim, controlled open, focus trap +
 * restore, Esc-to-close, and the built-in close X — i.e. a11y focus management
 * for free (spec CONSTRAINTS). This wrapper adds the spec layout: header
 * (title/description), scrollable content slot, sticky footer action slot, and the
 * spec-exact width.
 */

import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * Spec-exact widths. §3 specifies the reassign/order panel as ~700px; the
 * Update Attendance drawer (§5.6) is the narrower variant. Pass a custom value
 * via `widthPx` for anything else.
 */
export const DRAWER_WIDTH_PX = {
  /** §3 reassign / order-detail panel. */
  default: 700, // px
  /**
   * §5.6 Update Attendance form drawer. 719px = the §5.6/§9 design value for the
   * Port View overlay (`585:34094`). Supervisor ruled FOLLOW THE DESIGN (§9), so
   * this is the design 719px, not the prior 480px narrower guess.
   */
  attendance: 719, // px
} as const;

export interface SideDrawerProps {
  /** Controlled open state (spec: "controlled open"). */
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Header title (e.g. "Reassign Rider", "Update Attendance"). */
  title: React.ReactNode;
  /** Optional sub-line under the title. */
  description?: React.ReactNode;

  /** Panel body. Scrolls independently of the sticky header/footer. */
  children: React.ReactNode;

  /** Sticky footer action slot (e.g. Cancel + primary). Omit for no footer. */
  footer?: React.ReactNode;

  /**
   * Drawer width in px. Default 700 (§3). gap-comment: pass
   * DRAWER_WIDTH_PX.attendance (719, §5.6 design value) for the Update Attendance drawer.
   */
  widthPx?: number;

  className?: string;
}

/**
 * Right-side drawer. Layout = fixed header / scrollable content / sticky footer,
 * all inside the Sheet panel. Width is applied as an inline maxWidth so it can
 * exceed the ui/sheet default sm:max-w-sm cap.
 */
export function SideDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  widthPx = DRAWER_WIDTH_PX.default,
  className,
}: SideDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        // Override ui/sheet's w-3/4 + sm:max-w-sm with the spec-exact width.
        // w-full lets it shrink on narrow viewports; maxWidth pins the design px.
        style={{ width: `${widthPx}px`, maxWidth: "100vw" }}
        className={cn(
          "flex w-full flex-col gap-0 p-0",
          className,
        )}
      >
        {/* Header — title + optional description. The close X is provided by
            SheetContent (top-right). */}
        <SheetHeader className="shrink-0 space-y-1 border-b border-grey-200 px-6 py-4 text-left">
          <SheetTitle className="text-base font-bold leading-5 text-foreground">
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-sm text-text-secondary">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>

        {/* Content slot — scrolls. */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>

        {/* Sticky footer action slot. */}
        {footer ? (
          <div className="shrink-0 border-t border-grey-200 px-6 py-4">{footer}</div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
