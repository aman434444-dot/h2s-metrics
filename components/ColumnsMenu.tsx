"use client";
import { useEffect, useRef, useState } from "react";
import type { Col, ColKey } from "@/lib/columns";

export default function ColumnsMenu({
  columns,
  visible,
  onToggle,
}: {
  columns: Col[];
  visible: ColKey[];
  onToggle: (k: ColKey) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="cmenu" ref={ref}>
      <button
        type="button"
        className="btn icon-btn"
        aria-label="Show or hide columns"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M9 4v16M15 4v16" />
        </svg>
      </button>

      {open && (
        <div className="menu-pop" role="menu">
          <div className="menu-title">Columns</div>
          {columns.map((c) => {
            const checked = visible.includes(c.key);
            return (
              <label key={c.key} className="menu-item">
                <input
                  type="checkbox"
                  className="chk"
                  checked={checked}
                  disabled={checked && visible.length === 1}
                  onChange={() => onToggle(c.key)}
                />
                <span>{c.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
