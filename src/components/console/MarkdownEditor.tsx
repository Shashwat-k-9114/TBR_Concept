"use client";

import { marked } from "marked";
import { useMemo, useState } from "react";

const escapeHtml = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

export function MarkdownEditor({ name, initial }: { name: string; initial: string }) {
  const [v, setV] = useState(initial);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const html = useMemo(() => (tab === "preview" ? (marked.parse(escapeHtml(v), { async: false }) as string) : ""), [v, tab]);
  const words = v.trim() ? v.trim().split(/\s+/).length : 0;
  return (
    <div className="con-field">
      <span style={{ display: "flex", justifyContent: "space-between" }}>Article <small className="adm-muted">{words} words · {Math.max(1, Math.round(words / 220))} min read</small></span>
      <div className="con-actions"><button type="button" className={`adm-btn adm-btn-small${tab === "write" ? " is-on" : ""}`} onClick={() => setTab("write")}>Write</button><button type="button" className={`adm-btn adm-btn-small${tab === "preview" ? " is-on" : ""}`} onClick={() => setTab("preview")}>Preview</button></div>
      <textarea name={name} value={v} onChange={(e) => setV(e.target.value)} rows={22} hidden={tab !== "write"} style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.9rem" }} />
      {tab === "preview" && <div className="tbr-prose con-card" style={{ minHeight: 300 }} dangerouslySetInnerHTML={{ __html: html }} />}
      <small>Markdown: ## heading, **bold**, *emphasis*, [link](https://…), - list, &gt; quote. Raw HTML is not allowed.</small>
    </div>
  );
}
