import { ActionForm } from "@/components/forms/action-form";
import { Input } from "@/components/ui/input";
import { selectClass } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

import { sendMessage, sendParentMessage } from "../actions";

type Option = { id: string; name: string };

/** Parents write to the school about one of their children. */
export function ParentComposer({ options }: { options: Option[] }) {
  return (
    <details className="rounded-lg border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Message the school</summary>
      <ActionForm action={sendParentMessage} success="Message sent" submit="Send message" className="mt-3 space-y-3">
        <label className="block space-y-1 text-sm">
          <span className="block">About</span>
          <select name="studentId" className={selectClass}>
            {options.map((k) => (
              <option key={k.id} value={k.id}>{k.name}</option>
            ))}
          </select>
        </label>
        <Textarea name="body" required maxLength={2000} rows={3} aria-label="Message" placeholder="Write your message" />
      </ActionForm>
    </details>
  );
}

/** Staff write to parents: one student, a section, or (office only) everyone. */
export function StaffComposer({ sections, student, canMessageSchool }: { sections: Option[]; student: Option | null; canMessageSchool: boolean }) {
  return (
    <details className="rounded-lg border bg-card p-4" open={!!student}>
      <summary className="cursor-pointer text-sm font-semibold">New message to parents</summary>
      <ActionForm
        key={student?.id ?? "all"}
        action={sendMessage}
        success="Message sent"
        submit="Send message"
        className="mt-3 space-y-3"
        confirm={{ when: { field: "to", equals: "school" }, title: "Message every parent?", description: "This goes to all parents in the school and can't be recalled." }}
      >
        <label className="block space-y-1 text-sm">
          <span className="block">To</span>
          <select name="to" className={selectClass} required defaultValue={student ? `student:${student.id}` : ""}>
            <option value="" disabled>Choose recipients</option>
            {student ? <option value={`student:${student.id}`}>Parents of {student.name}</option> : null}
            {canMessageSchool ? <option value="school">Every parent in the school</option> : null}
            {sections.map((s) => (
              <option key={s.id} value={`section:${s.id}`}>Parents of {s.name}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span>Subject (optional)</span>
          <Input name="subject" maxLength={120} />
        </label>
        <Textarea name="body" required maxLength={2000} rows={4} aria-label="Message" placeholder="Write your message" />
      </ActionForm>
    </details>
  );
}
