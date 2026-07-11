import { describe, it, expect } from "vitest";
import { applyStatusFilter, applyTabFilter } from "./url-state";
import { DEFAULT_FILTERS } from "@/types/dashboard";

// Status dropdown bug: it AND-ed with the tab, so a status outside the current
// tab's state-set showed nothing (e.g. Done is now DELIVERED-only, so RTO on
// Done → empty). Picking a status must search across ALL orders.
describe("applyStatusFilter", () => {
  it("forces tab=All when a status is picked (so it isn't hidden by the tab)", () => {
    const from = { ...DEFAULT_FILTERS, tab: "Done" as const, page: 3 };
    const next = applyStatusFilter(from, "RTO");
    expect(next.tab).toBe("All");
    expect(next.status).toBe("RTO");
    expect(next.page).toBe(1);
  });

  it("keeps the current tab when the status is cleared", () => {
    const from = { ...DEFAULT_FILTERS, tab: "In Progress" as const, status: "Assigned" };
    const next = applyStatusFilter(from, "");
    expect(next.status).toBe("");
    expect(next.tab).toBe("In Progress");
    expect(next.page).toBe(1);
  });

  it("treats 'RTO Complete' like any status (forces All; fetchOrders filters the returns set)", () => {
    const next = applyStatusFilter({ ...DEFAULT_FILTERS, tab: "Done" as const }, "RTO Complete");
    expect(next.tab).toBe("All");
    expect(next.status).toBe("RTO Complete");
    expect(next.page).toBe(1);
  });
});

describe("applyTabFilter", () => {
  it("clears any active status when a tab is picked (mutually exclusive)", () => {
    const from = { ...DEFAULT_FILTERS, status: "RTO", page: 4 };
    const next = applyTabFilter(from, "Packing");
    expect(next.tab).toBe("Packing");
    expect(next.status).toBe("");
    expect(next.page).toBe(1);
  });
});
