import { describe, it, expect } from "vitest";
import {
  ORDER_TAB_API,
  adaptShipmentsSummary,
  adaptShipmentsPage,
  type RawShipmentsSummary,
  type RawShipmentsPage,
} from "@/lib/api/adapters";

// FRES-811 — Backend handoff (2026-07-10): Returns tab.
// API tab value is "returns" (plural); summary gains a "returns" count;
// done is DELIVERED-only (RTO moved to returns); all = sum of all tabs.
describe("Returns tab contract", () => {
  it("maps the Return tab label to the API 'returns' value", () => {
    expect(ORDER_TAB_API["Return"]).toBe("returns");
  });

  it("reads the summary 'returns' count into the return slot", () => {
    const raw: RawShipmentsSummary = {
      packing: 10, to_assign: 7, in_progress: 11, done: 23, returns: 13, all: 64,
    };
    const counts = adaptShipmentsSummary(raw);
    expect(counts.return).toBe(13);
    expect(counts.done).toBe(23);
    expect(counts.all).toBe(64);
  });

  it("slots a tab=returns page total into the return count", () => {
    const raw = { tab: "returns", total: 13, items: [] } as unknown as RawShipmentsPage;
    const res = adaptShipmentsPage(raw);
    expect(res.tabCounts.return).toBe(13);
    expect(res.totalCount).toBe(13);
  });
});
