"use client";

import { useState, useTransition } from "react";
import { importRows } from "@/lib/actions/crm";
import { parseCsv } from "@/lib/csv";

export function ImportCsv({ kind }: { kind: "leads" | "organisations" }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <input type="file" accept=".csv,text/csv" aria-label="CSV file" disabled={pending} onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const rows = parseCsv(await file.text());
        if (!rows.length) return setMsg("That file has no rows.");
        start(async () => {
          const r = await importRows(kind, rows);
          setMsg(`Imported ${r.created}; skipped ${r.skipped}.`);
        });
        e.target.value = "";
      }} />
      {pending && <span className="adm-muted">Importing…</span>}
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}
