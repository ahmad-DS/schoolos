import { describe, expect, it } from "vitest";

import { studentUpdateSchema } from "../schemas";

describe("studentUpdateSchema", () => {
  it('reads the "Not set" options, submitted as "", as null', () => {
    const form = { id: "5c4001a0-0000-4000-8000-000000000001", first_name: "Asha", last_name: "", gender: "", date_of_birth: "", roll_no: "", blood_group: "", notes: "" };
    expect(studentUpdateSchema.parse(form)).toMatchObject({ gender: null, date_of_birth: null, roll_no: null, blood_group: null, notes: null });
  });
});
