import "server-only";

import { notFound } from "next/navigation";

import type { Session } from "@/lib/auth";
import { getScope, scopeAllows } from "@/lib/auth/scope";
import { ATTENDANCE_RULES, type AttendanceEntry } from "@/lib/domain/attendance";
import { addDays, todayInTimeZone } from "@/lib/domain/dates";
import { requiredDocuments, type DocumentType } from "@/lib/domain/profile-completeness";
import { escapeLike, searchTerms } from "@/lib/domain/search";
import { createServerSupabase, type ServerSupabase } from "@/lib/supabase/server";

import { PAGE_SIZE, type DirectoryFilters } from "./schemas";

const DIRECTORY_COLUMNS =
  "id, admission_no, first_name, last_name, full_name, gender, roll_no, status, photo_path, section_id, section_name, class_id, class_name, grade_level, parent_name, parent_phone, attendance_rate, absence_streak, absent_days, marked_days, today_status, docs_missing, profile_missing_count";

export type DirectoryRow = {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  full_name: string;
  gender: "male" | "female" | "other" | null;
  roll_no: number | null;
  status: string;
  photo_path: string | null;
  section_id: string | null;
  section_name: string | null;
  class_id: string | null;
  class_name: string | null;
  grade_level: number | null;
  parent_name: string | null;
  parent_phone: string | null;
  attendance_rate: number | null;
  absence_streak: number;
  absent_days: number;
  marked_days: number;
  today_status: "present" | "absent" | "late" | "leave" | null;
  docs_missing: number;
  profile_missing_count: number;
  photo_url?: string | null;
};

/** Signed URLs (1 hour) for private photos. Duplicate paths are signed once. */
export async function signPhotos(supabase: ServerSupabase, paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (unique.length === 0) return new Map();
  const { data } = await supabase.storage.from("student-files").createSignedUrls(unique, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl!] as const));
}

/**
 * Directory page. RLS scopes rows; the query layer re-applies the teacher /
 * parent scope as defence in depth. Never cached (tenant data).
 */
export async function listStudents(session: Session, filters: DirectoryFilters) {
  const supabase = await createServerSupabase();
  const scope = await getScope(session);
  const today = todayInTimeZone(session.school.timezone);
  const page = filters.page ?? 1;

  let q = supabase.rpc("student_directory", { p_today: today }, { count: "exact" }).select(DIRECTORY_COLUMNS);

  if (scope.sectionIds) q = q.in("section_id", scope.sectionIds.length ? scope.sectionIds : ["00000000-0000-0000-0000-000000000000"]);
  if (scope.studentIds) q = q.in("id", scope.studentIds.length ? scope.studentIds : ["00000000-0000-0000-0000-000000000000"]);

  for (const term of searchTerms(filters.q ?? "")) q = q.ilike("search_text", `%${escapeLike(term)}%`);
  if (filters.class) q = q.eq("class_id", filters.class);
  if (filters.section) q = q.eq("section_id", filters.section);
  if (filters.gender) q = q.eq("gender", filters.gender);

  if (filters.attendance === "absent-today") q = q.eq("today_status", "absent");
  if (filters.attendance === "at-risk") {
    q = q.or(`absence_streak.gte.${ATTENDANCE_RULES.consecutiveAbsenceDays},attendance_rate.lt.${ATTENDANCE_RULES.lowRate}`);
  }
  if (filters.risk === "consecutive") q = q.gte("absence_streak", ATTENDANCE_RULES.consecutiveAbsenceDays);
  if (filters.risk === "low") q = q.lt("attendance_rate", ATTENDANCE_RULES.lowRate);

  if (filters.profile === "complete") q = q.eq("profile_missing_count", 0);
  if (filters.profile === "incomplete") q = q.gt("profile_missing_count", 0);
  if (filters.profile === "missing-docs") q = q.gt("docs_missing", 0);

  const sort = filters.sort ?? (filters.risk || filters.attendance ? "attendance" : "name");
  if (sort === "name" || sort === "-name") {
    const ascending = sort === "name";
    q = q.order("first_name", { ascending }).order("last_name", { ascending }).order("id");
  } else {
    q = q.order("attendance_rate", { ascending: sort === "attendance", nullsFirst: false }).order("first_name").order("id");
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await q.range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(`Couldn't load students: ${error.message}`);

  const rows = (data ?? []) as unknown as DirectoryRow[];
  const urls = await signPhotos(supabase, rows.map((r) => r.photo_path));
  return {
    rows: rows.map((r) => ({
      ...r,
      attendance_rate: r.attendance_rate === null ? null : Number(r.attendance_rate),
      photo_url: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
    })),
    total: count ?? 0,
    page,
    sort,
  };
}

/** Class and section options for filters: the current academic year, limited to the user's scope. */
export async function getClassOptions(session: Session) {
  const supabase = await createServerSupabase();
  const scope = await getScope(session);
  const { data, error } = await supabase.rpc("section_overview", { p_date: todayInTimeZone(session.school.timezone) });
  if (error) throw new Error(`Couldn't load classes: ${error.message}`);
  const sections = (data ?? [])
    .filter((s) => !scope.sectionIds || scope.sectionIds.includes(s.section_id))
    .map((s) => ({ id: s.section_id, name: s.section_name, classId: s.class_id, className: s.class_name, grade: s.grade_level, order: s.class_order }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const classes = [...new Map(sections.map((s) => [s.classId, { id: s.classId, name: s.className, grade: s.grade }])).values()];
  return { classes, sections };
}

// ---------------------------------------------------------------------------
// Student profile
// ---------------------------------------------------------------------------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getStudentProfile(session: Session, id: string) {
  if (!UUID.test(id)) notFound();
  const supabase = await createServerSupabase();
  const today = todayInTimeZone(session.school.timezone);

  const { data: student, error } = await supabase
    .from("students")
    .select(
      "id, school_id, admission_no, first_name, last_name, gender, date_of_birth, section_id, roll_no, status, admission_date, photo_path, blood_group, address, city, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, created_at, updated_at, sections(id, name, room, class_teacher_id, classes(id, name, grade_level)), student_notes(body)",
    )
    .eq("school_id", session.schoolId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the student: ${error.message}`);
  // Unknown id, another school's student, or outside the caller's scope: same 404.
  if (!student) notFound();
  const scope = await getScope(session);
  if (!scopeAllows(scope, student)) notFound();

  const [metricsRes, attendanceRes, parentsRes, docsRes, outboundRes, directRes, activityRes, teacherRes] = await Promise.all([
    supabase.rpc("student_metrics", { p_today: today }).eq("student_id", id).maybeSingle(),
    supabase
      .from("attendance_records")
      .select("status, remarks, attendance!inner(date, status)")
      .eq("school_id", session.schoolId)
      .eq("student_id", id)
      .eq("attendance.status", "submitted")
      .gte("attendance.date", addDays(today, -89))
      .lte("attendance.date", today),
    supabase
      .from("student_parents")
      .select("relation, is_primary, parents(id, full_name, phone, email, occupation)")
      .eq("school_id", session.schoolId)
      .eq("student_id", id)
      .order("is_primary", { ascending: false }),
    supabase
      .from("student_documents")
      .select("id, document_type, status, file_path, verified_at, updated_at")
      .eq("school_id", session.schoolId)
      .eq("student_id", id),
    supabase
      .from("message_recipients")
      .select("status, delivered_at, read_at, messages!inner(id, channel, subject, body, sent_at, direction)")
      .eq("school_id", session.schoolId)
      .eq("student_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("messages")
      .select("id, channel, subject, body, sent_at, direction, replied_at")
      .eq("school_id", session.schoolId)
      .eq("student_id", id)
      .eq("direction", "inbound")
      .limit(50),
    session.role === "principal" || session.role === "admin"
      ? supabase
          .from("activity_logs")
          .select("id, action, metadata, created_at, actor_id, users:actor_id(full_name)")
          .eq("school_id", session.schoolId)
          .eq("entity_type", "student")
          .eq("entity_id", id)
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [], error: null }),
    student.sections?.class_teacher_id && session.role !== "parent"
      ? supabase.from("staff").select("full_name, phone").eq("id", student.sections.class_teacher_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const [what, res] of [
    ["attendance metrics", metricsRes],
    ["attendance history", attendanceRes],
    ["parents", parentsRes],
    ["documents", docsRes],
    ["messages", outboundRes],
    ["parent messages", directRes],
    ["activity", activityRes],
  ] as const) {
    if (res.error) throw new Error(`Couldn't load ${what}: ${res.error.message}`);
  }

  const attendance: (AttendanceEntry & { remarks: string | null })[] = (attendanceRes.data ?? [])
    .map((r) => ({ date: r.attendance.date, status: r.status, remarks: r.remarks }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const grade = student.sections?.classes?.grade_level ?? null;
  const docRows = docsRes.data ?? [];
  const documents = requiredDocuments(grade).map((type: DocumentType) => {
    const row = docRows.find((d) => d.document_type === type);
    return { type, status: row?.status ?? "missing", file_path: row?.file_path ?? null, verified_at: row?.verified_at ?? null, updated_at: row?.updated_at ?? null };
  });

  const outbound = (outboundRes.data ?? []).map((r) => ({
    id: r.messages.id,
    direction: "outbound" as const,
    channel: r.messages.channel,
    subject: r.messages.subject,
    body: r.messages.body,
    at: r.messages.sent_at,
    delivery: r.status,
    replied_at: null as string | null,
  }));
  const inbound = (directRes.data ?? []).map((m) => ({
    id: m.id,
    direction: "inbound" as const,
    channel: m.channel,
    subject: m.subject,
    body: m.body,
    at: m.sent_at,
    delivery: null,
    replied_at: m.replied_at,
  }));
  const communication = [...outbound, ...inbound].sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));

  const photoUrl = student.photo_path
    ? ((await supabase.storage.from("student-files").createSignedUrl(student.photo_path, 3600)).data?.signedUrl ?? null)
    : null;

  return {
    today,
    timeZone: session.school.timezone,
    student,
    photoUrl,
    classTeacher: teacherRes.data,
    metrics: metricsRes.data,
    attendance,
    parents: (parentsRes.data ?? []).filter((p) => p.parents).map((p) => ({ relation: p.relation, is_primary: p.is_primary, ...p.parents! })),
    documents,
    communication,
    activity: activityRes.data ?? [],
  };
}

export type StudentProfile = Awaited<ReturnType<typeof getStudentProfile>>;
