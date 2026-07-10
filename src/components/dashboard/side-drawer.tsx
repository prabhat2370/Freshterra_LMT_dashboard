"use client";


import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export const DRAWER_WIDTH_PX = {
  default: 719,
  attendance: 719,
} as const;

export interface SideDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  title: React.ReactNode;
  description?: React.ReactNode;

  children: React.ReactNode;

  footer?: React.ReactNode;

  widthPx?: number;

  className?: string;
  headerClassName?: string;
  footerClassName?: string;
  contentClassName?: string;
}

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
        style={{ width: `${widthPx}px`, maxWidth: "100vw" }}
        className={cn(
          "flex w-full flex-col gap-0 p-0 shadow-none",
          className,
        )}
      >
        <SheetHeader
          className={cn(
            "shrink-0 space-y-1 border-b border-grey-200 px-6 py-4 text-left",
            headerClassName,
          )}
        >
          <SheetTitle className="text-2xl font-semibold leading-normal text-black">
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-sm text-text-secondary">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>

        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto px-6 py-4",
            contentClassName,
          )}
        >
          {children}
        </div>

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
