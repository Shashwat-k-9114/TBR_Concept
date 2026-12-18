import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { addTeamMember, removeTeamMember } from "@/lib/actions/crm";
import { Field, Head, Pill, when } from "@/components/console/ui";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Team() {
  const me = await requireStaff();
  const data = await q<{ email: string; full_name: string | null; role: string; created_at: string; last_login_at: string | null }>(
    "select email, full_name, role, created_at, last_login_at from users where role in ('founder', 'team', 'editor') order by created_at");
  const founder = me.role === "founder";
  return (
    <>
      <Head help="team" title="Team access" lede="Who can sign in to the console. Founders and team see everything; editors only manage website content (gallery, blog, social, partners, FAQs)." />
      <div className="con-split">
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Email</th><th>Name</th><th>Role</th><th className="adm-hide-sm">Last sign-in</th><th /></tr></thead>
          <tbody>{data.map((t) => (
            <tr key={t.email}><td>{t.email}</td><td>{t.full_name}</td><td><Pill v={t.role} /></td><td className="adm-hide-sm">{t.last_login_at ? when(t.last_login_at, true) : "not yet"}</td>
              <td>{founder && t.email.toLowerCase() !== me.email.toLowerCase() && <form action={removeTeamMember.bind(null, t.email)}><Confirm small message="Remove this person's access to the console? They are signed out straight away.">Remove</Confirm></form>}</td></tr>
          ))}</tbody>
        </table></div>
        {founder ? (
          <form action={addTeamMember} className="con-card con-form">
            <h2>Add someone</h2>
            <Field label="Email"><input name="email" type="email" required /></Field>
            <Field label="Name"><input name="full_name" /></Field>
            <Field label="Role"><select name="role" defaultValue="team"><option value="team">team</option><option value="editor">editor (content only)</option><option value="founder">founder</option></select></Field>
            <p className="adm-muted" style={{ fontSize: "0.82rem" }}>They sign in at /admin/login with this email. No password to share.</p>
            <div><Submit pendingText="Adding…" doneText="Added ✓">Grant access</Submit></div>
          </form>
        ) : <p className="adm-muted">Only founders can change access.</p>}
      </div>
    </>
  );
}
