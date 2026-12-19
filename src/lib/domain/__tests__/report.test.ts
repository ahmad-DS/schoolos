import { describe, expect, it } from "vitest";

import { summariseBySection } from "../report";

describe("summariseBySection", () => {
  it("adds students up per section and applies the attendance rate rule", () => {
    const row = { marked: 10, present: 7, absent: 1, late: 1, on_leave: 1 };
    const out = summariseBySection([
      { section_id: "a", ...row },
      { section_id: "a", ...row },
      { section_id: "b", marked: 2, present: 0, absent: 0, late: 0, on_leave: 2 },
    ]);
    expect(out.get("a")).toMatchObject({ marked: 20, present: 14, absent: 2, leave: 2, rate: 88.9 });
    expect(out.get("b")?.rate).toBeNull();
  });
});
