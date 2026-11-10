/**
 * Generates supabase/seed/sample-student-import.csv: 500 fictional rows for
 * the import demo with exactly these problems (one per bad row):
 *   12 missing admission numbers
 *    8 duplicate admission numbers (4 already in the demo school, 4 repeated in the file)
 *    5 invalid phone numbers
 *    3 missing classes
 * => 472 rows ready to import. Run: pnpm import:sample
 *
 * Existing duplicates refer to the seeded demo school (SPS<year>-0005..0008),
 * where <year> is the academic year `pnpm seed` uses (April–March).
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { fakerEN_IN as faker } from "@faker-js/faker";
import Papa from "papaparse";

faker.seed(500);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const sessionYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);

// Class labels in mixed real-world formats; sections A/B exist for every class.
const CLASSES: [label: string, grade: number][] = [
  ["Nursery", -2], ["LKG", -1], ["UKG", 0], ["1", 1], ["Class 2", 2], ["III", 3], ["4th", 4],
  ["5", 5], ["Class 6", 6], ["VII", 7], ["8", 8], ["Std 9", 9], ["10", 10],
];
const phone = () => {
  const n = `${faker.helpers.arrayElement(["9", "8", "7", "6"])}${faker.string.numeric(9)}`;
  return faker.helpers.arrayElement([n, `+91 ${n}`, `${n.slice(0, 5)} ${n.slice(5)}`, `0${n}`]);
};

type Row = Record<string, string>;
const rows: Row[] = [];
for (let i = 1; i <= 500; i++) {
  const [label, grade] = faker.helpers.arrayElement(CLASSES);
  const gender = faker.helpers.arrayElement(["male", "female"] as const);
  const last = faker.person.lastName();
  const age = grade + 6;
  const dob = faker.date.between({ from: `${sessionYear - age - 1}-06-01`, to: `${sessionYear - age}-05-31` });
  rows.push({
    "Admission No": `IMP${sessionYear}-${String(i).padStart(4, "0")}`,
    Name: `${faker.person.firstName(gender)} ${last}`,
    "Roll No": String(faker.number.int({ min: 1, max: 40 })),
    Class: label,
    Section: faker.helpers.arrayElement(["A", "B"]),
    Gender: gender === "male" ? faker.helpers.arrayElement(["M", "Male", "Boy"]) : faker.helpers.arrayElement(["F", "Female", "Girl"]),
    DOB: `${String(dob.getUTCDate()).padStart(2, "0")}/${String(dob.getUTCMonth() + 1).padStart(2, "0")}/${dob.getUTCFullYear()}`,
    "Father Name": `${faker.person.firstName("male")} ${last}`,
    "Father Phone": phone(),
    "Mother Name": `${faker.person.firstName("female")} ${last}`,
    "Mother Phone": faker.datatype.boolean(0.7) ? phone() : "",
    Address: faker.location.streetAddress(),
    City: "Pune",
  });
}

// Deterministic, non-overlapping row positions for each error type.
const positions = faker.helpers.shuffle([...Array(500).keys()].slice(10));
const take = (n: number) => positions.splice(0, n);

for (const i of take(12)) rows[i]!["Admission No"] = "";
take(4).forEach((i, k) => (rows[i]!["Admission No"] = `SPS${sessionYear}-${String(5 + k).padStart(4, "0")}`));
take(4).forEach((i, k) => (rows[i]!["Admission No"] = rows[k]!["Admission No"]!)); // repeats rows 1–4
const badPhones = ["12345", "98765-4321", "0000000000", "5876543210", "98765432100"];
take(5).forEach((i, k) => (rows[i]!["Father Phone"] = badPhones[k]!));
for (const i of take(3)) rows[i]!.Class = "";

const out = join(__dirname, "sample-student-import.csv");
writeFileSync(out, Papa.unparse(rows, { newline: "\n" }) + "\n");
console.log(`Wrote ${rows.length} rows to ${out} (expected: 472 ready, 12 missing admission, 8 duplicate, 5 invalid phone, 3 missing class)`);
