"use client";

import { PencilLine } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/domain/dates";

import { StudentForm, type EditableStudent } from "./student-form";

type Item = { label: string; value: string | null | undefined };

/** Personal details with inline editing for Admin / Principal. */
export function PersonalDetails({
  student,
  readOnly,
  canEdit,
  showNotes,
}: {
  student: EditableStudent;
  readOnly: Item[];
  canEdit: boolean;
  /** Parents never see staff notes (RLS withholds them too). */
  showNotes: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const items: Item[] = [
    { label: "First name", value: student.first_name },
    { label: "Last name", value: student.last_name },
    { label: "Gender", value: student.gender ? student.gender[0]!.toUpperCase() + student.gender.slice(1) : null },
    { label: "Date of birth", value: student.date_of_birth ? formatDate(student.date_of_birth) : null },
    { label: "Roll No.", value: student.roll_no?.toString() },
    { label: "Blood group", value: student.blood_group },
    { label: "Address", value: student.address },
    { label: "City", value: student.city },
    ...readOnly,
    ...(showNotes ? [{ label: "Notes (staff only)", value: student.notes }] : []),
  ];

  return (
    <section className="rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Personal details</h2>
        {canEdit && !editing ? (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <PencilLine aria-hidden /> Edit
          </Button>
        ) : null}
      </div>
      <div className="p-4">
        {editing ? (
          <StudentForm student={student} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
        ) : (
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {items.map((i) => (
              <div key={i.label} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{i.label}</dt>
                <dd className="mt-0.5 text-sm break-words">{i.value || <span className="text-warning">Not provided</span>}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
