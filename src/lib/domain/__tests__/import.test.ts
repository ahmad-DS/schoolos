import { describe, expect, it } from "vitest";

import { mappingProblems, suggestMapping, applyMapping } from "../import/mapping";
import { normalizeBloodGroup, normalizeClass, normalizeDob, normalizeIndianMobile, normalizeRollNo } from "../import/normalize";
import { summarizeImport, validateImportRows, type ValidationContext } from "../import/validate";

const ctx: ValidationContext = {
  today: "2026-11-10",
  existingAdmissionNos: new Set(["SPS2026-0001"]),
  sections: new Map([
    ["6", new Map([["A", "sec-6a"], ["B", "sec-6b"]])],
    ["LKG", new Map([["A", "sec-lkg-a"]])],
  ]),
};

const good = { admission_no: "IMP-1", full_name: "Asha Rao", class: "6", section: "A", father_name: "Ravi Rao", father_phone: "98765 43210" };

describe("normalizers", () => {
  it("accepts Indian mobiles in common formats", () => {
    expect(normalizeIndianMobile("9876543210")).toBe("+91 9876543210");
    expect(normalizeIndianMobile("+91-98765-43210")).toBe("+91 9876543210");
    expect(normalizeIndianMobile("09876543210")).toBe("+91 9876543210");
    expect(normalizeIndianMobile("919876543210")).toBe("+91 9876543210");
  });
  it("rejects landlines, short numbers and bad prefixes", () => {
    expect(normalizeIndianMobile("12345")).toBeNull();
    expect(normalizeIndianMobile("5876543210")).toBeNull();
    expect(normalizeIndianMobile("98765432101")).toBeNull();
    expect(normalizeIndianMobile("98765abcde")).toBeNull();
  });
  it("understands class labels", () => {
    expect(normalizeClass("Class 6")).toEqual({ className: "6", section: null });
    expect(normalizeClass("VI")).toEqual({ className: "6", section: null });
    expect(normalizeClass("6th")).toEqual({ className: "6", section: null });
    expect(normalizeClass("6A")).toEqual({ className: "6", section: "A" });
    expect(normalizeClass("Std 10-B")).toEqual({ className: "10", section: "B" });
    expect(normalizeClass("L.K.G.")).toEqual({ className: "LKG", section: null });
    expect(normalizeClass("Nursery")).toEqual({ className: "Nursery", section: null });
    expect(normalizeClass("Class 15")).toBeNull();
    expect(normalizeClass("college")).toBeNull();
  });
  it("parses day-first dates and rejects impossible or implausible ones", () => {
    expect(normalizeDob("14/08/2014", "2026-11-10")).toBe("2014-08-14");
    expect(normalizeDob("2014-08-14", "2026-11-10")).toBe("2014-08-14");
    expect(normalizeDob("31/02/2014", "2026-11-10")).toBeNull();
    expect(normalizeDob("01/01/2030", "2026-11-10")).toBeNull();
    expect(normalizeDob("01/01/1990", "2026-11-10")).toBeNull();
    expect(normalizeDob("next tuesday", "2026-11-10")).toBeNull();
  });
});

describe("optional value normalizers", () => {
  it("understands common ways to write a blood group", () => {
    expect(["b+", "B positive", "AB +ve", "o neg", "A-ve"].map(normalizeBloodGroup)).toEqual(["B+", "B+", "AB+", "O-", "A-"]);
    expect(["C+", "B", "unknown"].map(normalizeBloodGroup)).toEqual([null, null, null]);
  });
  it("accepts roll numbers from 1 to 999 only", () => {
    expect(["1", " 42 ", "999"].map(normalizeRollNo)).toEqual([1, 42, 999]);
    expect(["0", "1000", "12A", "-3"].map(normalizeRollNo)).toEqual([null, null, null, null]);
  });
});

describe("mapping", () => {
  it("suggests fields from common headers", () => {
    const m = suggestMapping(["Name", "Admission No", "Roll No", "Class", "Section", "DOB", "Father Name", "Father Phone", "Mother Name", "Address", "Remarks"]);
    expect(m).toMatchObject({
      Name: "full_name",
      "Admission No": "admission_no",
      "Roll No": "roll_no",
      Class: "class",
      Section: "section",
      DOB: "date_of_birth",
      "Father Name": "father_name",
      "Father Phone": "father_phone",
      "Mother Name": "mother_name",
      Address: "address",
      Remarks: null,
    });
    expect(mappingProblems(m)).toEqual([]);
  });
  it("reports missing required mappings", () => {
    expect(mappingProblems({ Name: "full_name" })).toEqual(["Map a column to Admission No.", "Map a column to Class."]);
  });
  it("applies a mapping and trims values", () => {
    expect(applyMapping([{ " Adm ": " X1 ", Other: "y" }], { " Adm ": "admission_no", Other: null })).toEqual([{ admission_no: "X1" }]);
  });
});

describe("validateImportRows", () => {
  it("accepts a good row and normalises it", () => {
    const [r] = validateImportRows([good], ctx);
    expect(r!.errors).toEqual([]);
    expect(r!.student).toMatchObject({ first_name: "Asha", last_name: "Rao", section_id: "sec-6a" });
    expect(r!.student!.parents[0]).toMatchObject({ relation: "father", phone: "+91 9876543210", is_primary: true });
  });
  it("flags each rule with a specific code", () => {
    const rows = [
      { ...good, admission_no: "" },
      { ...good, admission_no: "SPS2026-0001" },
      { ...good, admission_no: "IMP-2", father_phone: "12345" },
      { ...good, admission_no: "IMP-3", class: "" },
      { ...good, admission_no: "IMP-4", class: "Class 15" },
      { ...good, admission_no: "IMP-5", section: "Z" },
      { ...good, admission_no: "IMP-6", date_of_birth: "31/02/2015" },
    ];
    const codes = validateImportRows(rows, ctx).map((r) => r.errors.map((e) => e.code));
    expect(codes).toEqual([
      ["missing_admission_no"],
      ["duplicate_admission_no"],
      ["invalid_phone"],
      ["missing_class"],
      ["unknown_class"],
      ["unknown_section"],
      ["invalid_dob"],
    ]);
  });
  it("reports bad optional values instead of dropping them", () => {
    const codes = (extra: object) => validateImportRows([{ ...good, ...extra }], ctx)[0]!.errors.map((e) => [e.field, e.code]);
    expect(codes({ gender: "femal" })).toEqual([["gender", "invalid_gender"]]);
    expect(codes({ blood_group: "C+" })).toEqual([["blood_group", "invalid_blood_group"]]);
    expect(codes({ roll_no: "12A" })).toEqual([["roll_no", "invalid_roll_no"]]);
    expect(codes({ father_name: "" })).toEqual([["father_name", "missing_contact_name"]]);
    expect(codes({ mother_email: "m@example.com" })).toEqual([["mother_name", "missing_contact_name"]]);
    expect(codes({ emergency_contact_phone: "9876543210" })).toEqual([["emergency_contact_name", "missing_contact_name"]]);
    expect(codes({ gender: "", blood_group: "", roll_no: "" })).toEqual([]);
  });
  it("flags only the second occurrence of an in-file duplicate", () => {
    const results = validateImportRows([good, { ...good, full_name: "Other Kid" }], ctx);
    expect(results[0]!.errors).toEqual([]);
    expect(results[1]!.errors[0]!.message).toContain("row 1");
  });
  it("uses the only section when a class has one", () => {
    const [r] = validateImportRows([{ ...good, class: "LKG", section: "" }], ctx);
    expect(r!.student?.section_id).toBe("sec-lkg-a");
  });
  it("summarises ready rows and errors by code, honouring skipped rows", () => {
    const results = validateImportRows([good, { ...good, admission_no: "" }, { ...good, admission_no: "IMP-9", class: "" }], ctx);
    expect(summarizeImport(results)).toEqual({ total: 3, ready: 1, withErrors: 2, byCode: { missing_admission_no: 1, missing_class: 1 } });
    expect(summarizeImport(results, new Set([2]))).toMatchObject({ ready: 1, withErrors: 1 });
  });
});
