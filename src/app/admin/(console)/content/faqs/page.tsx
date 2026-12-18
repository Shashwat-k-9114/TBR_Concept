import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { deleteFaq, saveFaq } from "@/lib/actions/cms";
import { Field, Head } from "@/components/console/ui";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function FaqAdmin() {
  await requireStaff("editor");
  const data = await q<{ id: string; topic: string; question: string; answer: string; published: boolean; sort: number }>("select * from faqs order by topic, sort");
  return (
    <>
      <Head help="website" title="FAQs" lede="Questions here are added to the FAQ page and its FAQPage structured data, after the built-in ones. Write answers as complete sentences: answer engines quote them directly." />
      <div className="con-split">
        <div className="con-grid">
          {data.map((q) => (
            <form key={q.id} action={saveFaq.bind(null, q.id)} className="con-card con-form">
              <div className="con-form-row"><Field label="Topic"><input name="topic" defaultValue={q.topic} /></Field><Field label="Order"><input name="sort" type="number" defaultValue={q.sort} /></Field></div>
              <Field label="Question"><input name="question" defaultValue={q.question} required /></Field>
              <Field label="Answer"><textarea name="answer" rows={3} defaultValue={q.answer} required /></Field>
              <label className="con-check"><input type="checkbox" name="published" defaultChecked={q.published} /> Live</label>
              <div className="con-actions"><Submit kind="default" small>Save</Submit><Confirm small formAction={deleteFaq.bind(null, q.id)} message="Delete this question from the FAQ page?">Delete</Confirm></div>
            </form>
          ))}
        </div>
        <form action={saveFaq.bind(null, null)} className="con-card con-form">
          <h2>Add question</h2>
          <Field label="Topic"><select name="topic"><option>general</option><option>students</option><option>recruiters</option><option>colleges</option><option>sponsors</option><option>summit</option></select></Field>
          <Field label="Question"><input name="question" required /></Field>
          <Field label="Answer"><textarea name="answer" rows={4} required /></Field>
          <label className="con-check"><input type="checkbox" name="published" defaultChecked /> Live</label>
          <div><Submit pendingText="Adding…" doneText="Added ✓">Add</Submit></div>
        </form>
      </div>
    </>
  );
}
