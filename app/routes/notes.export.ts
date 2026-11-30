import type { Route } from './+types/notes.export';
import { getDb } from '~/lib/db.server';
import { requireNotebook } from '~/lib/notebook.server';
import { exportNotes } from '~/lib/notes.server';
import { notesToMarkdown } from '~/lib/text';

/** Downloads every note as one Markdown file: your notes are never locked in. */
export async function loader({ request }: Route.LoaderArgs) {
  const db = await getDb();
  const { notebook } = await requireNotebook(db, request);
  const now = new Date();
  const markdown = notesToMarkdown(await exportNotes(db, notebook.id), now);
  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="writr-notes-${now.toISOString().slice(0, 10)}.md"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
