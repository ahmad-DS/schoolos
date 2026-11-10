/** Normalise a free-text query into lower-case terms (max 6, each ≤ 40 chars). */
export function searchTerms(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}@.+\-\s]/gu, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^\+?91(?=\d{10}$)/, "").slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);
}

/** Escape a term for a PostgREST ILIKE pattern. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_,()]/g, (c) => `\\${c}`);
}
