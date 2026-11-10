/** "6A" for numbered classes, "LKG A" for pre-primary. */
export function sectionLabel(className: string | null | undefined, gradeLevel: number | null | undefined, sectionName: string | null | undefined): string {
  if (!className) return "No section";
  if (!sectionName) return gradeLevel !== null && gradeLevel !== undefined && gradeLevel < 1 ? className : `Class ${className}`;
  return gradeLevel !== null && gradeLevel !== undefined && gradeLevel < 1 ? `${className} ${sectionName}` : `${className}${sectionName}`;
}

export function classLabel(className: string, gradeLevel: number): string {
  return gradeLevel < 1 ? className : `Class ${className}`;
}

export function compareSections(
  a: { class_order: number | null; section_name: string | null },
  b: { class_order: number | null; section_name: string | null },
): number {
  return (a.class_order ?? 0) - (b.class_order ?? 0) || (a.section_name ?? "").localeCompare(b.section_name ?? "");
}
