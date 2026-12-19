"use client";

import { useMemo, useState } from "react";
import type { SiteField } from "@/lib/site/registry";
import { Submit } from "./Buttons";

type Row = SiteField & { value: string; hrefValue?: string };

/** Every piece of text on one public page, grouped by section, with search, an "edited" marker and a one-tap way back to the original wording. */
export function SiteCopyEditor({ action, rows }: { action: (f: FormData) => Promise<void>; rows: Row[] }) {
  const [vals, setVals] = useState(() => Object.fromEntries(rows.map((r) => [r.key, r.value])));
  const [hrefs, setHrefs] = useState(() => Object.fromEntries(rows.filter((r) => r.href).map((r) => [r.key, r.hrefValue ?? r.href!])));
  const [find, setFind] = useState("");
  const [onlyEdited, setOnlyEdited] = useState(false);
  const edited = (r: Row) => (vals[r.key] ?? "").trim() !== r.default.trim() || (r.href ? (hrefs[r.key] ?? "") !== r.href : false);
  const n = rows.filter(edited).length;
  const groups = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of rows) {
      const hay = `${r.default} ${vals[r.key]} ${r.label ?? ""}`.toLowerCase();
      if (find && !hay.includes(find.toLowerCase())) continue;
      if (onlyEdited && !edited(r)) continue;
      const g = r.section ?? "Text on this page";
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(r);
    }
    return [...m.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, find, onlyEdited, vals, hrefs]);

  return (
    <form action={action} className="site-ed">
      {/* Fields filtered out of view still post their values. */}
      {rows.map((r) => <input key={`h-${r.key}`} type="hidden" name={`f:${r.key}`} value={vals[r.key] ?? ""} />)}
      {rows.filter((r) => r.href).map((r) => <input key={`hh-${r.key}`} type="hidden" name={`h:${r.key}`} value={hrefs[r.key] ?? ""} />)}
      <div className="site-ed-bar con-sticky">
        <input type="search" placeholder="Find text on this page" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find text" />
        <label className="con-check"><input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} /> Only edited ({n})</label>
        <span className="adm-spacer" />
        <Submit pendingText="Publishing…" doneText="Published ✓">Publish changes</Submit>
      </div>
      <p className="adm-muted site-ed-tip">Wrap words in *stars* for the gold italic accent, **double stars** for bold. Press Enter for a line break. Clear a box (or tap “Use original”) to go back to the original wording.</p>
      {groups.length === 0 && <p className="adm-muted">Nothing matches.</p>}
      {groups.map(([g, list]) => (
        <section key={g} className="con-card site-ed-group">
          <h2>{g}</h2>
          {list.map((r) => {
            const ed = edited(r), long = r.type === "long" || (vals[r.key] ?? "").length > 90 || (vals[r.key] ?? "").includes("\n");
            return (
              <div key={r.key} className="site-ed-field" data-edited={ed || undefined}>
                <div className="site-ed-label">
                  <span>{r.label ?? (r.tag && /^h[1-3]$/.test(r.tag) ? "Heading" : r.tag === "a" || r.tag === "button" ? "Button" : r.type === "long" ? "Paragraph" : "Text")}</span>
                  {ed && <span className="con-pill" data-tone="gold">Edited</span>}
                  {ed && <button type="button" className="adm-link" onClick={() => { setVals({ ...vals, [r.key]: r.default }); if (r.href) setHrefs({ ...hrefs, [r.key]: r.href }); }}>Use original</button>}
                </div>
                {long
                  ? <textarea rows={Math.min(8, Math.max(2, Math.ceil((vals[r.key] ?? "").length / 70)))} value={vals[r.key] ?? ""} onChange={(e) => setVals({ ...vals, [r.key]: e.target.value })} aria-label={r.default.slice(0, 80)} />
                  : <input type={r.type === "url" ? "url" : "text"} value={vals[r.key] ?? ""} onChange={(e) => setVals({ ...vals, [r.key]: e.target.value })} aria-label={r.label ?? r.default.slice(0, 80)} />}
                {r.href && <input className="site-ed-href" type="text" value={hrefs[r.key] ?? ""} onChange={(e) => setHrefs({ ...hrefs, [r.key]: e.target.value })} aria-label="Link" placeholder="https://…" />}
                {ed && <small className="adm-muted">Original: {r.default}</small>}
              </div>
            );
          })}
        </section>
      ))}
    </form>
  );
}
