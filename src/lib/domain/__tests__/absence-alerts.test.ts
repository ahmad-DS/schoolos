import { describe, expect, it } from "vitest";

import { alertMessage, nextAlert } from "../absence-alerts";

describe("nextAlert", () => {
  it("announces today's absence once", () => {
    expect(nextAlert({ status: "absent", isToday: true, last: null })).toBe("absent");
    expect(nextAlert({ status: "absent", isToday: true, last: "absent" })).toBeNull();
  });

  it("doesn't announce absences entered for earlier days", () => {
    expect(nextAlert({ status: "absent", isToday: false, last: null })).toBeNull();
  });

  it("corrects an announced absence, even on a later day", () => {
    for (const status of ["present", "late", "leave"] as const) {
      expect(nextAlert({ status, isToday: false, last: "absent" })).toBe("correction");
    }
  });

  it("stays quiet when nothing was announced or it is already corrected", () => {
    expect(nextAlert({ status: "present", isToday: true, last: null })).toBeNull();
    expect(nextAlert({ status: "present", isToday: true, last: "correction" })).toBeNull();
  });

  it("announces again if the student is marked absent after a correction", () => {
    expect(nextAlert({ status: "absent", isToday: true, last: "correction" })).toBe("absent");
  });
});

describe("alertMessage", () => {
  it("names the student, the date and the corrected status", () => {
    const input = { name: "Asha Rao", date: "2026-11-10" };
    expect(alertMessage("absent", { ...input, status: "absent" }).body).toContain("Asha Rao was marked absent on 10 Nov 2026");
    expect(alertMessage("correction", { ...input, status: "leave" }).body).toContain("marked on leave");
  });
});
