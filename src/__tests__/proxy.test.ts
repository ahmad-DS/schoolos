import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NO_SCHOOL_LOGIN } from "@/lib/routes";

import { proxy } from "../proxy";

const getClaims = vi.hoisted(() => vi.fn());
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getClaims } }) }));

const redirectOf = async (path: string) => (await proxy(new NextRequest(`http://school.test${path}`))).headers.get("location");

describe("proxy, signed in", () => {
  beforeEach(() => getClaims.mockResolvedValue({ data: { claims: { sub: "user" } } }));

  it("sends /login to the dashboard", async () => {
    expect(await redirectOf("/login")).toBe("http://school.test/dashboard");
  });

  it("stays on /login for a user without a school, so there is no redirect loop", async () => {
    expect(await redirectOf(NO_SCHOOL_LOGIN)).toBeNull();
  });
});

describe("proxy, signed out", () => {
  it("sends app pages to /login and remembers the page", async () => {
    getClaims.mockResolvedValue({ data: null });
    expect(await redirectOf("/students?page=2")).toBe("http://school.test/login?next=%2Fstudents%3Fpage%3D2");
  });
});
