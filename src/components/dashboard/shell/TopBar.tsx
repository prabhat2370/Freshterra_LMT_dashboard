"use client";


import Link from "next/link";
import { ArrowLeft, ChevronDown, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface LocationSelectorData {
  address: string;
  dropdownContent?: React.ReactNode;
  onClick?: () => void;
}

export interface TopBarProps {
  title: string;
  variant?: "page" | "detail";
  backHref?: string;
  onBack?: () => void;
  leading?: React.ReactNode;
  badges?: React.ReactNode;
  location?: LocationSelectorData;
  onLogout?: () => void;
  actions?: React.ReactNode;
  className?: string;
}

export function TopBar({
  title,
  variant = "page",
  backHref,
  onBack,
  leading,
  badges,
  location,
  onLogout,
  actions,
  className,
}: TopBarProps) {
  const isDetail = variant === "detail";

  return (
    <header
      className={cn(
        "flex w-full shrink-0 items-center justify-between gap-4",
        "border-b border-grey-200 bg-background px-6",
        isDetail ? "min-h-[48px] py-2" : "h-[48px]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-4">
        {isDetail && (backHref || onBack) && (
          backHref ? (
            <Link
              href={backHref}
              prefetch={false}
              aria-label="Go back"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
                "text-black transition-colors hover:bg-grey-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
                "text-black transition-colors hover:bg-grey-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          )
        )}

        {leading && <div className="flex shrink-0 items-center">{leading}</div>}

        {isDetail && badges ? (
          <div className="flex min-w-0 flex-col gap-[6px]">
            <h1 className="truncate text-2xl font-semibold leading-[100%] tracking-[0px] text-black">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-2">{badges}</div>
          </div>
        ) : (
          <h1
            className={cn(
              "truncate font-semibold text-black",
              "text-2xl",
            )}
          >
            {title}
          </h1>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {location && (
          location.dropdownContent ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex h-[33px] items-center gap-[5px] rounded-[length:var(--radius-chip)]",
                    "border border-grey-200 bg-background px-3",
                    "transition-colors hover:bg-grey-50",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  )}
                >
                  <span className="text-xs font-normal leading-[140%] text-black">{location.address}</span>
                  <ChevronDown className="h-[14px] w-[14px] shrink-0 text-text-grey" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] min-w-[220px] overflow-y-auto"
              >
                {location.dropdownContent}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <button
              type="button"
              onClick={location.onClick}
              className={cn(
                "flex h-[33px] items-center gap-[5px] rounded-[length:var(--radius-chip)]",
                "border border-grey-200 bg-background px-3",
                "transition-colors hover:bg-grey-50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              )}
            >
              <span className="text-xs font-normal leading-[140%] text-black">{location.address}</span>
              <ChevronDown className="h-[14px] w-[14px] shrink-0 text-text-grey" aria-hidden="true" />
            </button>
          )
        )}

        {actions}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            className={cn(
              "flex h-[33px] w-[33px] items-center justify-center rounded-md",
              "text-black transition-colors hover:bg-grey-100",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
            )}
          >
            <LogOut className="h-[18px] w-[19px]" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}

export default TopBar;
