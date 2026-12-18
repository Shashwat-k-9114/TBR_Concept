import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { createLead } from "@/lib/actions/crm";
import { LEAD_KINDS, STAGES, STAGE_LABEL } from "@/lib/db/constants";
import { Field, Head, say } from "@/components/console/ui";

export default async function NewLead() {
  await requireStaff();
  const orgs = await q<{ id: string; name: string; kind: string }>("select id, name, kind from organisations order by name limit 2000");
  return (
    <>
      <Head help="leads" title="New lead" />
      <form action={createLead} className="con-card con-form" style={{ maxWidth: 760 }}>
        <Field label="Title"><input name="title" required placeholder="e.g. Presenting Partner · Company name" /></Field>
        <div className="con-form-row">
          <Field label="Type"><select name="kind" defaultValue="sponsor">{LEAD_KINDS.map((k) => <option key={k} value={k}>{say(k)}</option>)}</select></Field>
          <Field label="Stage"><select name="stage" defaultValue="new">{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></Field>
          <Field label="Value (₹)"><input name="value_inr" inputMode="numeric" placeholder="0" /></Field>
        </div>
        <Field label="Organisation"><select name="org_id" defaultValue=""><option value="">–</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.kind})</option>)}</select></Field>
        <div className="con-form-row">
          <Field label="Contact name"><input name="name" /></Field>
          <Field label="Email"><input name="email" type="email" /></Field>
          <Field label="Phone"><input name="phone" inputMode="tel" /></Field>
        </div>
        <div className="con-form-row">
          <Field label="Product / package"><input name="product" placeholder="Principal Partner" /></Field>
          <Field label="Source"><input name="source" placeholder="referral, LinkedIn, event…" /></Field>
        </div>
        <div className="con-form-row">
          <Field label="Next action"><input name="next_action" /></Field>
          <Field label="Due"><input name="next_action_on" type="date" /></Field>
        </div>
        <div><button className="adm-btn adm-btn-primary" type="submit">Create lead</button></div>
      </form>
    </>
  );
}
