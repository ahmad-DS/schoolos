import { describe, expect, it } from "vitest";

import {
  PROFILE_ITEMS,
  completenessFromMissingCount,
  profileCompleteness,
  requiredDocuments,
  type ProfileFlags,
} from "../profile-completeness";

const complete: ProfileFlags = {
  has_photo: true,
  has_dob: true,
  has_gender: true,
  has_address: true,
  has_blood_group: true,
  has_emergency_contact: true,
  has_parent: true,
  has_parent_phone: true,
  has_parent_email: true,
  docs_missing: 0,
};

describe("profileCompleteness", () => {
  it("is 100% with nothing missing", () => {
    expect(profileCompleteness(complete)).toMatchObject({ percent: 100, missing: [] });
  });
  it("lists missing items and scores the rest", () => {
    const r = profileCompleteness({ ...complete, has_emergency_contact: false, docs_missing: 2 });
    expect(r.percent).toBe(80);
    expect(r.missing.map((m) => m.key)).toEqual(["emergency_contact", "documents"]);
  });
  it("missing photo lowers the score", () => {
    expect(profileCompleteness({ ...complete, has_photo: false }).missing[0]?.key).toBe("photo");
  });
  it("agrees with the SQL missing-count formula", () => {
    const r = profileCompleteness({ ...complete, has_photo: false, has_parent_email: false, has_dob: false });
    expect(completenessFromMissingCount(r.missing.length)).toBe(r.percent);
    expect(completenessFromMissingCount(99)).toBe(0);
  });
  it("has the 10 items the SQL function sums", () => {
    expect(PROFILE_ITEMS).toHaveLength(10);
  });
});

describe("requiredDocuments", () => {
  it("adds a transfer certificate from class 2", () => {
    expect(requiredDocuments(-1)).not.toContain("transfer_certificate");
    expect(requiredDocuments(2)).toContain("transfer_certificate");
  });
});
