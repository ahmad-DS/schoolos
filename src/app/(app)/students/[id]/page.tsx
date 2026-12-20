import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { StatusBadge } from "@/components/ui/status-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PersonalDetails } from "@/features/students/components/profile/personal-details";
import { PhotoControls } from "@/features/students/components/profile/photo-controls";
import {
  ActivityTab,
  AttendanceTab,
  CommunicationTab,
  completenessOf,
  DocumentsTab,
  OverviewTab,
  ParentsTab,
  window30,
} from "@/features/students/components/profile/profile-sections";
import { PROFILE_TABS, ProfileTabs, type ProfileTab } from "@/features/students/components/profile/profile-tabs";
import { RiskBadge } from "@/features/students/components/risk-badge";
import { getStudentProfile } from "@/features/students/queries";
import { track } from "@/lib/analytics/track";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/domain/dates";
import { sectionLabel } from "@/lib/domain/sections";
import { can, rolesFor } from "@/lib/rbac/permissions";
import { createServerSupabase } from "@/lib/supabase/server";

// No personal data in metadata or URLs: the title is generic.
export const metadata: Metadata = { title: "Student profile" };

export default async function StudentProfilePage(props: PageProps<"/students/[id]">) {
  const session = await requireRole(...rolesFor("students:view"));
  const { id } = await props.params;
  const sp = await props.searchParams;
  const canManage = can(session.role, "students:manage");
  const showActivity = can(session.role, "students:activity");
  const requested = (Array.isArray(sp.tab) ? sp.tab[0] : sp.tab) ?? "overview";
  const tab: ProfileTab = PROFILE_TABS.some((t) => t.key === requested) && (requested !== "activity" || showActivity) ? (requested as ProfileTab) : "overview";

  const profile = await getStudentProfile(session, id);
  await track(await createServerSupabase(), session, "student_view", { role: session.role, tab });

  const s = profile.student;
  const name = `${s.first_name} ${s.last_name}`.trim();
  const section = s.sections;
  const w = window30(profile);
  const completeness = completenessOf(profile);
  const editable = {
    id: s.id,
    first_name: s.first_name,
    last_name: s.last_name,
    gender: s.gender,
    date_of_birth: s.date_of_birth,
    roll_no: s.roll_no,
    blood_group: s.blood_group,
    address: s.address,
    city: s.city,
    emergency_contact_name: s.emergency_contact_name,
    emergency_contact_phone: s.emergency_contact_phone,
    emergency_contact_relation: s.emergency_contact_relation,
    notes: s.student_notes?.body ?? null,
  };
  const classText = sectionLabel(section?.classes?.name, section?.classes?.grade_level, section?.name);

  return (
    <div className="space-y-4">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> {session.role === "parent" ? "My children" : "Students"}
      </Link>

      <header className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
        <UserAvatar name={name} src={profile.photoUrl} className="size-16 text-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">{name}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="font-mono text-xs">{s.admission_no}</span> · {classText}
            {s.roll_no ? ` · Roll ${s.roll_no}` : ""}
            {profile.classTeacher ? ` · Class teacher ${profile.classTeacher.full_name}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusBadge tone={s.status === "active" ? "success" : "neutral"}>{s.status === "active" ? "Active" : s.status}</StatusBadge>
            <RiskBadge rate={w.rate} streak={w.streak} marked={w.counts.marked} />
            <StatusBadge tone={completeness.percent === 100 ? "success" : "warning"}>Profile {completeness.percent}%</StatusBadge>
            {!s.photo_path ? <StatusBadge tone="warning">No photo</StatusBadge> : null}
          </div>
        </div>
        {canManage ? <PhotoControls studentId={s.id} hasPhoto={!!s.photo_path} name={name} /> : null}
      </header>

      <ProfileTabs studentId={s.id} active={tab} showActivity={showActivity} />

      {tab === "overview" ? <OverviewTab profile={profile} editable={editable} canManage={canManage} canMessage={can(session.role, "communication:send")} /> : null}
      {tab === "personal" ? (
        <PersonalDetails
          student={editable}
          canEdit={canManage}
          showNotes={can(session.role, "students:notes")}
          readOnly={[
            { label: "Admission No.", value: s.admission_no },
            { label: "Class", value: classText },
            { label: "Admission date", value: s.admission_date ? formatDate(s.admission_date) : null },
            { label: "Emergency contact", value: s.emergency_contact_name ? `${s.emergency_contact_name}${s.emergency_contact_phone ? ` · ${s.emergency_contact_phone}` : ""}` : null },
          ]}
        />
      ) : null}
      {tab === "parents" ? <ParentsTab profile={profile} /> : null}
      {tab === "attendance" ? <AttendanceTab profile={profile} /> : null}
      {tab === "communication" ? <CommunicationTab profile={profile} /> : null}
      {tab === "documents" ? <DocumentsTab profile={profile} canManage={canManage} /> : null}
      {tab === "activity" && showActivity ? <ActivityTab profile={profile} /> : null}
    </div>
  );
}
