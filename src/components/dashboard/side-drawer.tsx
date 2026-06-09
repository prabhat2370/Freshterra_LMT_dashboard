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
  /** §3 reassign / order-detail panel.
   *  VISUAL-QA (RD-06): design truth is 719px (architect ~700 superseded). */
  default: 719, // px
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
  /** Override the header padding/layout (defaults to px-6 py-4). */
  headerClassName?: string;
  /** Override the footer padding/layout (defaults to px-6 py-4). */
  footerClassName?: string;
  /** Override the content slot padding/layout (defaults to px-6 py-4). */
  contentClassName?: string;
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
  headerClassName,
  footerClassName,
  contentClassName,
}: SideDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        // Override ui/sheet's w-3/4 + sm:max-w-sm with the spec-exact width.
        // w-full lets it shrink on narrow viewports; maxWidth pins the design px.
        style={{ width: `${widthPx}px`, maxWidth: "100vw" }}
        className={cn(
          // VISUAL-QA (RD-07): drop the generic shadcn panel elevation
          // (shadow-lg) — the design has NO panel-root shadow; only the sticky
          // footer carries a separator drop-shadow (applied below).
          "flex w-full flex-col gap-0 p-0 shadow-none",
          className,
        )}
      >
        {/* Header — title + optional description. The close X is provided by
            SheetContent (top-right). */}
        <SheetHeader
          className={cn(
            "shrink-0 space-y-1 border-b border-grey-200 px-6 py-4 text-left",
            headerClassName,
          )}
        >
          {/* VISUAL-QA (RD-01 / AD-02 / AD-09): drawer title is Manrope SemiBold
              (600) 24px in pure black — overrides shadcn SheetTitle's default
              text-lg/16 font-semibold which was inheriting too small + off-black. */}
          <SheetTitle className="text-2xl font-semibold leading-normal text-black">
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-sm text-text-secondary">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>

        {/* Content slot — scrolls. */}
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto px-6 py-4",
            contentClassName,
          )}
        >
          {children}
        </div>

        {/* Sticky footer action slot.
            VISUAL-QA (RD-07 / AD-06): footer carries a design drop-shadow
            8px 0 4px rgba(0,0,0,0.16) as a separator (provenance: Figma
            footerButtons.dropShadow). Expressed as an arbitrary shadow value. */}
        {footer ? (
          <div
            className={cn(
              "shrink-0 border-t border-grey-200 px-6 py-4 shadow-[8px_0_4px_rgba(0,0,0,0.16)]",
              footerClassName,
            )}
          >
            {footer}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
