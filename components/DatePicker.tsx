"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Value format (stored as a string):
 *   ""                          -> nothing selected
 *   "2026-11-17"                -> one date   (single click)
 *   "2026-11-16/2026-11-22"     -> whole week (double click), Monday to Sunday
 */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const show = (s: string) => {
  const [y, m, d] = s.split("-");
  return `${d}-${m}-${y}`;
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function weekOf(d: Date) {
  const start = addDays(d, -((d.getDay() + 6) % 7)); // Monday
  return { start: iso(start), end: iso(addDays(start, 6)) };
}

function split(v: string) {
  const [a, b] = v.split("/");
  return a ? { start: a, end: b || a } : null;
}

const POP_W = 300;
const POP_H = 420;

export default function DatePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const sel = split(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const d = sel ? parse(sel.start) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [pending, setPending] = useState<{ start: string; end: string } | null>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0 });

  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drag = useRef<string | null>(null); // anchor date while the mouse is held down
  const pendingRef = useRef<{ start: string; end: string } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => () => clearTimeout(timer.current), []);

  function setPend(v: { start: string; end: string } | null) {
    pendingRef.current = v;
    setPending(v);
  }

  // releasing the mouse after dragging over several days = pick that range
  useEffect(() => {
    if (!open) return;
    const up = () => {
      const anchor = drag.current;
      drag.current = null;
      const p = pendingRef.current;
      if (anchor && p && p.start !== p.end) commit(p.start, p.end);
    };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function toggle() {
    if (open) return setOpen(false);
    const r = btnRef.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - POP_W - 8));
    // open upwards when there is no room below (the strip sits at the bottom of the card)
    if (r.bottom + POP_H > window.innerHeight && r.top > POP_H) {
      setPos({ left, bottom: window.innerHeight - r.top + 8 });
    } else {
      setPos({ left, top: r.bottom + 8 });
    }
    const d = sel ? parse(sel.start) : new Date();
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
    setPend(null);
    setOpen(true);
  }

  function commit(start: string, end: string) {
    clearTimeout(timer.current);
    drag.current = null;
    onChangeRef.current(start === end ? start : `${start}/${end}`);
    setPend(null);
    setOpen(false);
  }

  // single click = that date. Waits a moment so a double click can turn it into a week.
  function onDay(d: Date, shift: boolean) {
    const s = iso(d);
    // Shift + click = range from the selected date to this one
    const base = sel?.start;
    if (shift && base) {
      const a = base <= s ? base : s;
      const b = base <= s ? s : base;
      return commit(a, b);
    }
    setPend({ start: s, end: s });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(s, s), 260);
  }
  function onDayDouble(d: Date) {
    const w = weekOf(d);
    setPend(w);
    commit(w.start, w.end);
  }

  // 6 weeks, Monday first
  const first = view;
  const gridStart = addDays(first, -((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const todayIso = iso(new Date());
  const active = pending ?? sel;

  const text = sel ? (sel.start === sel.end ? show(sel.start) : `${show(sel.start)} – ${show(sel.end)}`) : "dd-mm-yyyy";

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="glass-input date-btn"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className={sel ? undefined : "muted"}>{text}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div ref={popRef} className="cal" role="dialog" aria-label={label} style={pos}>
            <div className="cal-head">
              <span className="cal-title">
                {MONTHS[view.getMonth()]} {view.getFullYear()}
              </span>
              <span className="cal-nav">
                <button type="button" className="cal-btn" aria-label="Previous month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}>‹</button>
                <button type="button" className="cal-btn" aria-label="Next month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}>›</button>
              </span>
            </div>

            <div className="cal-grid">
              {DOW.map((d) => (
                <span key={d} className="cal-dow">{d}</span>
              ))}
              {days.map((d) => {
                const s = iso(d);
                const isEnd = !!active && (s === active.start || s === active.end);
                const inRange = !!active && s >= active.start && s <= active.end;
                const cls = [
                  "cal-day",
                  s === todayIso ? "today" : "",
                  d.getMonth() !== view.getMonth() ? "out" : "",
                  inRange && !isEnd ? "in-range" : "",
                  isEnd ? "sel" : "",
                ].filter(Boolean).join(" ");
                return (
                  <button
                    key={s}
                    type="button"
                    className={cls}
                    onMouseDown={(e) => {
                      if (e.button !== 0 || e.shiftKey) return;
                      drag.current = s;
                      setPend({ start: s, end: s });
                    }}
                    onMouseEnter={() => {
                      const a = drag.current;
                      if (a) setPend(a <= s ? { start: a, end: s } : { start: s, end: a });
                    }}
                    onClick={(e) => onDay(d, e.shiftKey)}
                    onDoubleClick={() => onDayDouble(d)}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <p className="cal-tip">Click: date · Double-click: week · Drag or Shift+click: range</p>

            <div className="cal-foot">
              <button type="button" className="link-btn" onClick={() => commit("", "")}>Clear</button>
              <button type="button" className="link-btn" onClick={() => commit(todayIso, todayIso)}>Today</button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
