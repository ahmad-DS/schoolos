import { beforeEach, describe, expect, it, vi } from "vitest";

import { NO_SCHOOL_LOGIN } from "@/lib/routes";

import { requireSession } from "../require-role";

const db = vi.hoisted(() => ({ claims: null as object | null, memberships: {} as object }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  forbidden: vi.fn(),
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/supabase/server", () => {
  const result = (value: () => object) => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null }), then: (done: (v: object) => void) => done(value()) };
    return query;
  };
  return {
    createServerSupabase: async () => ({
      auth: { getClaims: async () => ({ data: { claims: db.claims } }) },
      from: () => result(() => db.memberships),
    }),
  };
});

describe("requireSession", () => {
  beforeEach(() => {
    db.claims = { sub: "user" };
  });

  it("sends signed-out visitors to /login", async () => {
    db.claims = null;
    await expect(requireSession()).rejects.toThrow(/^redirect \/login$/);
  });

  it("gives a reason when the user has no active school", async () => {
    db.memberships = { data: [], error: null };
    await expect(requireSession()).rejects.toThrow(`redirect ${NO_SCHOOL_LOGIN}`);
  });

  it("throws instead of redirecting when the membership read fails", async () => {
    db.memberships = { data: null, error: { message: "timeout" } };
    await expect(requireSession()).rejects.toThrow("Couldn't load your school: timeout");
  });

  it("returns the session of an active member", async () => {
    db.memberships = {
      data: [{ school_id: "s", role: "admin", created_at: "2026-01-01", schools: { id: "s", name: "School", timezone: "Asia/Kolkata" } }],
      error: null,
    };
    expect(await requireSession()).toMatchObject({ schoolId: "s", role: "admin" });
  });
});
