"use client";

export const TABLE_PAGE_SIZE = 10;

export default function TablePagination({ page, total, onPageChange, noun = "items" }: {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
  noun?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / TABLE_PAGE_SIZE));
  const current = Math.min(Math.max(page, 1), pages);
  const first = total ? (current - 1) * TABLE_PAGE_SIZE + 1 : 0;
  const last = Math.min(current * TABLE_PAGE_SIZE, total);
  const pageNumbers = Array.from({ length: pages }, (_, index) => index + 1)
    .filter(value => value === 1 || value === pages || Math.abs(value - current) <= 1);

  return <div className="table-pagination" aria-label={`${noun} pagination`}>
    <span>Showing <strong>{first}–{last}</strong> of <strong>{total}</strong> {noun}</span>
    <nav aria-label={`${noun} pages`}>
      <button type="button" disabled={current === 1} onClick={() => onPageChange(current - 1)} aria-label="Previous page">‹</button>
      {pageNumbers.map((value, index) => <span key={value} className="table-pagination-slot">
        {index > 0 && value - pageNumbers[index - 1] > 1 && <span className="table-pagination-ellipsis" aria-hidden="true">…</span>}
        <button type="button" className={value === current ? "active" : ""} aria-label={`Page ${value}`} aria-current={value === current ? "page" : undefined} onClick={() => onPageChange(value)}>{value}</button>
      </span>)}
      <button type="button" disabled={current === pages} onClick={() => onPageChange(current + 1)} aria-label="Next page">›</button>
    </nav>
  </div>;
}
