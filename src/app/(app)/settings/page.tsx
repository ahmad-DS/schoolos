import type { Metadata } from "next";

import { ActionForm } from "@/components/forms/action-form";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { updateSchool } from "@/features/school/actions";
import { getSettings } from "@/features/school/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/domain/dates";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Settings" };

const FIELDS = [
  ["name", "School name"],
  ["board", "Board"],
  ["address", "Address"],
  ["city", "City"],
  ["state", "State"],
  ["pincode", "PIN code"],
  ["phone", "Phone"],
  ["email", "Email"],
] as const;

export default async function SettingsPage() {
  const session = await requireRole(...rolesFor("settings:view"));
  const { school, years, templates } = await getSettings(session);

  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="Settings" description="School profile and preferences." />
      <section aria-labelledby="school-heading" className="rounded-lg border bg-card p-4">
        <h2 id="school-heading" className="mb-3 text-sm font-semibold">School details</h2>
        <ActionForm action={updateSchool} success="School details saved" submit="Save details" reset={false}>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([key, label]) => (
              <label key={key} className={key === "name" || key === "address" ? "space-y-1 text-sm sm:col-span-2" : "space-y-1 text-sm"}>
                <span>{label}</span>
                <Input name={key} defaultValue={school[key] ?? ""} />
              </label>
            ))}
          </div>
        </ActionForm>
      </section>
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Academic years</h2>
        <ul className="space-y-1 text-sm">
          {years.map((y) => (
            <li key={y.id}>
              <span className="font-medium">{y.name}</span> · {formatDate(y.starts_on)} to {formatDate(y.ends_on)}
              {y.is_current ? " · current" : ""}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Message templates</h2>
        <ul className="space-y-2 text-sm">
          {templates.map((t) => (
            <li key={t.id}>
              <p className="font-medium">{t.name}</p>
              <p className="text-muted-foreground">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
