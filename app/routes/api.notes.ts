import type { Route } from './+types/api.notes';
import { getDb } from '~/lib/db.server';
import { getNotebook } from '~/lib/notebook.server';
import { createNote, listNotes, NotebookFullError, publicNote } from '~/lib/notes.server';
import { normaliseQuery } from '~/lib/text';
import { parseNoteInput } from '~/lib/validation';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

/**
 * The 2022 Express app's REST API, kept for scripts and curl:
 * GET /api/notes (?q= to search) and POST /api/notes { title, body }.
 * Scoped to the notebook in the caller's cookie.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const db = await getDb();
  const found = await getNotebook(db, request);
  if (!found) return json({ error: 'No notebook. POST /start first.' }, 401);
  const q = normaliseQuery(new URL(request.url).searchParams.get('q'));
  return json({ notes: await listNotes(db, found.notebook.id, q) });
}

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const db = await getDb();
  const found = await getNotebook(db, request);
  if (!found) return json({ error: 'No notebook. POST /start first.' }, 401);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'Send a JSON object.' }, 400);
  const parsed = parseNoteInput(body as Record<string, unknown>);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  try {
    return json({ note: publicNote(await createNote(db, found.notebook.id, parsed.value)) }, 201);
  } catch (error) {
    if (error instanceof NotebookFullError) return json({ error: error.message }, 409);
    throw error;
  }
}
