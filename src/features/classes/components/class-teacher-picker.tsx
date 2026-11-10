"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { selectClass } from "@/features/students/components/student-filters";

import { assignClassTeacher } from "../actions";

export function ClassTeacherPicker({ sectionId, current, teachers }: { sectionId: string; current: string | null; teachers: { id: string; full_name: string }[] }) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? "");
  const [pending, startTransition] = useTransition();
  const dirty = value !== (current ?? "");
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await assignClassTeacher({ sectionId, staffId: value || null });
          if (!r.ok) return void toast.error(r.error);
          toast.success(r.data.changed ? "Class teacher updated" : "No change");
          router.refresh();
        });
      }}
    >
      <label className="sr-only" htmlFor="class-teacher">Class teacher</label>
      <select id="class-teacher" className={`${selectClass} sm:w-64`} value={value} onChange={(e) => setValue(e.target.value)} disabled={pending}>
        <option value="">No class teacher</option>
        {teachers.map((t) => (
          <option key={t.id} value={t.id}>{t.full_name}</option>
        ))}
      </select>
      <Button type="submit" size="lg" variant="outline" className="h-9" disabled={!dirty || pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        Save
      </Button>
    </form>
  );
}
