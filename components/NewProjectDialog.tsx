"use client";
import { useEffect, useMemo, useState } from "react";
import type { MetricOption } from "@/lib/validation";

function GroupCheck({ checked, some, onChange }: { checked: boolean; some: boolean; onChange: () => void }) {
  return (
    <input
      type="checkbox"
      className="chk"
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = some && !checked;
      }}
      onChange={onChange}
    />
  );
}

export default function NewProjectDialog({
  metrics,
  onClose,
  onCreate,
}: {
  metrics: MetricOption[];
  onClose: () => void;
  /** Resolves to an error message, or null when the project was created. */
  onCreate: (name: string, ids: number[]) => Promise<string | null>;
}) {
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(metrics.map((m) => m.id)));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  // group by channel, keeping the original order
  const groups = useMemo(() => {
    const map = new Map<string, MetricOption[]>();
    for (const m of metrics) map.set(m.channel, [...(map.get(m.channel) ?? []), m]);
    return [...map.entries()];
  }, [metrics]);

  function toggle(id: number) {
    setChosen((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
    setErr("");
  }
  function toggleGroup(items: MetricOption[]) {
    setChosen((cur) => {
      const n = new Set(cur);
      const all = items.every((m) => n.has(m.id));
      items.forEach((m) => (all ? n.delete(m.id) : n.add(m.id)));
      return n;
    });
    setErr("");
  }

  async function submit() {
    if (busy) return;
    if (chosen.size === 0) return setErr("Select at least one metric");
    setBusy(true);
    setErr("");
    const e = await onCreate(name, metrics.filter((m) => chosen.has(m.id)).map((m) => m.id));
    if (e) {
      setErr(e);
      setBusy(false);
    }
    // on success the parent closes the dialog
  }

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal modal-wide" role="dialog" aria-modal="true" aria-label="New project">
        <h2 className="modal-title">New project</h2>

        <label className="cap" htmlFor="np-name">Project name</label>
        <input
          id="np-name"
          className="glass-input"
          placeholder="e.g. Client A – December"
          value={name}
          maxLength={60}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setErr("");
          }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />

        <div className="modal-sec">
          <span className="cap" style={{ margin: 0 }}>
            Metrics for this project · <b className="modal-count">{chosen.size}</b> of {metrics.length} selected
          </span>
          <span className="modal-presets">
            <button type="button" className="link-btn" onClick={() => setChosen(new Set(metrics.map((m) => m.id)))}>Select all</button>
            <button type="button" className="link-btn" onClick={() => setChosen(new Set())}>Clear</button>
          </span>
        </div>

        <div className="modal-list">
          {groups.map(([channel, items]) => {
            const n = items.filter((m) => chosen.has(m.id)).length;
            return (
              <div key={channel} className="mgroup">
                <label className="mgroup-head">
                  <GroupCheck checked={n === items.length} some={n > 0} onChange={() => toggleGroup(items)} />
                  <span className="mgroup-name">{channel}</span>
                  <span className="mgroup-n">{n}/{items.length}</span>
                </label>
                {items.map((m) => (
                  <label key={m.id} className={`mrow${chosen.has(m.id) ? " on" : ""}`}>
                    <input type="checkbox" className="chk" checked={chosen.has(m.id)} onChange={() => toggle(m.id)} />
                    <span className="mrow-no">{m.srNo}</span>
                    <span>{m.metric}</span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>

        {err && <p className="status bad" style={{ margin: ".6rem 0 0" }}>{err}</p>}

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Creating…" : "Create project"}
          </button>
        </div>
      </div>
    </div>
  );
}
