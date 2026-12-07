'use client';

import type { PaginationMeta } from '@/lib/types';

export function Pagination({
  meta,
  onPageChange
}: {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  if (meta.totalPages <= 1) {
    return null;
  }

  const pages: number[] = [];
  const start = Math.max(1, meta.page - 2);
  const end = Math.min(meta.totalPages, start + 4);
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }

  return (
    <div className="pagination">
      <span className="pagination-info">
        Page {meta.page} of {meta.totalPages} · {meta.total} records
      </span>
      <div className="pagination-actions">
        <button type="button" className="btn btn-soft" disabled={!meta.hasPrevious} onClick={() => onPageChange(meta.page - 1)}>
          Previous
        </button>
        {pages.map((page) => (
          <button
            type="button"
            key={page}
            className={`page-number${page === meta.page ? ' current' : ''}`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}
        <button type="button" className="btn btn-soft" disabled={!meta.hasNext} onClick={() => onPageChange(meta.page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
