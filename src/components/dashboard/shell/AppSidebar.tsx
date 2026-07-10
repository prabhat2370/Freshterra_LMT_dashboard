"use client";


import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Package, Users, Settings, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadSession, type StaffRole } from "@/lib/auth/session";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface OnlineRiderStats {
  totalOnline: number;
  inStore: number;
  enRoute: number;
}

export interface AppSidebarProps {
  items?: NavItem[];
  onlineRiders?: OnlineRiderStats;
  className?: string;
}

export const DEFAULT_NAV_ITEMS: NavItem[] = [
  { label: "Deliveries", href: "/dashboard", icon: Package },
  { label: "Riders", href: "/riders", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
];

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  return pathname.startsWith(href + "/");
}

export function AppSidebar({
  items = DEFAULT_NAV_ITEMS,
  onlineRiders,
  className,
}: AppSidebarProps) {
  const pathname = usePathname();

  const isDetailHeader = /^\/(orders|riders)\/[^/]+$/.test(pathname ?? "");

  const [role, setRole] = useState<StaffRole | null | undefined>(undefined);
  useEffect(() => {
    setRole(loadSession()?.role ?? null);
  }, []);

  const visibleItems = role === undefined
    ? items
    : items.filter((item) => {
        if (item.href === "/settings")
          return role === "lm_store_manager" || role === "lm_ops_admin";
        return true;
      });

  return (
    <div
      className={cn(
        "group relative z-30 h-full w-[73px] shrink-0",
        "transition-[width] duration-200 ease-out",
        "hover:w-[260px] focus-within:w-[260px]",
        className,
      )}
    >
      <nav
        aria-label="Primary"
        className={cn(
          "absolute inset-y-0 left-0 flex h-full w-[73px] flex-col",
          "border-r border-grey-200 bg-background",
          "overflow-hidden transition-[width] duration-200 ease-out",
          "group-hover:w-[260px] focus-within:w-[260px]",
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-center border-b border-grey-200 px-[16px]",
            isDetailHeader ? "h-[66px]" : "h-[48px]",
          )}
        >
          <Image
            src="/logo.png"
            alt="FreshTerra"
            width={40}
            height={40}
            style={{ height: "40px", minHeight: "40px" }}
            className="w-[40px] shrink-0 object-cover object-left transition-[width] duration-200 ease-out group-hover:!w-[140px] group-focus-within:!w-[140px]"
          />
        </div>

        <ul className="flex flex-1 flex-col gap-2 px-[16px] py-3" role="list">
          {visibleItems.map(({ label, href, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  onClick={(e) => {
                    if (e.detail > 0) e.currentTarget.blur();
                  }}
                  className={cn(
                    "flex h-[40px] items-center gap-3 rounded-md px-[8px]",
                    "text-sm font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2",
                    "focus-visible:ring-brand-500 focus-visible:ring-offset-1",
                    active
                      ?
                        "bg-brand-500 text-status-fg"
                      : "text-text-secondary hover:bg-brand-50 hover:text-brand-500",
                  )}
                >
                  <Icon
                    className="h-6 w-6 shrink-0"
                    strokeWidth={active ? 2.25 : 2}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate whitespace-nowrap",
                      "opacity-0 transition-opacity duration-150",
                      "group-hover:opacity-100 group-focus-within:opacity-100",
                    )}
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {onlineRiders && (
          <div
            className={cn(
              "flex h-[113px] flex-col gap-2 border-t border-grey-200 bg-background px-4 pt-[17px]",
              "opacity-0 transition-opacity duration-150",
              "group-hover:opacity-100 group-focus-within:opacity-100",
            )}
            aria-hidden="true"
          >
            <p className="text-xs font-medium text-text-secondary">
              Total Online Riders
            </p>
            <p className="text-2xl font-bold leading-none text-black">
              {onlineRiders.totalOnline}
            </p>
            <div className="flex items-center gap-2 text-xs text-text-grey">
              <span>In-Store: {onlineRiders.inStore}</span>
              <span aria-hidden="true" className="h-3 w-px bg-grey-200" />
              <span>En Route: {onlineRiders.enRoute}</span>
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}

export default AppSidebar;
