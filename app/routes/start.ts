import { redirect } from 'react-router';
import type { Route } from './+types/start';
import { getDb } from '~/lib/db.server';
import { createNotebook, getNotebook, notebookCookie } from '~/lib/notebook.server';

export const loader = () => redirect('/');

/** "Start writing": reuse this browser's notebook, or create one with welcome notes. */
export async function action({ request }: Route.ActionArgs) {
  const db = await getDb();
  if (await getNotebook(db, request)) throw redirect('/notes');
  const { code } = await createNotebook(db);
  throw redirect('/notes?welcome=1', {
    headers: { 'Set-Cookie': await notebookCookie.serialize(code) },
  });
}
