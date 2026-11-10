import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

type PagePaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  /** Builds the href for a page number, e.g. (p) => `?page=${p}`. */
  hrefFor: (page: number) => string;
};

/** Compact "1–25 of 480 · Prev / Next" pagination for server-paginated lists. */
export function PagePagination({ page, pageSize, total, hrefFor }: PagePaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <span>
        {from}–{to} of {total}
      </span>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={page > 1 ? hrefFor(page - 1) : undefined}
              aria-disabled={page <= 1}
              className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href={page < pages ? hrefFor(page + 1) : undefined}
              aria-disabled={page >= pages}
              className={page >= pages ? "pointer-events-none opacity-50" : undefined}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
