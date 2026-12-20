import { describe, expect, it } from "vitest";

import { formatDate, formatInstant } from "../dates";

describe("formatInstant", () => {
  it("uses the school's day, not the UTC day", () => {
    expect(formatInstant("2026-12-18T20:00:00Z", "Asia/Kolkata")).toBe("19 Dec 2026"); // 1:30 am in India
    expect(formatInstant("2026-12-18T18:29:59+00:00", "Asia/Kolkata")).toBe("18 Dec 2026");
    expect(formatInstant("2026-12-18T20:00:00Z", "UTC")).toBe(formatDate("2026-12-18"));
  });
});
