/**
 * Pure rule for choosing the active school. Mirrors app.current_school_id()
 * in supabase/migrations/*_rls.sql: keep the two in sync.
 */
export type MembershipRef = { schoolId: string; createdAt: string };

export function resolveActiveSchool(
  memberships: readonly MembershipRef[],
  claimedSchoolId: string | null,
): string | null {
  if (memberships.length === 0) return null;
  if (claimedSchoolId && memberships.some((m) => m.schoolId === claimedSchoolId)) {
    return claimedSchoolId;
  }
  return [...memberships].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]!.schoolId;
}
