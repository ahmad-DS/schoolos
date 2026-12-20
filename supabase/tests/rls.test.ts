/**
 * RLS isolation test: `pnpm test:rls`
 *
 * 1. Cross-tenant: creates two throwaway schools (A and B), each with an admin
 *    and a student, signs in as School A's admin and proves that every read
 *    of School B's rows returns nothing and every write is rejected.
 * 2. Role scope (needs `pnpm seed`): the demo teacher sees exactly the students
 *    in their sections, and the demo parent sees exactly their own children.
 *
 * Uses the anon key for user sessions (RLS applies) and the service key only
 * for setup, expectations and cleanup. Throwaway data is always removed.
 */
import assert from "node:assert/strict";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";

import type { Database } from "../../src/types/database";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const demoPassword = process.env.DEMO_PASSWORD;
if (!url || !anonKey || !serviceKey) {
  console.error("Missing Supabase env vars (see .env.example).");
  process.exit(1);
}

type Client = SupabaseClient<Database>;
const admin: Client = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
const run = crypto.randomUUID().slice(0, 8);
const password = `Rls-${crypto.randomUUID()}`;

let passed = 0;
let failed = 0;
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.log(`  ✗ ${name}\n    ${(error as Error).message}`);
  }
}

async function signIn(email: string, pw: string): Promise<Client> {
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: pw });
  if (error) throw new Error(`sign in ${email}: ${error.message}`);
  return client;
}

async function makeTenant(label: "a" | "b" | "t") {
  const schoolId = crypto.randomUUID();
  const email = `rls-${label}-${run}@rls-test.invalid`;
  const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => {
    if (r.error) throw new Error(`${what}: ${r.error.message}`);
    return r.data;
  };
  must(await admin.from("schools").insert({ id: schoolId, name: `RLS ${label} ${run}`, slug: `rls-${label}-${run}` }), "school");
  const { data: user, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { active_school_id: schoolId },
  });
  if (error || !user.user) throw new Error(`user: ${error?.message}`);
  must(await admin.from("school_memberships").insert({ school_id: schoolId, user_id: user.user.id, role: "admin" }), "membership");
  const sessionId = crypto.randomUUID();
  must(await admin.from("academic_sessions").insert({ id: sessionId, school_id: schoolId, name: "2026-27", starts_on: "2026-04-01", ends_on: "2027-03-31", is_current: true }), "session");
  const classId = crypto.randomUUID();
  must(await admin.from("classes").insert({ id: classId, school_id: schoolId, academic_session_id: sessionId, name: "1", grade_level: 1 }), "class");
  const sectionId = crypto.randomUUID();
  must(await admin.from("sections").insert({ id: sectionId, school_id: schoolId, class_id: classId, name: "A" }), "section");
  const studentId = crypto.randomUUID();
  must(await admin.from("students").insert({ id: studentId, school_id: schoolId, admission_no: `RLS-${label}`, first_name: `Student ${label}`, section_id: sectionId }), "student");
  const attendanceId = crypto.randomUUID();
  must(await admin.from("attendance").insert({ id: attendanceId, school_id: schoolId, section_id: sectionId, date: "2026-11-02", status: "submitted" }), "attendance");
  must(await admin.from("attendance_records").insert({ school_id: schoolId, attendance_id: attendanceId, section_id: sectionId, student_id: studentId, status: "present" }), "record");
  must(await admin.from("activity_logs").insert({ school_id: schoolId, actor_id: user.user.id, action: "auth.login" }), "activity");
  return { schoolId, userId: user.user.id, email, sectionId, studentId, attendanceId };
}

async function crossTenant() {
  console.log("Cross-tenant isolation");
  const a = await makeTenant("a");
  const b = await makeTenant("b");
  try {
    const asA = await signIn(a.email, password);

    const tables = [
      "schools", "school_memberships", "academic_sessions", "classes", "sections",
      "students", "attendance", "attendance_records", "activity_logs",
    ] as const;
    for (const table of tables) {
      await check(`A cannot read B's ${table}`, async () => {
        const column = table === "schools" ? "id" : "school_id";
        const { data, error } = await asA.from(table).select("*").eq(column as never, b.schoolId);
        assert.equal(error, null, error?.message);
        assert.equal(data?.length, 0, `saw ${data?.length} row(s)`);
      });
    }

    await check("A sees its own student (sanity check)", async () => {
      const { data } = await asA.from("students").select("id");
      assert.deepEqual(data?.map((r) => r.id), [a.studentId]);
    });

    await check("A cannot fetch B's student by id", async () => {
      const { data } = await asA.from("students").select("id").eq("id", b.studentId).maybeSingle();
      assert.equal(data, null);
    });

    await check("A cannot insert a student into B", async () => {
      const { error } = await asA.from("students").insert({ school_id: b.schoolId, admission_no: "HACK", first_name: "X" });
      assert.ok(error, "insert unexpectedly succeeded");
    });

    await check("A cannot update B's student", async () => {
      await asA.from("students").update({ first_name: "Hacked" }).eq("id", b.studentId);
      const { data } = await admin.from("students").select("first_name").eq("id", b.studentId).single();
      assert.equal(data?.first_name, "Student b");
    });

    await check("A cannot move its own student into B", async () => {
      const { error } = await asA.from("students").update({ school_id: b.schoolId }).eq("id", a.studentId);
      assert.ok(error, "update unexpectedly succeeded");
    });

    await check("A cannot delete B's attendance", async () => {
      await asA.from("attendance").delete().eq("id", b.attendanceId);
      const { count } = await admin.from("attendance").select("id", { count: "exact", head: true }).eq("id", b.attendanceId);
      assert.equal(count, 1);
    });

    await check("A cannot grant itself a role in B", async () => {
      const { error } = await asA.from("school_memberships").insert({ school_id: b.schoolId, user_id: a.userId, role: "principal" });
      assert.ok(error, "insert unexpectedly succeeded");
    });

    await check("Admin cannot change a principal's or another admin's role", async () => {
      for (const role of ["principal", "admin"] as const) {
        const { data: row, error } = await admin.from("school_memberships").insert({ school_id: a.schoolId, user_id: b.userId, role }).select("id").single();
        assert.equal(error, null, error?.message);
        await asA.from("school_memberships").update({ role: "parent" }).eq("id", row!.id);
        const { data } = await admin.from("school_memberships").select("role").eq("id", row!.id).single();
        await admin.from("school_memberships").delete().eq("id", row!.id);
        assert.equal(data?.role, role);
      }
    });
    await check("Admin can still change a teacher to a parent, but not to an admin", async () => {
      const { data: row } = await admin.from("school_memberships").insert({ school_id: a.schoolId, user_id: b.userId, role: "teacher" }).select("id").single();
      const promoted = await asA.from("school_memberships").update({ role: "admin" }).eq("id", row!.id);
      const changed = await asA.from("school_memberships").update({ role: "parent" }).eq("id", row!.id).select("role");
      await admin.from("school_memberships").delete().eq("id", row!.id);
      assert.equal(promoted.error?.code, "42501", "promotion was allowed");
      assert.deepEqual(changed.data, [{ role: "parent" }], changed.error?.message);
    });
    await check("A student with no document rows is missing every required document", async () => {
      const missing = async () => (await asA.rpc("student_metrics", { p_today: "2026-11-02" }).eq("student_id", a.studentId).single()).data?.docs_missing;
      assert.equal(await missing(), 4);
      const onFile = await admin.from("student_documents").insert({ school_id: a.schoolId, student_id: a.studentId, document_type: "aadhaar_card", status: "submitted" });
      assert.equal(onFile.error, null, onFile.error?.message);
      assert.equal(await missing(), 3);
      await admin.from("classes").update({ grade_level: 2 }).eq("school_id", a.schoolId);
      assert.equal(await missing(), 4, "transfer certificate from Class 2");
    });

    await check("Draft registers don't count in student metrics", async () => {
      const marked = async () => (await asA.rpc("student_metrics", { p_today: "2026-11-02" }).eq("student_id", a.studentId).single()).data?.marked_days;
      assert.equal(await marked(), 1);
      await admin.from("attendance").update({ status: "draft" }).eq("id", a.attendanceId);
      const asDraft = await marked();
      await admin.from("attendance").update({ status: "submitted" }).eq("id", a.attendanceId);
      assert.equal(asDraft, 0);
    });
    await check("Last year's sections are left out of today's views", async () => {
      const [year, oldClass, oldSection] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
      for (const r of [
        await admin.from("academic_sessions").insert({ id: year, school_id: a.schoolId, name: "2025-26", starts_on: "2025-04-01", ends_on: "2026-03-31" }),
        await admin.from("classes").insert({ id: oldClass, school_id: a.schoolId, academic_session_id: year, name: "1", grade_level: 1 }),
        await admin.from("sections").insert({ id: oldSection, school_id: a.schoolId, class_id: oldClass, name: "A" }),
      ]) assert.equal(r.error, null, r.error?.message);
      const overview = await asA.rpc("section_overview", { p_date: "2026-11-02" });
      assert.deepEqual(overview.data?.map((r) => r.section_id), [a.sectionId]);
      const summary = await asA.rpc("dashboard_summary", { p_date: "2026-11-02", p_streak_threshold: 3, p_low_rate: 80 });
      assert.equal((summary.data as { sections_total: number }).sections_total, 1);
      const search = await asA.rpc("global_search", { p_q: "class 1a", p_limit: 5 });
      assert.deepEqual(search.data?.filter((r) => r.kind === "class").map((r) => r.id), [a.sectionId]);
      await admin.from("academic_sessions").delete().eq("id", year);
    });
    await check("Import links siblings to one parent, but keeps parents who share a phone apart", async () => {
      const phone = "+91 9876543210";
      const row = (admission_no: string, parents: { full_name: string; phone: string | null; email: string | null; relation: string }[]) => ({
        admission_no, first_name: admission_no, last_name: "", section_id: a.sectionId, parents: parents.map((p, i) => ({ ...p, is_primary: i === 0 })),
      });
      const father = { full_name: "Ravi Rao", phone, email: null, relation: "father" };
      const rows = [
        row("SIB-1", [father, { full_name: "Uma Rao", phone, email: null, relation: "mother" }]),
        row("SIB-2", [{ ...father, full_name: " ravi  rao ", email: "ravi@example.com" }]),
        row("SIB-3", [{ ...father, phone: "+91 9876500000" }]),
      ];
      const { error } = await asA.rpc("import_students", { p_file_name: "x.csv", p_file_type: "csv", p_total_rows: 3, p_rows: rows, p_errors: [] });
      assert.equal(error, null, error?.message);
      const { data } = await admin.from("parents").select("full_name, phone, email, student_parents(students(admission_no))").eq("school_id", a.schoolId);
      const seen = data!.map((p) => [p.full_name, p.phone, p.email, p.student_parents.map((l) => l.students.admission_no).sort().join()].join("|")).sort();
      assert.deepEqual(seen, [
        "Ravi Rao|+91 9876500000||SIB-3",
        `Ravi Rao|${phone}|ravi@example.com|SIB-1,SIB-2`,
        `Uma Rao|${phone}||SIB-1`,
      ]);
      await admin.from("students").delete().eq("school_id", a.schoolId).like("admission_no", "SIB-%");
    });
    await check("A cannot read or write B's student notes", async () => {
      await admin.from("student_notes").insert({ school_id: b.schoolId, student_id: b.studentId, body: "secret" });
      assert.deepEqual((await asA.from("student_notes").select("id")).data, []);
      const { error } = await asA.from("student_notes").insert({ school_id: b.schoolId, student_id: b.studentId, body: "x" });
      assert.equal(error?.code, "42501");
    });

    // Phase 2: read functions are SECURITY INVOKER, so RLS applies inside them.
    await check("A's student_directory() returns only A's students", async () => {
      const { data, error } = await asA.rpc("student_directory", { p_today: "2026-11-02" });
      assert.equal(error, null, error?.message);
      assert.deepEqual(data?.map((r) => r.id), [a.studentId]);
    });
    await check("A's dashboard_summary() counts only A", async () => {
      const { data } = await asA.rpc("dashboard_summary", { p_date: "2026-11-02", p_streak_threshold: 3, p_low_rate: 80 });
      assert.equal((data as { students_total: number }).students_total, 1);
    });
    await check("A's global_search() can't find B's student", async () => {
      const { data } = await asA.rpc("global_search", { p_q: "student b", p_limit: 5 });
      assert.equal(data?.filter((r) => r.kind === "student").length ?? 0, 0);
    });
    await check("A cannot read B's import runs", async () => {
      const { data } = await asA.from("student_imports").select("id").eq("school_id", b.schoolId);
      assert.equal(data?.length ?? 0, 0);
    });
    await check("A cannot open B's student files", async () => {
      const path = `${b.schoolId}/students/${b.studentId}/documents/rls-${run}.pdf`;
      const up = await admin.storage.from("student-files").upload(path, new TextEncoder().encode("%PDF-1.4 rls"), { contentType: "application/pdf" });
      assert.equal(up.error, null, up.error?.message);
      try {
        const signed = await asA.storage.from("student-files").createSignedUrl(path, 60);
        assert.ok(signed.error || !signed.data?.signedUrl, "A obtained a signed URL for B's file");
        const listed = await asA.storage.from("student-files").list(`${b.schoolId}/students/${b.studentId}/documents`);
        assert.equal(listed.data?.length ?? 0, 0);
      } finally {
        await admin.storage.from("student-files").remove([path]);
      }
    });
    await check("A cannot upload into B's folder", async () => {
      const { error } = await asA.storage
        .from("student-files")
        .upload(`${b.schoolId}/students/${b.studentId}/photo/x-${run}.png`, new Uint8Array([0x89, 0x50, 0x4e, 0x47]), { contentType: "image/png" });
      assert.ok(error, "upload unexpectedly succeeded");
    });

    await check("Anonymous client reads nothing", async () => {
      const anon = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
      const { data } = await anon.from("students").select("id").limit(1);
      assert.equal(data?.length ?? 0, 0);
    });
  } finally {
    await admin.from("schools").delete().in("id", [a.schoolId, b.schoolId]);
    await admin.auth.admin.deleteUser(a.userId);
    await admin.auth.admin.deleteUser(b.userId);
  }
}

async function teacherDates() {
  console.log("Teacher attendance dates");
  const t = await makeTenant("t");
  const email = `rls-teacher-${run}@rls-test.invalid`;
  let teacherId: string | undefined;
  let parentUserId: string | undefined;
  try {
    const { data: user, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { active_school_id: t.schoolId },
    });
    if (error || !user.user) throw new Error(`teacher user: ${error?.message}`);
    teacherId = user.user.id;
    const staffId = crypto.randomUUID();
    const setup = [
      await admin.from("school_memberships").insert({ school_id: t.schoolId, user_id: teacherId, role: "teacher" }),
      await admin.from("staff").insert({ id: staffId, school_id: t.schoolId, user_id: teacherId, employee_code: "RLS-T", full_name: "RLS Teacher" }),
      await admin.from("sections").update({ class_teacher_id: staffId }).eq("id", t.sectionId),
    ];
    for (const r of setup) assert.equal(r.error, null, r.error?.message);

    const teacher = await signIn(email, password);
    // Throwaway schools use the default time zone.
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const register = (date: string) => ({ school_id: t.schoolId, section_id: t.sectionId, date });
    const pastRecord = async () =>
      (await admin.from("attendance_records").select("status").eq("attendance_id", t.attendanceId).single()).data?.status;

    await check("Teacher cannot create a register for another day", async () => {
      for (const date of ["2026-11-03", "2099-01-01"]) {
        const { error } = await teacher.from("attendance").insert(register(date));
        assert.equal(error?.code, "42501", `insert for ${date}: ${error?.message ?? "succeeded"}`);
      }
    });
    await check("Teacher cannot change a past register or its marks", async () => {
      await teacher.from("attendance").update({ notes: "late edit" }).eq("id", t.attendanceId);
      await teacher.from("attendance").update({ date: today }).eq("id", t.attendanceId);
      await teacher.from("attendance_records").update({ status: "absent" }).eq("attendance_id", t.attendanceId);
      const { data } = await admin.from("attendance").select("date, notes").eq("id", t.attendanceId).single();
      assert.deepEqual(data, { date: "2026-11-02", notes: null });
      assert.equal(await pastRecord(), "present");
    });
    await check("Teacher can take and correct today's register", async () => {
      const created = await teacher.from("attendance").insert(register(today)).select("id").single();
      assert.equal(created.error, null, created.error?.message);
      const inserted = await teacher
        .from("attendance_records")
        .insert({ school_id: t.schoolId, attendance_id: created.data!.id, section_id: t.sectionId, student_id: t.studentId, status: "present" });
      assert.equal(inserted.error, null, inserted.error?.message);
      const updated = await teacher.from("attendance_records").update({ status: "late" }).eq("attendance_id", created.data!.id).select("id");
      assert.equal(updated.data?.length, 1, updated.error?.message ?? "no row updated");
      const moved = await teacher.from("attendance").update({ date: "2026-11-04" }).eq("id", created.data!.id);
      assert.equal(moved.error?.code, "42501", moved.error?.message ?? "today's register was moved");
    });
    // Messaging: one parent for the teacher's student, one for a student in another section.
    const classId = (await admin.from("sections").select("class_id").eq("id", t.sectionId).single()).data!.class_id;
    const otherSection = crypto.randomUUID();
    const otherStudent = crypto.randomUUID();
    const parentId = crypto.randomUUID();
    const otherParentId = crypto.randomUUID();
    const parentEmail = `rls-parent-${run}@rls-test.invalid`;
    const { data: parentUser } = await admin.auth.admin.createUser({ email: parentEmail, password, email_confirm: true, app_metadata: { active_school_id: t.schoolId } });
    parentUserId = parentUser.user!.id;
    const more = [
      await admin.from("school_memberships").insert({ school_id: t.schoolId, user_id: parentUserId, role: "parent" }),
      await admin.from("sections").insert({ id: otherSection, school_id: t.schoolId, class_id: classId, name: "B" }),
      await admin.from("students").insert({ id: otherStudent, school_id: t.schoolId, admission_no: "RLS-other", first_name: "Other", section_id: otherSection }),
      await admin.from("parents").insert({ id: parentId, school_id: t.schoolId, user_id: parentUserId, full_name: "Own parent" }),
      await admin.from("parents").insert({ id: otherParentId, school_id: t.schoolId, full_name: "Other parent" }),
      await admin.from("student_parents").insert({ school_id: t.schoolId, student_id: t.studentId, parent_id: parentId, relation: "mother" }),
      await admin.from("student_parents").insert({ school_id: t.schoolId, student_id: otherStudent, parent_id: otherParentId, relation: "mother" }),
    ];
    for (const r of more) assert.equal(r.error, null, r.error?.message);
    const parent = await signIn(parentEmail, password);
    const send = (client: Client, audience: string, target: string | null) =>
      client.rpc("send_message", { p_audience: audience, p_target: target!, p_subject: "Hi", p_body: "Hello" });

    await check("Teacher can message only their own sections' parents", async () => {
      assert.equal((await send(teacher, "section", t.sectionId)).data, 1);
      for (const [audience, target] of [["school", null], ["section", otherSection], ["student", otherStudent]] as const) {
        assert.equal((await send(teacher, audience, target)).error?.code, "42501", `${audience} was allowed`);
      }
      const message = await teacher.from("messages").insert({ school_id: t.schoolId, body: "x", created_by: teacherId! }).select("id").single();
      const direct = await teacher.from("message_recipients").insert({ school_id: t.schoolId, message_id: message.data!.id, parent_id: otherParentId, student_id: otherStudent });
      assert.equal(direct.error?.code, "42501", "direct recipient insert was allowed");
      const recipient = (parent_id: string) => ({ school_id: t.schoolId, message_id: message.data!.id, parent_id, student_id: t.studentId });
      const mismatched = await teacher.from("message_recipients").insert(recipient(otherParentId));
      assert.equal(mismatched.error?.code, "42501", "another family's parent was addressed through the teacher's own student");
      const linked = await teacher.from("message_recipients").insert(recipient(parentId));
      assert.equal(linked.error, null, linked.error?.message);
    });
    await check("Parent can write only about their own child, and can't broadcast", async () => {
      assert.ok((await send(parent, "school", null)).error, "parent broadcast succeeded");
      const other = await parent.rpc("send_parent_message", { p_student: otherStudent, p_body: "x" });
      assert.equal(other.error?.code, "42501");
      const own = await parent.rpc("send_parent_message", { p_student: t.studentId, p_body: "Question" });
      assert.equal(own.error, null, own.error?.message);
      assert.ok((await parent.rpc("reply_to_message", { p_message: own.data!, p_body: "x" })).error, "parent replied as staff");
      const reply = await teacher.rpc("reply_to_message", { p_message: own.data!, p_body: "Answer" });
      assert.equal(reply.error, null, reply.error?.message);
      const seen = await parent.from("messages").select("id").eq("id", reply.data!);
      assert.equal(seen.data?.length, 1, "parent can't read the reply");
    });
    await check("Parent can't repoint their recipient row to read someone else's message", async () => {
      const office = await signIn(t.email, password);
      assert.equal((await send(office, "student", otherStudent)).error, null);
      const { data: secret } = await admin.from("message_recipients").select("message_id").eq("parent_id", otherParentId).limit(1).single();
      const { data: own } = await admin.from("message_recipients").select("id").eq("parent_id", parentId).limit(1).single();
      const moved = await parent.from("message_recipients").update({ message_id: secret!.message_id }).eq("id", own!.id);
      const read = await parent.from("messages").select("id").eq("id", secret!.message_id);
      assert.equal(read.data?.length, 0, "parent read another family's message");
      assert.equal(moved.error?.code, "42501", "update was allowed");
    });
    await check("Staff notes: the teacher reads, only the office writes, the parent sees nothing", async () => {
      const office = await signIn(t.email, password);
      const note = (body: string) => ({ school_id: t.schoolId, student_id: t.studentId, body });
      assert.equal((await office.from("student_notes").insert(note("Fee concession"))).error, null);
      await office.from("student_notes").insert({ ...note("Other"), student_id: otherStudent });
      assert.deepEqual((await teacher.from("student_notes").select("body")).data, [{ body: "Fee concession" }]);
      assert.deepEqual((await parent.from("student_notes").select("body")).data, []);
      for (const client of [teacher, parent]) {
        assert.equal((await client.from("student_notes").insert(note("x"))).error?.code, "42501");
        assert.deepEqual((await client.from("student_notes").update({ body: "x" }).eq("student_id", t.studentId).select("id")).data, []);
      }
    });
    await check("attendance_report() is limited by role", async () => {
      const report = async (client: Client) => (await client.rpc("attendance_report", { p_from: "2026-11-01", p_to: today })).data?.map((r) => r.student_id);
      assert.deepEqual(new Set(await report(parent)), new Set([t.studentId]));
      assert.deepEqual(new Set(await report(teacher)), new Set([t.studentId]));
    });

    await check("Admin can still correct a past register", async () => {
      const office = await signIn(t.email, password);
      const { data, error } = await office.from("attendance_records").update({ status: "leave" }).eq("attendance_id", t.attendanceId).select("id");
      assert.equal(data?.length, 1, error?.message ?? "no row updated");
    });
  } finally {
    await admin.from("schools").delete().eq("id", t.schoolId);
    await admin.auth.admin.deleteUser(t.userId);
    if (teacherId) await admin.auth.admin.deleteUser(teacherId);
    if (parentUserId) await admin.auth.admin.deleteUser(parentUserId);
  }
}

async function roleScope() {
  console.log("Role scope (demo data)");
  if (!demoPassword) {
    console.log("  - skipped: DEMO_PASSWORD not set");
    return;
  }
  const { data: teacherUser } = await admin.from("users").select("id").eq("email", "teacher@demo.school").maybeSingle();
  if (!teacherUser) {
    console.log("  - skipped: run `pnpm seed` first");
    return;
  }

  // Expected teacher scope: class-teacher sections plus subject assignments.
  const { data: staff } = await admin.from("staff").select("id, school_id").eq("user_id", teacherUser.id).single();
  const [{ data: ct }, { data: asg }] = await Promise.all([
    admin.from("sections").select("id").eq("class_teacher_id", staff!.id),
    admin.from("staff_section_assignments").select("section_id").eq("staff_id", staff!.id),
  ]);
  const sectionIds = [...new Set([...(ct ?? []).map((s) => s.id), ...(asg ?? []).map((s) => s.section_id)])];
  const { data: expectedTeacher } = await admin.from("students").select("id").in("section_id", sectionIds);
  const { count: schoolTotal } = await admin
    .from("students")
    .select("id", { count: "exact", head: true })
    .eq("school_id", staff!.school_id);

  const teacher = await signIn("teacher@demo.school", demoPassword);
  await check("Teacher sees exactly the students in their sections", async () => {
    const { data } = await teacher.from("students").select("id");
    assert.deepEqual(new Set(data?.map((r) => r.id)), new Set(expectedTeacher?.map((r) => r.id)));
    assert.ok((data?.length ?? 0) < (schoolTotal ?? 0), "teacher should not see the whole school");
  });
  await check("Teacher cannot read a student outside their sections", async () => {
    const { data: outsider } = await admin
      .from("students")
      .select("id")
      .eq("school_id", staff!.school_id)
      .not("section_id", "in", `(${sectionIds.join(",")})`)
      .limit(1)
      .single();
    const { data } = await teacher.from("students").select("id").eq("id", outsider!.id).maybeSingle();
    assert.equal(data, null);
  });
  await check("Teacher sees attendance records only for their sections", async () => {
    const { data } = await teacher.from("attendance_records").select("section_id").limit(1000);
    assert.ok(data?.every((r) => sectionIds.includes(r.section_id)));
  });
  await check("Teacher cannot read the activity log", async () => {
    const { data } = await teacher.from("activity_logs").select("id").limit(1);
    assert.equal(data?.length ?? 0, 0);
  });

  await check("Teacher's student_directory() matches their sections", async () => {
    const { data } = await teacher.rpc("student_directory", { p_today: new Date().toISOString().slice(0, 10) });
    assert.deepEqual(new Set(data?.map((r) => r.id)), new Set(expectedTeacher?.map((r) => r.id)));
  });
  await check("Teacher's global_search() can't find sections they don't teach", async () => {
    const { data } = await teacher.rpc("global_search", { p_q: "class", p_limit: 50 });
    assert.ok((data ?? []).filter((r) => r.kind === "class").every((r) => sectionIds.includes(r.id)));
  });
  await check("Teacher cannot edit a student or run an import", async () => {
    const own = expectedTeacher![0]!.id;
    await teacher.from("students").update({ city: "teacher edit" }).eq("id", own);
    const { data } = await admin.from("students").select("city").eq("id", own).single();
    assert.notEqual(data?.city, "teacher edit");
    const { error } = await teacher.rpc("import_students", { p_file_name: "x.csv", p_file_type: "csv", p_total_rows: 0, p_rows: [], p_errors: [] });
    assert.ok(error, "teacher import unexpectedly succeeded");
  });

  const { data: parentRow } = await admin.from("parents").select("id").eq("email", "parent@demo.school").single();
  const { data: links } = await admin.from("student_parents").select("student_id").eq("parent_id", parentRow!.id);
  const parent = await signIn("parent@demo.school", demoPassword);
  await check("Parent sees exactly their own children", async () => {
    const { data } = await parent.from("students").select("id");
    assert.deepEqual(new Set(data?.map((r) => r.id)), new Set(links?.map((l) => l.student_id)));
  });
  await check("Parent sees attendance only for their children", async () => {
    const { data } = await parent.from("attendance_records").select("student_id").limit(1000);
    const own = new Set(links?.map((l) => l.student_id));
    assert.ok((data?.length ?? 0) > 0 && data!.every((r) => own.has(r.student_id)));
  });
  await check("Parent's student_directory() returns only their children", async () => {
    const { data } = await parent.rpc("student_directory", { p_today: new Date().toISOString().slice(0, 10) });
    assert.deepEqual(new Set(data?.map((r) => r.id)), new Set(links?.map((l) => l.student_id)));
  });
  await check("Parent's global_search() returns no staff, classes or other students", async () => {
    const { data } = await parent.rpc("global_search", { p_q: "a", p_limit: 50 });
    const own = new Set(links?.map((l) => l.student_id));
    assert.ok((data ?? []).every((r) => r.kind === "student" && own.has(r.id)));
  });
  await check("Parent sees only messages to or from them", async () => {
    const { data } = await parent.from("messages").select("id, direction, sender_parent_id");
    assert.ok((data ?? []).every((m) => m.direction === "outbound" || m.sender_parent_id === parentRow!.id));
  });
  await check("Parent cannot read the dashboard of the school", async () => {
    const { data } = await parent.rpc("dashboard_summary", { p_date: new Date().toISOString().slice(0, 10), p_streak_threshold: 3, p_low_rate: 80 });
    assert.ok((data as { students_total: number }).students_total <= (links?.length ?? 0));
  });
  await check("Parent cannot read staff or other parents", async () => {
    const [{ data: s }, { data: p }] = await Promise.all([
      parent.from("staff").select("id").limit(1),
      parent.from("parents").select("id, email"),
    ]);
    assert.equal(s?.length ?? 0, 0);
    assert.ok(p?.every((r) => r.email === "parent@demo.school"));
  });
}

async function main() {
  console.log(`RLS test against ${url}`);
  await crossTenant();
  await teacherDates();
  await roleScope();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
