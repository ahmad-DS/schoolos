"use client";

import { BookOpen, ListChecks, Loader2, Search, SearchX, UserRound, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { globalSearch } from "@/features/search/actions";
import type { SearchGroup, SearchKind } from "@/features/search/types";
import { cn } from "@/lib/utils";

const ICON: Record<SearchKind, typeof UsersRound> = { student: UsersRound, staff: UserRound, class: BookOpen, task: ListChecks };

/**
 * Command-palette search. "/" focuses it from anywhere; ↑/↓ move, Enter opens,
 * Esc closes. Results are tenant- and role-scoped on the server.
 */
export function GlobalSearch() {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [active, setActive] = useState(0);

  const flat = useMemo(() => groups.flatMap((g) => g.results), [groups]);
  const query = q.trim();

  // "/" to focus (ignored while typing in another field).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    function onPointerDown(event: PointerEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  // Debounced server search; stale responses are discarded.
  useEffect(() => {
    if (query.length < 2) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      const result = await globalSearch({ q: query });
      if (id !== requestId.current) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error);
        setGroups([]);
        return;
      }
      setError(null);
      setGroups(result.data.groups);
      setActive(0);
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    setGroups([]);
    inputRef.current?.blur();
    router.push(href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (flat.length ? (i + 1) % flat.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = flat[active];
      if (target) go(target.href);
    } else if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const showPanel = open && query.length >= 2;
  const activeId = flat[active] ? `${listId}-${flat[active]!.kind}-${flat[active]!.id}` : undefined;
  let index = -1;

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <div className="relative" role="search">
        {loading ? (
          <Loader2 className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
        ) : (
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        )}
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search students, staff, classes"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={showPanel ? activeId : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            if (e.target.value.trim().length < 2) {
              setGroups([]);
              setError(null);
            }
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search students, staff, classes..."
          className="h-9 w-full rounded-md border bg-muted/50 pr-9 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/30"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2 hidden h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded border bg-background px-1 font-mono text-[11px] text-muted-foreground sm:inline-flex">
          /
        </kbd>
      </div>

      {showPanel ? (
        <div className="fixed inset-x-2 top-14 z-50 mt-1 max-h-[70dvh] overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg sm:absolute sm:inset-x-0 sm:top-full">
          <div id={listId} role="listbox" aria-label="Search results">
            {error ? (
              <p className="px-3 py-6 text-center text-sm text-danger">{error}</p>
            ) : loading && flat.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Searching…</p>
            ) : flat.length === 0 ? (
              <div className="flex flex-col items-center gap-1 px-3 py-6 text-center">
                <SearchX className="size-5 text-muted-foreground" aria-hidden />
                <p className="text-sm">No matches for “{query}”</p>
                <p className="text-xs text-muted-foreground">Try a name, admission number or phone number.</p>
              </div>
            ) : (
              groups.map((g) => {
                const Icon = ICON[g.kind];
                return (
                  <div key={g.kind} role="group" aria-label={g.label} className="py-1">
                    <p className="px-2 pt-1 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g.label}</p>
                    {g.results.map((r) => {
                      index++;
                      const i = index;
                      return (
                        <div
                          key={r.id}
                          id={`${listId}-${r.kind}-${r.id}`}
                          role="option"
                          aria-selected={i === active}
                          onPointerEnter={() => setActive(i)}
                          onClick={() => go(r.href)}
                          className={cn("flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm", i === active && "bg-accent text-accent-foreground")}
                        >
                          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{r.title}</span>
                            {r.subtitle ? <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span> : null}
                          </span>
                          {i === active ? <kbd className="hidden text-[11px] text-muted-foreground sm:inline">↵</kbd> : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
