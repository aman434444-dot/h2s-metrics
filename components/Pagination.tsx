"use client";
import GlassSelect from "./GlassSelect";
import { PAGE_SIZES } from "@/lib/validation";

export default function Pagination({
  page,
  totalPages,
  total,
  size,
  selectedCount,
  onClearSelected,
  onPage,
  onSize,
}: {
  page: number;
  totalPages: number;
  total: number;
  size: number;
  selectedCount: number;
  onClearSelected: () => void;
  onPage: (p: number) => void;
  onSize: (s: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(page * size, total);

  return (
    <div className="foot">
      <div className="foot-info">
        {from}–{to} of {total}
        {selectedCount > 0 && (
          <>
            {" · "}
            <b>{selectedCount}</b> selected{" "}
            <button type="button" className="link-btn" onClick={onClearSelected}>Clear</button>
          </>
        )}
      </div>

      <div className="foot-right">
        <span>Rows per page</span>
        <div className="foot-sel">
          <GlassSelect
            up
            label="Rows per page"
            value={String(size)}
            onChange={(v) => onSize(Number(v))}
            options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))}
          />
        </div>
        <div className="foot-nav">
          <button type="button" className="nav-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            ‹
          </button>
          <span className="foot-page">{page} / {totalPages}</span>
          <button type="button" className="nav-btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
