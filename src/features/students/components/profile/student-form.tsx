"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { updateStudent } from "../../actions";
import { studentUpdateSchema, type StudentUpdateInput } from "../../schemas";

export type EditableStudent = {
  id: string;
  first_name: string;
  last_name: string;
  gender: "male" | "female" | "other" | null;
  date_of_birth: string | null;
  roll_no: number | null;
  blood_group: string | null;
  address: string | null;
  city: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  notes: string | null;
};

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
const fieldBox = "h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-danger";

/** Student edit form (Admin / Principal). Highlights `focus` fields when opened from "Complete profile". */
export function StudentForm({
  student,
  highlight = [],
  onDone,
  onCancel,
  layout = "grid",
}: {
  student: EditableStudent;
  highlight?: string[];
  onDone?: () => void;
  onCancel?: () => void;
  layout?: "grid" | "stack";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<StudentUpdateInput>({
    resolver: zodResolver(studentUpdateSchema),
    defaultValues: {
      id: student.id,
      first_name: student.first_name,
      last_name: student.last_name,
      gender: student.gender,
      date_of_birth: student.date_of_birth ?? "",
      roll_no: student.roll_no ?? "",
      blood_group: (student.blood_group ?? "") as StudentUpdateInput["blood_group"],
      address: student.address ?? "",
      city: student.city ?? "",
      emergency_contact_name: student.emergency_contact_name ?? "",
      emergency_contact_phone: student.emergency_contact_phone ?? "",
      emergency_contact_relation: student.emergency_contact_relation ?? "",
      notes: student.notes ?? "",
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await updateStudent(values);
      if (!result.ok) {
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          form.setError(field as keyof StudentUpdateInput, { message });
        }
        form.setError("root", { message: result.error });
        return;
      }
      toast.success(result.data.changed.length ? "Student updated" : "No changes to save");
      router.refresh();
      onDone?.();
    }),
  );

  const field = (name: keyof StudentUpdateInput, label: string, input: React.ReactNode, wide = false) => (
    <div className={cn("space-y-1", wide && layout === "grid" && "sm:col-span-2")}>
      <Label htmlFor={`f-${name}`} className={cn(highlight.includes(name) && "text-warning")}>
        {label}
        {highlight.includes(name) ? <span className="ml-1 text-xs font-normal">(missing)</span> : null}
      </Label>
      {input}
      {errors[name] ? <p className="text-xs text-danger">{String(errors[name]?.message)}</p> : null}
    </div>
  );
  const reg = (name: keyof StudentUpdateInput) => ({
    id: `f-${name}`,
    "aria-invalid": !!errors[name],
    ...form.register(name),
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {errors.root ? (
        <Alert variant="danger">
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className={cn("grid gap-3", layout === "grid" && "sm:grid-cols-2")}>
        {field("first_name", "First name", <Input {...reg("first_name")} autoComplete="off" />)}
        {field("last_name", "Last name", <Input {...reg("last_name")} autoComplete="off" />)}
        {field(
          "gender",
          "Gender",
          <select {...reg("gender")} className={fieldBox} onChange={(e) => form.setValue("gender", (e.target.value || null) as StudentUpdateInput["gender"], { shouldDirty: true })}>
            <option value="">Not set</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>,
        )}
        {field("date_of_birth", "Date of birth", <Input type="date" {...reg("date_of_birth")} />)}
        {field("roll_no", "Roll No.", <Input inputMode="numeric" {...reg("roll_no")} />)}
        {field(
          "blood_group",
          "Blood group",
          <select {...reg("blood_group")} className={fieldBox}>
            <option value="">Not set</option>
            {BLOOD.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>,
        )}
        {field("address", "Address", <Input {...reg("address")} />, true)}
        {field("city", "City", <Input {...reg("city")} />)}
        <div className="hidden sm:block" />
        {field("emergency_contact_name", "Emergency contact name", <Input {...reg("emergency_contact_name")} />)}
        {field("emergency_contact_phone", "Emergency contact phone", <Input inputMode="tel" placeholder="98765 43210" {...reg("emergency_contact_phone")} />)}
        {field("emergency_contact_relation", "Relation", <Input placeholder="Uncle, neighbour…" {...reg("emergency_contact_relation")} />)}
        {field("notes", "Notes (staff only)", <textarea rows={3} className={cn(fieldBox, "h-auto py-2")} {...reg("notes")} />, true)}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
