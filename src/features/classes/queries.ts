import "server-only";

import { notFound } from "next/navigation";

import { getSectionsToday, type SectionToday } from "@/features/dashboard/queries";
import type { Session } from "@/lib/auth";
import { getScope } from "@/lib/auth/scope";
import { createServerSupabase } from "@/lib/supabase/server";

export type ClassGroup = { class_name: string; grade_level: number; sections: SectionToday[] };

/** Sections grouped by class, limited to the teacher's sections for teachers. */
export async function listClassGroups(session: Session, opts: { onlyMissing?: boolean } = {}): Promise<ClassGroup[]> {
  const scope = await getScope(session);
  let sections = await getSectionsToday(session);
  if (scope.sectionIds) sections = sections.filter((s) => scope.sectionIds!.includes(s.section_id));
  if (opts.onlyMissing) sections = sections.filter((s) => !s.submitted);
  const groups = new Map<string, ClassGroup>();
  for (const s of sections) {
    const g = groups.get(s.class_name) ?? { class_name: s.class_name, grade_level: s.grade_level, sections: [] };
    g.sections.push(s);
    groups.set(s.class_name, g);
  }
  return [...groups.values()];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getSection(session: Session, sectionId: string) {
  if (!UUID.test(sectionId)) notFound();
  const scope = await getScope(session);
  if (scope.sectionIds && !scope.sectionIds.includes(sectionId)) notFound();
  const sections = await getSectionsToday(session);
  const section = sections.find((s) => s.section_id === sectionId);
  if (!section) notFound();

  const supabase = await createServerSupabase();
  const [teacher, subjects] = await Promise.all([
    section.class_teacher_id
      ? supabase.from("staff").select("id, full_name, phone, email").eq("school_id", session.schoolId).eq("id", section.class_teacher_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("staff_section_assignments")
      .select("subject, staff(id, full_name)")
      .eq("school_id", session.schoolId)
      .eq("section_id", sectionId)
      .order("subject"),
  ]);
  if (teacher.error) throw new Error(`Couldn't load the class teacher: ${teacher.error.message}`);
  return { section, teacher: teacher.data, subjects: (subjects.data ?? []).filter((s) => s.staff) };
}

/** Active teaching staff, for the class-teacher picker (admins only). */
export async function listTeachers(session: Session) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("staff")
    .select("id, full_name")
    .eq("school_id", session.schoolId)
    .eq("staff_type", "teaching")
    .eq("status", "active")
    .order("full_name");
  if (error) throw new Error(`Couldn't load teachers: ${error.message}`);
  return data ?? [];
}
