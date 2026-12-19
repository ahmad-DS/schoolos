import { describe, expect, it } from "vitest";

import { safeNextPath } from "../schemas";

describe("safeNextPath", () => {
  it("keeps paths on this site, with their query", () => {
    for (const path of ["/students", "/students?q=asha&page=2", "/students/1?tab=documents#top"]) {
      expect(safeNextPath(path, "/home")).toBe(path);
    }
  });

  it("falls back for anything that leaves the site", () => {
    for (const path of [
      "https://evil.com", "evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/.//evil.com", "/x/..//evil.com", "/\t\\evil.com",
    ]) {
      expect(safeNextPath(path, "/home"), JSON.stringify(path)).toBe("/home");
    }
  });

  it("falls back when empty or pointing at the login page", () => {
    for (const path of [undefined, "", "/login", "/login?next=/x", "/./login"]) expect(safeNextPath(path, "/home")).toBe("/home");
  });
});
