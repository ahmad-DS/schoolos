/**
 * SchoolOS demo seed: `pnpm seed`
 *
 * Idempotent and tenant-scoped (ADR-0008): deletes ONLY the demo school (tenant
 * rows cascade) and auth users ending in @demo.school, then rebuilds them.
 * All data is fictional. Dates are relative to "today" in Asia/Kolkata.
 *
 * Env: reads .env.local (or the file in ENV_FILE). Needs NEXT_PUBLIC_SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY and DEMO_PASSWORD.
 */
import { fakerEN_IN as faker } from "@faker-js/faker";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

import { DEMO_ACCOUNTS } from "../../src/features/auth/demo-accounts";
import type { Database } from "../../src/types/database";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

type Tables = Database["public"]["Tables"];
type Insert<T extends keyof Tables> = Tables[T]["Insert"];
type AttendanceStatus = Database["public"]["Enums"]["attendance_status"];
type Relation = Database["public"]["Enums"]["guardian_relation"];
type FamilyMember = { parent: Insert<"parents">; relation: Relation };

export const DEMO_SCHOOL_ID = "5c4001a0-0000-4000-8000-000000000001";
const DEMO_DOMAIN = "@demo.school";
const TZ = "Asia/Kolkata";
const BATCH = 500;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_PASSWORD;
if (!url || !serviceKey || !password) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or DEMO_PASSWORD.");
  process.exit(1);
}

const db = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

faker.seed(20261110);
const uuid = () => crypto.randomUUID();
const chance = (p: number) => faker.number.float({ min: 0, max: 1 }) < p;
const phone = () => `+91 ${faker.helpers.arrayElement(["9", "8", "7"])}${faker.string.numeric(9)}`;

// ---------------------------------------------------------------------------
// Date helpers (calendar dates as YYYY-MM-DD, school time zone)
// ---------------------------------------------------------------------------
function todayInTz(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const isSunday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() === 0;

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------
async function insert<T extends keyof Tables>(table: T, rows: Insert<T>[]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await db.from(table).insert(rows.slice(i, i + BATCH) as never);
    if (error) throw new Error(`insert ${String(table)}: ${error.message}`);
  }
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

// ---------------------------------------------------------------------------
// 1. Reset: remove the demo school and demo auth users only
// ---------------------------------------------------------------------------
async function reset() {
  const { error } = await db.from("schools").delete().eq("id", DEMO_SCHOOL_ID);
  if (error) throw new Error(`delete school: ${error.message}`);

  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error: listError } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (listError) throw new Error(`list users: ${listError.message}`);
    for (const u of data.users) if (u.email?.endsWith(DEMO_DOMAIN)) ids.push(u.id);
    if (data.users.length < 1000) break;
  }
  await pool(ids, 5, async (id) => {
    const { error: delError } = await db.auth.admin.deleteUser(id);
    if (delError) throw new Error(`delete user ${id}: ${delError.message}`);
  });
  return ids.length;
}

async function createAuthUser(email: string, fullName: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: password!,
    email_confirm: true,
    user_metadata: { full_name: fullName },
    app_metadata: { active_school_id: DEMO_SCHOOL_ID },
  });
  if (error || !data.user) throw new Error(`create user ${email}: ${error?.message}`);
  return data.user.id;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const started = Date.now();
  console.log(`Seeding demo school into ${url}`);
  const removed = await reset();
  console.log(`  reset: removed demo school and ${removed} demo users`);

  const today = todayInTz();

  // School + session ---------------------------------------------------------
  await insert("schools", [
    {
      id: DEMO_SCHOOL_ID,
      name: "Sunrise Public School",
      slug: "sunrise-demo",
      board: "CBSE",
      address: "Plot 14, Sector 9",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
      phone: "+91 20 5555 0100",
      email: "office@demo.school",
      is_demo: true,
      settings: { attendance_cutoff: "10:30", chronic_absence_threshold: 0.8 },
    },
  ]);
  const sessionYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  const sessionId = uuid();
  await insert("academic_sessions", [
    {
      id: sessionId,
      school_id: DEMO_SCHOOL_ID,
      name: `${sessionYear}-${String(sessionYear + 1).slice(2)}`,
      starts_on: `${sessionYear}-04-01`,
      ends_on: `${sessionYear + 1}-03-31`,
      is_current: true,
    },
  ]);

  // Users: principal, 5 admins, 20 teachers, demo parent ----------------------
  const demo = Object.fromEntries(DEMO_ACCOUNTS.map((a) => [a.role, a]));
  type Person = { email: string; name: string; role: "principal" | "admin" | "teacher" | "parent" };
  const people: Person[] = [
    { email: demo.principal!.email, name: demo.principal!.name, role: "principal" },
    { email: demo.admin!.email, name: demo.admin!.name, role: "admin" },
    { email: demo.teacher!.email, name: demo.teacher!.name, role: "teacher" },
    { email: demo.parent!.email, name: demo.parent!.name, role: "parent" },
  ];
  const usedEmails = new Set(people.map((p) => p.email));
  const staffEmail = (name: string) => {
    const base = name.toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/\s+/g, ".");
    let email = `${base}${DEMO_DOMAIN}`;
    for (let n = 2; usedEmails.has(email); n++) email = `${base}${n}${DEMO_DOMAIN}`;
    usedEmails.add(email);
    return email;
  };
  for (let i = 0; i < 4; i++) {
    const name = faker.person.fullName();
    people.push({ email: staffEmail(name), name, role: "admin" });
  }
  for (let i = 0; i < 19; i++) {
    const name = faker.person.fullName();
    people.push({ email: staffEmail(name), name, role: "teacher" });
  }
  const userIds = await pool(people, 5, (p) => createAuthUser(p.email, p.name));
  const userOf = new Map(people.map((p, i) => [p.email, userIds[i]!]));
  const principalUserId = userOf.get(demo.principal!.email)!;
  console.log(`  users: ${people.length} auth users`);

  await insert(
    "school_memberships",
    people.map((p) => ({
      school_id: DEMO_SCHOOL_ID,
      user_id: userOf.get(p.email)!,
      role: p.role,
      created_by: p.role === "principal" ? null : principalUserId,
    })),
  );

  // Staff --------------------------------------------------------------------
  const staffRows: Insert<"staff">[] = people
    .filter((p) => p.role !== "parent")
    .map((p, i) => ({
      id: uuid(),
      school_id: DEMO_SCHOOL_ID,
      user_id: userOf.get(p.email)!,
      employee_code: `SPS-E${String(i + 1).padStart(3, "0")}`,
      full_name: p.name,
      email: p.email,
      phone: phone(),
      designation:
        p.role === "principal" ? "Principal" : p.role === "admin" ? "Office Administrator" : "Teacher",
      staff_type: p.role === "teacher" ? "teaching" : "administrative",
      joined_on: faker.date.past({ years: 8, refDate: `${sessionYear}-04-01` }).toISOString().slice(0, 10),
      created_by: principalUserId,
    }));
  await insert("staff", staffRows);
  const teachers = staffRows.filter((s) => s.staff_type === "teaching");
  const demoTeacher = teachers.find((t) => t.email === demo.teacher!.email)!;

  // Classes & sections -------------------------------------------------------
  const classDefs = [
    ["Nursery", -2, 2], ["LKG", -1, 2], ["UKG", 0, 2],
    ["1", 1, 3], ["2", 2, 3], ["3", 3, 3], ["4", 4, 3], ["5", 5, 3],
    ["6", 6, 3], ["7", 7, 3], ["8", 8, 3], ["9", 9, 2], ["10", 10, 2],
  ] as const;
  const classRows: Insert<"classes">[] = classDefs.map(([name, grade], i) => ({
    id: uuid(),
    school_id: DEMO_SCHOOL_ID,
    academic_session_id: sessionId,
    name,
    grade_level: grade,
    display_order: i,
  }));
  await insert("classes", classRows);

  type SectionInfo = Insert<"sections"> & { id: string; grade: number; label: string };
  const sections: SectionInfo[] = [];
  classDefs.forEach(([name, grade, count], ci) => {
    for (let s = 0; s < count; s++) {
      const letter = "ABC"[s]!;
      sections.push({
        id: uuid(),
        school_id: DEMO_SCHOOL_ID,
        class_id: classRows[ci]!.id!,
        name: letter,
        room: `${grade < 1 ? "K" : grade}${letter}`,
        capacity: 40,
        grade,
        label: grade < 1 ? `${name} ${letter}` : `${name}${letter}`,
      });
    }
  });
  // Class teachers: the demo teacher gets 6A; others rotate (some take two sections).
  const otherTeachers = teachers.filter((t) => t.id !== demoTeacher.id);
  let rot = 0;
  for (const s of sections) {
    s.class_teacher_id = s.label === "6A" ? demoTeacher.id : otherTeachers[rot++ % otherTeachers.length]!.id;
  }
  await insert(
    "sections",
    sections.map((s) => {
      const row: Partial<SectionInfo> = { ...s };
      delete row.grade;
      delete row.label;
      return row as Insert<"sections">;
    }),
  );
  const sectionByLabel = new Map(sections.map((s) => [s.label, s]));

  // Subject assignments (in addition to class teachers)
  const subjects = ["Mathematics", "English", "Hindi", "Science", "Social Studies", "Computer"];
  const assignments: Insert<"staff_section_assignments">[] = [
    { school_id: DEMO_SCHOOL_ID, staff_id: demoTeacher.id!, section_id: sectionByLabel.get("6A")!.id, subject: "Mathematics" },
    { school_id: DEMO_SCHOOL_ID, staff_id: demoTeacher.id!, section_id: sectionByLabel.get("6B")!.id, subject: "Mathematics" },
    { school_id: DEMO_SCHOOL_ID, staff_id: demoTeacher.id!, section_id: sectionByLabel.get("7A")!.id, subject: "Mathematics" },
  ];
  for (const t of otherTeachers) {
    const subject = faker.helpers.arrayElement(subjects);
    for (const s of faker.helpers.arrayElements(sections.filter((x) => x.grade >= 1), 2)) {
      assignments.push({ school_id: DEMO_SCHOOL_ID, staff_id: t.id!, section_id: s.id, subject });
    }
  }
  const seenAssign = new Set<string>();
  await insert(
    "staff_section_assignments",
    assignments.filter((a) => {
      const key = `${a.staff_id}|${a.section_id}|${a.subject}`;
      if (seenAssign.has(key)) return false;
      seenAssign.add(key);
      return true;
    }),
  );

  // Students & parents -------------------------------------------------------
  type StudentRow = Insert<"students"> & { id: string };
  const students: StudentRow[] = [];
  const parents: Insert<"parents">[] = [];
  const links: Insert<"student_parents">[] = [];
  let admissionSeq = 1;
  const nextAdmission = () => `SPS${sessionYear}-${String(admissionSeq++).padStart(4, "0")}`;
  const dobFor = (grade: number) =>
    `${sessionYear - (grade + 6) + (chance(0.5) ? 0 : -1)}-${String(faker.number.int({ min: 1, max: 12 })).padStart(2, "0")}-${String(faker.number.int({ min: 1, max: 28 })).padStart(2, "0")}`;

  function makeFamily(lastName: string, opts: { fatherName?: string; fatherUserId?: string; noEmail?: boolean } = {}) {
    const fatherFirst = opts.fatherName?.split(" ")[0] ?? faker.person.firstName("male");
    const father: Insert<"parents"> = {
      id: uuid(),
      school_id: DEMO_SCHOOL_ID,
      user_id: opts.fatherUserId ?? null,
      full_name: opts.fatherName ?? `${fatherFirst} ${lastName}`,
      phone: phone(),
      email: opts.noEmail || chance(0.15) ? null : `${fatherFirst.toLowerCase()}.${lastName.toLowerCase()}${faker.number.int(99)}@example.com`,
      occupation: faker.helpers.arrayElement(["Business", "Engineer", "Doctor", "Teacher", "Shopkeeper", "Govt. service", "Farmer", "Accountant"]),
    };
    const fam: FamilyMember[] = [{ parent: father, relation: "father" }];
    if (chance(0.7)) {
      const motherFirst = faker.person.firstName("female");
      fam.push({
        parent: {
          id: uuid(),
          school_id: DEMO_SCHOOL_ID,
          full_name: `${motherFirst} ${lastName}`,
          phone: phone(),
          email: chance(0.35) ? null : `${motherFirst.toLowerCase()}.${lastName.toLowerCase()}${faker.number.int(99)}@example.com`,
          occupation: faker.helpers.arrayElement(["Homemaker", "Teacher", "Nurse", "Business", "Engineer"]),
        },
        relation: "mother",
      });
    }
    for (const f of fam) parents.push(f.parent);
    return fam;
  }

  function addStudent(
    section: SectionInfo,
    fam: ReturnType<typeof makeFamily>,
    overrides: Partial<StudentRow> = {},
  ): StudentRow {
    const gender = chance(0.5) ? "male" : "female";
    const lastName = fam[0]!.parent.full_name.split(" ").slice(-1)[0]!;
    const primary = fam[0]!.parent;
    const s: StudentRow = {
      id: uuid(),
      school_id: DEMO_SCHOOL_ID,
      admission_no: nextAdmission(),
      first_name: faker.person.firstName(gender),
      last_name: lastName,
      gender,
      date_of_birth: dobFor(section.grade),
      section_id: section.id,
      status: "active",
      admission_date: `${sessionYear - faker.number.int({ min: 0, max: Math.max(0, section.grade + 2) })}-04-0${faker.number.int({ min: 1, max: 9 })}`,
      photo_path: chance(0.1) ? null : `demo/students/placeholder.jpg`,
      blood_group: faker.helpers.arrayElement(["A+", "B+", "O+", "AB+", "A-", "O-", null]),
      address: faker.location.streetAddress(),
      city: "Pune",
      emergency_contact_name: chance(0.07) ? null : primary.full_name,
      emergency_contact_phone: null,
      emergency_contact_relation: fam[0]!.relation === "father" ? "Father" : "Mother",
      created_by: principalUserId,
      ...overrides,
    };
    if (s.emergency_contact_name) s.emergency_contact_phone = primary.phone ?? null;
    else s.emergency_contact_relation = null;
    students.push(s);
    fam.forEach((f, i) =>
      links.push({ school_id: DEMO_SCHOOL_ID, student_id: s.id, parent_id: f.parent.id!, relation: f.relation, is_primary: i === 0 }),
    );
    return s;
  }

  // Scenario 5: Rahul Kumar (6A), with his parent being the demo parent login.
  const kumarFamily = makeFamily("Kumar", {
    fatherName: demo.parent!.name,
    fatherUserId: userOf.get(demo.parent!.email)!,
  });
  kumarFamily[0]!.parent.email = demo.parent!.email;
  const rahul = addStudent(sectionByLabel.get("6A")!, kumarFamily, {
    first_name: "Rahul",
    last_name: "Kumar",
    gender: "male",
    date_of_birth: `${sessionYear - 12}-08-14`,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    emergency_contact_relation: null,
    notes: "Demo scenario 5: attendance risk, incomplete documents, missing emergency contact.",
  });
  const ananya = addStudent(sectionByLabel.get("3B")!, kumarFamily, {
    first_name: "Ananya",
    last_name: "Kumar",
    gender: "female",
  });

  // ~500 students across sections; ~10% are siblings sharing a family.
  const TARGET = 500;
  const perSection = Math.floor(TARGET / sections.length);
  let remainder = TARGET - perSection * sections.length;
  let lastFamily: ReturnType<typeof makeFamily> | null = null;
  for (const section of sections) {
    let count = perSection + (remainder-- > 0 ? 1 : 0);
    if (section.label === "6A") count -= 1; // Rahul
    if (section.label === "3B") count -= 1; // Ananya
    for (let i = 0; i < count; i++) {
      const fam: ReturnType<typeof makeFamily> = lastFamily && chance(0.1) ? lastFamily : makeFamily(faker.person.lastName());
      addStudent(section, fam);
      lastFamily = fam;
    }
  }

  // Duplicate-looking records for the later import demo (same DOB, same parent).
  const duplicateSources = faker.helpers.arrayElements(
    students.filter((s) => s.id !== rahul.id && s.id !== ananya.id),
    3,
  );
  duplicateSources.forEach((src, i) => {
    const fam = links
      .filter((l) => l.student_id === src.id)
      .map((l) => ({ parent: parents.find((p) => p.id === l.parent_id)!, relation: l.relation }));
    const variants = [
      { first_name: src.first_name.toUpperCase() },
      { first_name: `${src.first_name} `, last_name: ` ${src.last_name}` },
      { first_name: src.first_name.replace(/a/i, "aa") },
    ];
    addStudent(sections.find((s) => s.id === src.section_id)!, fam, {
      ...variants[i]!,
      last_name: variants[i]!.last_name ?? src.last_name,
      gender: src.gender,
      date_of_birth: src.date_of_birth,
      photo_path: null,
      notes: null,
    });
  });

  // Roll numbers by name within each section
  for (const section of sections) {
    students
      .filter((s) => s.section_id === section.id)
      .sort((a, b) => `${a.first_name.trim()} ${a.last_name}`.localeCompare(`${b.first_name.trim()} ${b.last_name}`))
      .forEach((s, i) => (s.roll_no = i + 1));
  }

  await insert("parents", parents);
  await insert("students", students);
  await insert("student_parents", links);
  console.log(`  people: ${students.length} students, ${parents.length} parents, ${staffRows.length} staff`);

  // Documents ----------------------------------------------------------------
  const docs: Insert<"student_documents">[] = [];
  for (const s of students) {
    const grade = sections.find((x) => x.id === s.section_id)!.grade;
    const types: Insert<"student_documents">["document_type"][] = ["birth_certificate", "aadhaar_card", "address_proof", "passport_photo"];
    if (grade >= 2) types.push("transfer_certificate");
    for (const type of types) {
      let status: Insert<"student_documents">["status"] = chance(0.08) ? "missing" : chance(0.1) ? "submitted" : "verified";
      if (s.id === rahul.id) {
        status = type === "aadhaar_card" || type === "transfer_certificate" ? "missing" : type === "address_proof" ? "submitted" : "verified";
      }
      docs.push({
        school_id: DEMO_SCHOOL_ID,
        student_id: s.id,
        document_type: type,
        status,
        file_path: status === "missing" ? null : `demo/documents/${type}.pdf`,
        verified_by: status === "verified" ? principalUserId : null,
        verified_at: status === "verified" ? `${sessionYear}-04-15T10:00:00+05:30` : null,
      });
    }
  }
  await insert("student_documents", docs);

  // Attendance: last 30 days, Mon–Sat --------------------------------------
  const days: string[] = [];
  for (let d = 29; d >= 0; d--) {
    const date = addDays(today, -d);
    if (!isSunday(date)) days.push(date);
  }
  const todayIsSchoolDay = days.includes(today);

  // Sections with no register today (6A included so the teacher demo can mark it).
  const missingToday = new Set<string>(
    todayIsSchoolDay
      ? [sectionByLabel.get("6A")!.id, ...faker.helpers.arrayElements(sections.filter((s) => s.label !== "6A"), 4).map((s) => s.id)]
      : [],
  );

  const pool_ = students.filter((s) => s.id !== rahul.id);
  const chronic = new Set([rahul.id, ...faker.helpers.arrayElements(pool_, 6).map((s) => s.id)]);
  const streaks = new Map<string, number>([[rahul.id, 4]]);
  for (const s of faker.helpers.arrayElements(pool_.filter((x) => !chronic.has(x.id)), 4)) {
    streaks.set(s.id, faker.number.int({ min: 3, max: 5 }));
  }

  const teacherUserByStaff = new Map(staffRows.map((s) => [s.id!, s.user_id!]));
  const registers: Insert<"attendance">[] = [];
  const records: Insert<"attendance_records">[] = [];
  for (const section of sections) {
    const takenBy = teacherUserByStaff.get(section.class_teacher_id!)!;
    const roster = students.filter((s) => s.section_id === section.id);
    const sectionDays = days.filter((d) => !(d === today && missingToday.has(section.id)));
    sectionDays.forEach((date) => {
      const registerId = uuid();
      const at = `${date}T09:${String(faker.number.int({ min: 5, max: 40 })).padStart(2, "0")}:00+05:30`;
      registers.push({
        id: registerId,
        school_id: DEMO_SCHOOL_ID,
        section_id: section.id,
        date,
        status: "submitted",
        taken_by: takenBy,
        submitted_at: at,
        created_by: takenBy,
      });
      for (const s of roster) {
        const fromEnd = sectionDays.length - 1 - sectionDays.indexOf(date);
        const streak = streaks.get(s.id) ?? 0;
        let status: AttendanceStatus;
        if (fromEnd < streak) status = "absent";
        else if (chronic.has(s.id)) status = chance(0.3) ? "absent" : chance(0.08) ? "late" : "present";
        else status = chance(0.04) ? "absent" : chance(0.03) ? "late" : chance(0.015) ? "leave" : "present";
        records.push({
          id: uuid(),
          school_id: DEMO_SCHOOL_ID,
          attendance_id: registerId,
          section_id: section.id,
          student_id: s.id,
          status,
          remarks: status === "leave" ? "Family function" : null,
          marked_by: takenBy,
          marked_at: at,
        });
      }
    });
  }
  await insert("attendance", registers);
  await insert("attendance_records", records);
  console.log(
    `  attendance: ${registers.length} registers, ${records.length} records over ${days.length} school days` +
      (todayIsSchoolDay ? `, ${missingToday.size} sections missing today` : " (today is a holiday)"),
  );

  // Message templates --------------------------------------------------------
  await insert("message_templates", [
    { school_id: DEMO_SCHOOL_ID, name: "Absent today", category: "attendance", channel: "sms", body: "Dear {parent_name}, {student_name} was marked absent today ({date}). Please contact the school if this is unexpected.", variables: ["parent_name", "student_name", "date"], created_by: principalUserId },
    { school_id: DEMO_SCHOOL_ID, name: "Consecutive absence", category: "attendance", channel: "whatsapp", body: "Dear {parent_name}, {student_name} has been absent for {days} days in a row. Please call the class teacher, {teacher_name}.", variables: ["parent_name", "student_name", "days", "teacher_name"], created_by: principalUserId },
    { school_id: DEMO_SCHOOL_ID, name: "Missing documents", category: "documents", channel: "in_app", body: "Dear {parent_name}, we still need the following documents for {student_name}: {documents}.", variables: ["parent_name", "student_name", "documents"], created_by: principalUserId },
    { school_id: DEMO_SCHOOL_ID, name: "Holiday notice", category: "event", channel: "in_app", body: "School will remain closed on {date} for {reason}.", variables: ["date", "reason"], created_by: principalUserId },
    { school_id: DEMO_SCHOOL_ID, name: "PTM reminder", category: "event", channel: "whatsapp", body: "Parent-teacher meeting for {class_name} on {date} at {time}. We look forward to seeing you.", variables: ["class_name", "date", "time"], created_by: principalUserId },
  ]);

  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s. Demo password: ${password}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
