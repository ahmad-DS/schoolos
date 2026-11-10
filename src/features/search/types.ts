export type SearchKind = "student" | "staff" | "class" | "task";
export type SearchResult = { kind: SearchKind; id: string; title: string; subtitle: string | null; href: string };
export type SearchGroup = { kind: SearchKind; label: string; results: SearchResult[] };

export const GROUP_LABELS: Record<SearchKind, string> = { student: "Students", staff: "Staff", class: "Classes", task: "Tasks" };
