import "server-only";

import { cache } from "react";

import { createServerSupabase } from "@/lib/supabase/server";

import type { Session } from "./session";

/**
 * Data scope for the current user, re-checked in the query layer on top of RLS
 * (defence in depth). `null` means "whole school" (principal, admin).
 */
export type Scope = { sectionIds: string[] | null; studentIds: string[] | null };

export const getScope = cache(async (session: Session): Promise<Scope> => {
  if (session.role === "principal" || session.role === "admin") return { sectionIds: null, studentIds: null };
  const supabase = await createServerSupabase();

  if (session.role === "teacher") {
    const { data: staff, error } = await supabase
      .from("staff")
      .select("id")
      .eq("school_id", session.schoolId)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw new Error(`Couldn't load your teaching assignments: ${error.message}`);
    if (!staff) return { sectionIds: [], studentIds: null };
    const [classTeacher, subjects] = await Promise.all([
      supabase.from("sections").select("id").eq("school_id", session.schoolId).eq("class_teacher_id", staff.id),
      supabase.from("staff_section_assignments").select("section_id").eq("school_id", session.schoolId).eq("staff_id", staff.id),
    ]);
    const ids = new Set([
      ...(classTeacher.data ?? []).map((s) => s.id),
      ...(subjects.data ?? []).map((s) => s.section_id),
    ]);
    return { sectionIds: [...ids], studentIds: null };
  }

  // Parent: linked children only.
  const { data: parents } = await supabase
    .from("parents")
    .select("id")
    .eq("school_id", session.schoolId)
    .eq("user_id", session.user.id);
  const parentIds = (parents ?? []).map((p) => p.id);
  if (parentIds.length === 0) return { sectionIds: [], studentIds: [] };
  const { data: links } = await supabase
    .from("student_parents")
    .select("student_id")
    .eq("school_id", session.schoolId)
    .in("parent_id", parentIds);
  return { sectionIds: null, studentIds: [...new Set((links ?? []).map((l) => l.student_id))] };
});

/** True when the scope allows a given student (by id and section). */
export function scopeAllows(scope: Scope, student: { id: string; section_id: string | null }): boolean {
  if (scope.studentIds && !scope.studentIds.includes(student.id)) return false;
  if (scope.sectionIds && (!student.section_id || !scope.sectionIds.includes(student.section_id))) return false;
  return true;
}
