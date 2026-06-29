// ─────────────────────────────────────────────────────────────────────────────
// URL ⇄ filter state for the Rider management roster (full URL-driven SSR).
//
// The server page reads searchParams → RiderRosterFilters, fetches data, and the
// client view navigates (router.push) with a serialized query on every
// filter/pagination change. Empty/default values are omitted to keep URLs clean.
// ─────────────────────────────────────────────────────────────────────────────

import type { RiderRosterFilters } from "@/types/dashboard";

const PAGE_SIZES = [20, 50, 100];

export type RawSearchParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v) ?? "";

/** searchParams → RiderRosterFilters (validated, defaulted). */
export function parseRiderSearchParams(sp: RawSearchParams): RiderRosterFilters {
  const pageNum = parseInt(one(sp.page), 10);
  const sizeNum = parseInt(one(sp.pageSize), 10);
  return {
    rider:      one(sp.rider),
    phone:      one(sp.phone),
    warehouse:  one(sp.warehouse),
    lastDate:   one(sp.lastDate),
    onboarding: one(sp.onboarding),
    status:     one(sp.status),
    page:       Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
    pageSize:   PAGE_SIZES.includes(sizeNum) ? sizeNum : 20,
  };
}

/** RiderRosterFilters → query string (no leading "?"); omits defaults. */
export function buildRiderQuery(filters: RiderRosterFilters): string {
  const p = new URLSearchParams();
  if (filters.rider)       p.set("rider", filters.rider);
  if (filters.phone)       p.set("phone", filters.phone);
  if (filters.warehouse)   p.set("warehouse", filters.warehouse);
  if (filters.lastDate)    p.set("lastDate", filters.lastDate);
  if (filters.onboarding)  p.set("onboarding", filters.onboarding);
  if (filters.status)      p.set("status", filters.status);
  if (filters.page !== 1)  p.set("page", String(filters.page));
  if (filters.pageSize !== 20) p.set("pageSize", String(filters.pageSize));
  return p.toString();
}
