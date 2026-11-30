import type { Route } from './+types/api.notes.$id';
import { getDb } from '~/lib/db.server';
import { getNotebook } from '~/lib/notebook.server';
import { getNote, publicNote, trashNote, updateNote } from '~/lib/notes.server';
import { isUuid, parseNoteInput } from '~/lib/validation';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function scope(request: Request, id: string) {
  const db = await getDb();
  const found = await getNotebook(db, request);
  return { db, notebookId: found?.notebook.id ?? null, valid: isUuid(id) };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { db, notebookId, valid } = await scope(request, params.id);
  if (!notebookId) return json({ error: 'No notebook.' }, 401);
  const note = valid ? await getNote(db, notebookId, params.id) : null;
  return note ? json({ note: publicNote(note) }) : json({ error: 'Note not found' }, 404);
}

/** PUT replaces title/body; DELETE moves the note to the trash. */
export async function action({ request, params }: Route.ActionArgs) {
  const { db, notebookId, valid } = await scope(request, params.id);
  if (!notebookId) return json({ error: 'No notebook.' }, 401);
  if (!valid) return json({ error: 'Note not found' }, 404);

  if (request.method === 'DELETE') {
    return (await trashNote(db, notebookId, params.id))
      ? json({ deleted: params.id })
      : json({ error: 'Note not found' }, 404);
  }
  if (request.method === 'PUT') {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Send a JSON object.' }, 400);
    const parsed = parseNoteInput(body as Record<string, unknown>);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const note = await updateNote(db, notebookId, params.id, parsed.value);
    return note ? json({ note: publicNote(note) }) : json({ error: 'Note not found' }, 404);
  }
  return json({ error: 'Method not allowed' }, 405);
}
