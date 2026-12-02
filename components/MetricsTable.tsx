"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DatePicker from "./DatePicker";
import GlassSelect from "./GlassSelect";
import Pagination from "./Pagination";
import ColumnsMenu from "./ColumnsMenu";
import NewProjectDialog from "./NewProjectDialog";
import { saveValue, saveDate, createProject, setProjectMetrics } from "@/app/actions";
import { DEFAULT_SIZE, projectInput, sanitizeNumeric, type MetricOption, type Project, type Row } from "@/lib/validation";
import { COLUMNS, COL_KEYS, type Col, type ColKey } from "@/lib/columns";
import { BASE_PATH, slugify } from "@/lib/slug";

type Field = "previousWeek" | "currentWeek";
type Status = "idle" | "saving" | "saved" | "error";
type SaveResult = { ok: boolean; error?: string };
type SaveFn = (key: string, fn: () => Promise<SaveResult>) => void;
type Nav = {
  path?: string; // e.g. "/growthmetrics" or "/growthmetrics/my-project"
  page?: number;
  size?: number;
  q?: string;
  channel?: string;
  range?: string;
};

// Relative column widths (re-balanced automatically when columns are hidden)
const WEIGHT: Record<string, number> = {
  srNo: 5,
  channel: 15,
  metric: 20,
  previous: 13,
  current: 13,
  how: 26,
  range: 12,
};

function NumberCell({
  value,
  unit,
  label,
  onChange,
}: {
  value: string;
  unit: string;
  label: string;
  onChange: (v: string) => void;
}) {
  const left = unit === "₹";
  const right = unit !== "" && !left;
  return (
    <div className="num-field">
      {left && <span className="unit unit-left">{unit}</span>}
      <input
        className={`glass-input${left ? " has-left" : ""}${right ? " has-right" : ""}`}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(sanitizeNumeric(e.target.value))}
        aria-label={label}
      />
      {right && <span className="unit unit-right">{unit}</span>}
    </div>
  );
}

/** The table. It is re-mounted (via `key`) whenever the server sends new rows. */
function DataGrid({
  initialRows,
  project,
  cols,
  save,
  selected,
  onToggle,
  onToggleAll,
}: {
  initialRows: Row[];
  project: Project;
  cols: Col[];
  save: SaveFn;
  selected: Set<number>;
  onToggle: (id: number) => void;
  onToggleAll: (ids: number[], checked: boolean) => void;
}) {
  const [rows, setRows] = useState(initialRows);
  const [prevDate, setPrevDate] = useState(project.previousDate);
  const [currDate, setCurrDate] = useState(project.currentDate);

  function onCell(row: Row, field: Field, value: string) {
    setRows((rs) => rs.map((x) => (x.id === row.id ? { ...x, [field]: value } : x)));
    save(`${row.id}:${field}`, () =>
      saveValue({ projectId: project.id, metricId: row.id, field, value })
    );
  }

  function onDate(which: "previous" | "current", value: string) {
    if (which === "previous") setPrevDate(value);
    else setCurrDate(value);
    save(`date:${which}`, () => saveDate({ projectId: project.id, which, value }));
  }

  const ids = rows.map((r) => r.id);
  const checkedCount = ids.filter((id) => selected.has(id)).length;
  const allChecked = ids.length > 0 && checkedCount === ids.length;

  // Columns share the width in proportion (no fixed px) so the table always fits the card.
  const totalWeight = cols.reduce((s, c) => s + (WEIGHT[c.key] ?? 12), 0);
  const pct = (k: ColKey) => `${(((WEIGHT[k] ?? 12) / totalWeight) * 94).toFixed(2)}%`;
  const minWidth = Math.max(640, 44 + cols.length * 140);

  function cellClass(key: ColKey) {
    switch (key) {
      case "srNo": return "num";
      case "metric": return "metric";
      case "previous":
      case "current": return "edit";
      case "how": return "how";
      case "range": return "range";
      default: return undefined;
    }
  }

  function renderCell(key: ColKey, r: Row) {
    switch (key) {
      case "srNo": return r.srNo;
      case "channel": return <span className="chip" title={r.channel}>{r.channel}</span>;
      case "metric": return <div className="clamp" title={r.metric}>{r.metric}</div>;
      case "previous":
        return (
          <NumberCell
            value={r.previousWeek}
            unit={r.unit}
            label={`${r.metric} previous week`}
            onChange={(v) => onCell(r, "previousWeek", v)}
          />
        );
      case "current":
        return (
          <NumberCell
            value={r.currentWeek}
            unit={r.unit}
            label={`${r.metric} current week`}
            onChange={(v) => onCell(r, "currentWeek", v)}
          />
        );
      case "how": return <div className="clamp" title={r.howToCalculate}>{r.howToCalculate}</div>;
      case "range": return <div className="clamp" title={r.healthyRange}>{r.healthyRange}</div>;
    }
  }

  return (
    <>
    {/* ---- date strip (under the toolbar): date / week / range ---- */}
    <div className="date-strip">
      <div className="ds-item">
        <span className="cap">Previous week date</span>
        <DatePicker label="Previous week date" value={prevDate} onChange={(v) => onDate("previous", v)} />
      </div>
      <div className="ds-item">
        <span className="cap">Current week date</span>
        <DatePicker label="Current week date" value={currDate} onChange={(v) => onDate("current", v)} />
      </div>
    </div>

    <div className="table-wrap">
      <table className="grid" style={{ minWidth }}>
        <colgroup>
          <col style={{ width: 44 }} />
          {cols.map((c) => (
            <col key={c.key} style={{ width: pct(c.key) }} />
          ))}
        </colgroup>
        <thead>
          <tr className="colhead">
            <th className="selcol">
              <input
                type="checkbox"
                className="chk"
                aria-label="Select all rows on this page"
                checked={allChecked}
                ref={(el) => {
                  if (el) el.indeterminate = checkedCount > 0 && !allChecked;
                }}
                onChange={(e) => onToggleAll(ids, e.target.checked)}
              />
            </th>
            {cols.map((c) => (
              <th key={c.key} className={c.edit ? "edit" : undefined}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={cols.length + 1} className="empty">
                No metrics match your filters.
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id} className={selected.has(r.id) ? "sel" : undefined}>
                <td className="selcol">
                  <input
                    type="checkbox"
                    className="chk"
                    aria-label={`Select ${r.metric}`}
                    checked={selected.has(r.id)}
                    onChange={() => onToggle(r.id)}
                  />
                </td>
                {cols.map((c) => (
                  <td key={c.key} className={cellClass(c.key)} data-col={c.key} data-label={c.label}>
                    {renderCell(c.key, r)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}

export default function MetricsTable({
  projects,
  project,
  rows,
  page,
  size,
  total,
  totalPages,
  q,
  channel,
  range,
  channels,
  allMetrics,
}: {
  projects: Project[];
  project: Project;
  rows: Row[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
  q: string;
  channel: string;
  range: string;
  channels: string[];
  allMetrics: MetricOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [status, setStatus] = useState<Status>("idle");
  const [errMsg, setErrMsg] = useState("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const [adding, setAdding] = useState(false);

  // search (debounced), column visibility (remembered), row selection
  const [qInput, setQInput] = useState(q);
  const qTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [visible, setVisible] = useState<ColKey[]>([...COL_KEYS]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  // Column choice is remembered per project (chosen when the project is created,
  // and still editable from the columns button in the toolbar).
  const colStoreKey = `h2s-columns:${project.id}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(colStoreKey) ?? localStorage.getItem("h2s-columns");
      const arr: unknown = raw ? JSON.parse(raw) : null;
      const ok = Array.isArray(arr) ? COL_KEYS.filter((k) => arr.includes(k)) : [];
      setVisible(ok.length ? ok : [...COL_KEYS]);
    } catch {
      setVisible([...COL_KEYS]);
    }
  }, [colStoreKey]);

  function toggleCol(k: ColKey) {
    const next = visible.includes(k)
      ? visible.filter((x) => x !== k)
      : COL_KEYS.filter((x) => x === k || visible.includes(x));
    if (next.length === 0) return;
    setVisible(next);
    try {
      localStorage.setItem(colStoreKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  function toggleRow(id: number) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function toggleAll(ids: number[], checked: boolean) {
    setSelected((s) => {
      const n = new Set(s);
      ids.forEach((id) => (checked ? n.add(id) : n.delete(id)));
      return n;
    });
  }

  const cols = COLUMNS.filter((c) => visible.includes(c.key));

  // ---- clean URLs:  /growthmetrics   or   /growthmetrics/<project-name>?page=2 ----
  const pathFor = (p: { id: number; name: string }) =>
    p.id === projects[0].id ? BASE_PATH : `${BASE_PATH}/${slugify(p.name, p.id)}`;

  function go(next: Nav) {
    const path = next.path ?? pathFor(project);
    const np = next.page ?? page;
    const ns = next.size ?? size;
    const nq = next.q ?? q;
    const nch = next.channel ?? channel;
    const nr = next.range ?? range;

    const sp = new URLSearchParams();
    if (np > 1) sp.set("page", String(np));
    if (ns !== DEFAULT_SIZE) sp.set("size", String(ns));
    if (nq) sp.set("q", nq);
    if (nch) sp.set("channel", nch);
    if (nr && nr !== "all") sp.set("range", nr);

    const qsStr = sp.toString();
    startTransition(() => router.push(qsStr ? `${path}?${qsStr}` : path, { scroll: false }));
  }

  function onSearch(v: string) {
    setQInput(v);
    clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => go({ q: v.trim(), page: 1 }), 400);
  }

  const hasFilters = q !== "" || channel !== "" || range !== "all" || qInput !== "";
  function resetFilters() {
    clearTimeout(qTimer.current);
    setQInput("");
    go({ q: "", channel: "", range: "all", page: 1 });
  }

  // ---- debounced autosave ----
  const save: SaveFn = (key, fn) => {
    clearTimeout(timers.current[key]);
    setStatus("saving");
    timers.current[key] = setTimeout(async () => {
      try {
        const r = await fn();
        if (!r.ok) {
          setErrMsg(r.error ?? "Save failed");
          setStatus("error");
        } else {
          setStatus("saved");
        }
      } catch {
        setErrMsg("Save failed");
        setStatus("error");
      }
    }, 600);
  };

  /** Called by the "New project" dialog. Returns an error message, or null on success. */
  async function addProject(name: string, ids: number[]): Promise<string | null> {
    const p = projectInput.safeParse({ name });
    if (!p.success) return p.error.issues[0]?.message ?? "Invalid name";
    const res = await createProject({ name: p.data.name });
    if (!res.ok) return res.error;

    const sel = await setProjectMetrics({ projectId: res.id, ids });
    if (!sel.ok) return sel.error;

    setAdding(false);
    clearTimeout(qTimer.current);
    setQInput("");
    go({ path: `${BASE_PATH}/${res.slug}`, page: 1, q: "", channel: "", range: "all" });
    return null;
  }

  const statusText =
    status === "saving" ? "Saving…" : status === "saved" ? "All changes saved" : status === "error" ? errMsg : "";

  const gridKey = `${project.id}-${page}-${size}-${channel}-${range}-${q}`;

  return (
    <div className="mt-root" style={{ opacity: pending ? 0.6 : 1, transition: "opacity .2s" }}>
      {adding && (
        <NewProjectDialog metrics={allMetrics} onClose={() => setAdding(false)} onCreate={addProject} />
      )}
      <header className="head">
        <div>
          <h1 className="title">Growth Metrics – Weekly Review</h1>
          <p className={`status${status === "error" ? " bad" : ""}`}>{statusText}</p>
        </div>

        <div className="proj">
          <span className="cap">Project</span>
          <div className="proj-select">
            <GlassSelect
              label="Select project"
              value={String(project.id)}
              onChange={(v) => {
                const p = projects.find((x) => String(x.id) === v);
                if (p) go({ path: pathFor(p), page: 1 });
              }}
              options={projects.map((p) => ({ value: String(p.id), label: p.name }))}
            />
          </div>
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            + New project
          </button>
        </div>
      </header>

      <div className="glass card">
        {/* ---- toolbar ---- */}
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="tb-select">
              <GlassSelect
                label="Filter by channel"
                value={channel}
                onChange={(v) => go({ channel: v, page: 1 })}
                options={[{ value: "", label: "All" }, ...channels.map((c) => ({ value: c, label: c }))]}
              />
            </div>
            <div className="search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.3-4.3" />
              </svg>
              <input
                className="glass-input search-input"
                placeholder="Search metric, channel or formula"
                value={qInput}
                maxLength={60}
                onChange={(e) => onSearch(e.target.value)}
                aria-label="Search metrics"
              />
            </div>
            {hasFilters && (
              <button type="button" className="btn" onClick={resetFilters}>Reset</button>
            )}
          </div>

          <div className="toolbar-right">
            <ColumnsMenu columns={COLUMNS} visible={visible} onToggle={toggleCol} />
          </div>
        </div>

        <DataGrid
          key={gridKey}
          initialRows={rows}
          project={project}
          cols={cols}
          save={save}
          selected={selected}
          onToggle={toggleRow}
          onToggleAll={toggleAll}
        />

        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          size={size}
          selectedCount={selected.size}
          onClearSelected={() => setSelected(new Set())}
          onPage={(p) => go({ page: p })}
          onSize={(s) => go({ size: s, page: 1 })}
        />
      </div>
    </div>
  );
}
