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

async function makeTenant(label: "a" | "b") {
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
  await roleScope();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
