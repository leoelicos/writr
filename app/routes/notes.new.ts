import { data, redirect } from 'react-router';
import type { Route } from './+types/notes.new';
import { getDb } from '~/lib/db.server';
import { requireNotebook } from '~/lib/notebook.server';
import { createNote, NotebookFullError } from '~/lib/notes.server';

export const loader = () => redirect('/notes');

export async function action({ request }: Route.ActionArgs) {
  const db = await getDb();
  const { notebook } = await requireNotebook(db, request);
  try {
    const note = await createNote(db, notebook.id);
    throw redirect(`/notes/${note.id}?new=1`);
  } catch (error) {
    if (error instanceof NotebookFullError) {
      throw data(error.message, { status: 409, statusText: error.message });
    }
    throw error;
  }
}
