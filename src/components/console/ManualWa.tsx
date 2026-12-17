"use client";

import { useState, useTransition } from "react";
import { markWaManual } from "@/lib/actions/campaigns";

type Row = { phone: string; name: string; leadId: string | null; done: boolean; href: string; text: string };

export function ManualWa({ campaignId, rows }: { campaignId: string; rows: Row[] }) {
  const [done, setDone] = useState(() => new Set(rows.filter((r) => r.done).map((r) => r.phone)));
  const [, start] = useTransition();
  return (
    <table className="con-table"><tbody>
      {rows.map((r) => (
        <tr key={r.phone}>
          <td><a href={r.href} target="_blank" rel="noreferrer"><b>{r.name || r.phone}</b></a><br /><small className="adm-muted">+{r.phone}</small></td>
          <td style={{ textAlign: "right" }}>
            {done.has(r.phone) ? <span className="con-pill" data-tone="ok">sent</span> : (
              <button type="button" className="adm-btn adm-btn-small" onClick={() => start(async () => { await markWaManual(campaignId, r.phone, r.leadId, r.text); setDone(new Set([...done, r.phone])); })}>Mark sent</button>
            )}
          </td>
        </tr>
      ))}
    </tbody></table>
  );
}
