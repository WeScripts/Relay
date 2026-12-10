import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

/** Builds a compact list of page numbers with `'...'` gaps for large page counts. */
function getPageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | '...')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (end < total - 1) pages.push('...');
  pages.push(total);
  return pages;
}

/**
 * Reusable pagination bar rendered above and below the Relay feed, providing
 * item range summary, page-size selector, numbered page nav, and Previous/Next controls.
 */
export function PaginationBar({
  page,
  totalPages,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const startItem = pageSize === 0 ? 1 : (page - 1) * pageSize + 1;
  const endItem = pageSize === 0 ? totalItems : Math.min(page * pageSize, totalItems);
  const pageNumbers = pageSize === 0 ? [] : getPageNumbers(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300">
      <div className="flex flex-wrap items-center gap-2">
        <span>
          Showing{' '}
          <strong className="font-semibold text-slate-900 dark:text-slate-100">{startItem}</strong>
          –
          <strong className="font-semibold text-slate-900 dark:text-slate-100">{endItem}</strong> of{' '}
          <strong className="font-semibold text-slate-900 dark:text-slate-100">{totalItems}</strong>
        </span>

        <select
          aria-label="Items per page"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value={20}>20 / page</option>
          <option value={50}>50 / page</option>
          <option value={100}>100 / page</option>
          <option value={0}>All</option>
        </select>
      </div>

      {pageSize !== 0 && totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
          <Button
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </Button>

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((num, idx) =>
              num === '...' ? (
                <span key={`gap-${idx}`} className="px-1.5 text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={num}
                  type="button"
                  onClick={() => onPageChange(num)}
                  aria-current={num === page ? 'page' : undefined}
                  className={`h-7 min-w-7 rounded-lg border px-2 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                    num === page
                      ? 'border-indigo-500 bg-indigo-600 text-white dark:bg-indigo-500'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {num}
                </button>
              )
            )}
          </div>

          <span className="px-1.5 font-mono text-[11px] tabular-nums sm:hidden">
            {page} / {totalPages}
          </span>

          <Button
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </nav>
      )}
    </div>
  );
}
