import { describe, expect, it } from "vitest";

import { canEditRegister, earliestEditableDate, matchesRoster } from "../register";

const today = "2026-11-10";

describe("canEditRegister", () => {
  it("lets teachers save today only", () => {
    expect(canEditRegister("teacher", today, today)).toBe(true);
    expect(canEditRegister("teacher", "2026-11-09", today)).toBe(false);
  });

  it("lets admins and principals correct days inside the window", () => {
    const earliest = earliestEditableDate(today);
    expect(earliest).toBe("2026-10-12");
    for (const role of ["admin", "principal"]) {
      expect(canEditRegister(role, earliest, today)).toBe(true);
      expect(canEditRegister(role, "2026-10-11", today)).toBe(false);
    }
  });

  it("never allows the future or parents", () => {
    expect(canEditRegister("admin", "2026-11-11", today)).toBe(false);
    expect(canEditRegister("teacher", "2026-11-11", today)).toBe(false);
    expect(canEditRegister("parent", today, today)).toBe(false);
  });
});

describe("matchesRoster", () => {
  const e = (...ids: string[]) => ids.map((studentId) => ({ studentId }));

  it("requires every student exactly once", () => {
    expect(matchesRoster(e("a", "b"), ["b", "a"])).toBe(true);
    expect(matchesRoster(e("a"), ["a", "b"])).toBe(false);
    expect(matchesRoster(e("a", "a"), ["a", "b"])).toBe(false);
    expect(matchesRoster(e("a", "c"), ["a", "b"])).toBe(false);
    expect(matchesRoster(e("a", "b", "c"), ["a", "b"])).toBe(false);
  });
});
