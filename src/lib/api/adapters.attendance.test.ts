import { describe, it, expect } from "vitest";
import { adaptAttendance, type RawAttendance } from "@/lib/api/adapters";

// FRES-793 / FRES-863 — Backend handoff (2026-07-10): attendance now sources
// from rider_punch. Rows renamed login_at/logout_at -> punch_in_at/punch_out_at;
// device_fingerprint/ip removed; row id is the punch id used for corrections.
describe("Attendance adapter (punch_* shape)", () => {
  const raw = {
    rider_id: "r1",
    store_id: "s1",
    sessions: [
      {
        id: "punch-1",
        punch_in_at: "2026-07-01T08:44:01.634Z",
        punch_out_at: "2026-07-01T11:14:01.634Z",
        duration_minutes: 150,
        break_minutes: 0,
        inactive_minutes: 0,
        is_manual_mark: false,
        reason: null,
      },
    ],
    breaks: [],
    page: 1,
    page_size: 20,
    total: 1,
  } as unknown as RawAttendance;

  it("reads punch_in_at / punch_out_at into the history row", () => {
    const { attendanceHistory } = adaptAttendance(raw);
    const row = attendanceHistory[0];
    expect(row.checkInIso).toBe("2026-07-01T08:44:01.634Z");
    expect(row.checkOutIso).toBe("2026-07-01T11:14:01.634Z");
    expect(row.checkIn).not.toBe("—");
    expect(row.checkOut).not.toBe("—");
  });

  it("uses the row id as the correction punch id (sessionId)", () => {
    const { attendanceHistory } = adaptAttendance(raw);
    expect(attendanceHistory[0].sessionId).toBe("punch-1");
  });
});
