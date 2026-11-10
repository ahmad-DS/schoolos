"use server";

import { z } from "zod";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { track } from "@/lib/analytics/track";
import { formatDate } from "@/lib/domain/dates";
import { searchTerms } from "@/lib/domain/search";
import { can, rolesFor, type Permission } from "@/lib/rbac/permissions";

import { GROUP_LABELS, type SearchGroup, type SearchKind } from "./types";

const HREF: Record<SearchKind, (id: string) => string> = {
  student: (id) => `/students/${id}`,
  staff: (id) => `/staff?id=${id}`,
  class: (id) => `/classes/${id}`,
  task: (id) => `/tasks?task=${id}`,
};
/** A group is shown only if the role can open its destination. */
const NEEDS: Record<SearchKind, Permission> = {
  student: "students:view",
  staff: "staff:view",
  class: "classes:view",
  task: "tasks:view",
};
const ORDER: SearchKind[] = ["student", "class", "staff", "task"];

/**
 * Global search. Tenant scope comes from the session (RLS + app.current_school_id);
 * role scope from RLS and the permission filter below. Not cached.
 */
export const globalSearch = createAction({
  label: "search",
  roles: rolesFor("search:use"),
  schema: z.object({ q: z.string().max(80, "Search is limited to 80 characters.") }),
  handler: async ({ q }, { supabase, session }) => {
    const terms = searchTerms(q);
    if (terms.length === 0 || terms.join("").length < 2) return ok({ groups: [] as SearchGroup[] });

    const { data, error } = await supabase.rpc("global_search", { p_q: terms.join(" "), p_limit: 5 });
    if (error) return fail(dbErrorMessage(error, "search"));

    const groups: SearchGroup[] = ORDER.filter((k) => can(session.role, NEEDS[k]))
      .map((kind) => ({
        kind,
        label: GROUP_LABELS[kind],
        results: (data ?? [])
          .filter((r) => r.kind === kind)
          .map((r) => ({
            kind,
            id: r.id,
            title: r.title,
            subtitle: r.subtitle?.replace(/\d{4}-\d{2}-\d{2}/g, (d) => formatDate(d)).replace("in_progress", "in progress") ?? null,
            href: HREF[kind](r.id),
          })),
      }))
      .filter((g) => g.results.length > 0);

    const students = groups.find((g) => g.kind === "student")?.results.length ?? 0;
    await track(supabase, session, "student_search", { role: session.role, source: "global", terms: terms.length, results: students });
    return ok({ groups });
  },
});
