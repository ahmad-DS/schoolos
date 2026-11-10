"use client";

import { PencilLine } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";

import { StudentForm, type EditableStudent } from "./student-form";

/** Opens the edit drawer with the missing fields highlighted. */
export function CompleteProfileButton({ student, highlight }: { student: EditableStudent; highlight: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <PencilLine aria-hidden /> Complete profile
      </Button>
      <Drawer open={open} onOpenChange={setOpen} title="Complete profile" description="Fill in the missing details. Photo, parents and documents are managed on their tabs.">
        <div className="pb-4">
          <StudentForm student={student} highlight={highlight} layout="stack" onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </div>
      </Drawer>
    </>
  );
}
