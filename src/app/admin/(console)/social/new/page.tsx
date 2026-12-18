import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Head } from "@/components/console/ui";
import { PostEditor } from "@/components/console/PostEditor";

export const dynamic = "force-dynamic";

export default async function NewPost({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const me = await requireStaff("editor");
  const { date } = await searchParams;
  const [staff, events] = await Promise.all([
    q<{ id: string; label: string }>("select id, coalesce(full_name, email) label from users where role in ('founder', 'team', 'editor') order by 2"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  return (<><Head help="social" title="New post" /><PostEditor staff={staff} events={events} me={me} defaultDate={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T18:00` : undefined} /></>);
}
