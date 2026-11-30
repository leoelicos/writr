import { and, count, desc, eq, ilike, isNull, isNotNull, or, sql } from 'drizzle-orm';
import type { Database } from './db-types';
import { notes, type Note } from './schema';
import { escapeLike } from './text';
import type { NoteInput } from './validation';
import { LIMITS } from './validation';

export type NoteSummary = Pick<Note, 'id' | 'title' | 'pinned' | 'updatedAt'> & {
  excerpt: string;
};

const live = (notebookId: string) => and(eq(notes.notebookId, notebookId), isNull(notes.deletedAt));

/** Pinned first, then most recently edited. Optional case-insensitive search. */
/** API shape: no internal notebook id or trash timestamp. */
export function publicNote(note: Note) {
  return {
    id: note.id,
    title: note.title,
    body: note.body,
    pinned: note.pinned,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

export async function listNotes(
  db: Database,
  notebookId: string,
  query = '',
): Promise<NoteSummary[]> {
  const term = query ? `%${escapeLike(query)}%` : null;
  return db
    .select({
      id: notes.id,
      title: notes.title,
      pinned: notes.pinned,
      updatedAt: notes.updatedAt,
      // When searching, start the preview just before the first body match so
      // the highlighted word is visible in the list.
      excerpt: query
        ? sql<string>`case when position(lower(${query}) in lower(${notes.body})) > 50
            then '…' || substr(${notes.body}, position(lower(${query}) in lower(${notes.body})) - 30, 240)
            else left(${notes.body}, 240) end`
        : sql<string>`left(${notes.body}, 240)`,
    })
    .from(notes)
    .where(
      and(
        live(notebookId),
        term ? or(ilike(notes.title, term), ilike(notes.body, term)) : undefined,
      ),
    )
    .orderBy(desc(notes.pinned), desc(notes.updatedAt), desc(notes.id))
    .limit(LIMITS.notesPerNotebook);
}

export async function countNotes(db: Database, notebookId: string): Promise<number> {
  const [row] = await db.select({ value: count() }).from(notes).where(live(notebookId));
  return row?.value ?? 0;
}

export async function getNote(db: Database, notebookId: string, id: string): Promise<Note | null> {
  const [row] = await db
    .select()
    .from(notes)
    .where(and(live(notebookId), eq(notes.id, id)))
    .limit(1);
  return row ?? null;
}

export class NotebookFullError extends Error {
  constructor() {
    super(`A notebook holds up to ${LIMITS.notesPerNotebook} notes. Delete a few to make room.`);
  }
}

export async function createNote(
  db: Database,
  notebookId: string,
  input: NoteInput = { title: '', body: '' },
): Promise<Note> {
  if ((await countNotes(db, notebookId)) >= LIMITS.notesPerNotebook) throw new NotebookFullError();
  const [row] = await db
    .insert(notes)
    .values({ notebookId, ...input })
    .returning();
  if (!row) throw new Error('Could not create the note');
  return row;
}

export async function updateNote(
  db: Database,
  notebookId: string,
  id: string,
  input: NoteInput,
): Promise<Note | null> {
  const [row] = await db
    .update(notes)
    // Database clock, same as the insert default, so ordering never mixes two clocks.
    .set({ ...input, updatedAt: sql`now()` })
    .where(and(live(notebookId), eq(notes.id, id)))
    .returning();
  return row ?? null;
}

export async function setPinned(
  db: Database,
  notebookId: string,
  id: string,
  pinned: boolean,
): Promise<boolean> {
  const rows = await db
    .update(notes)
    .set({ pinned })
    .where(and(live(notebookId), eq(notes.id, id)))
    .returning({ id: notes.id });
  return rows.length > 0;
}

/** Moves a note to the trash (restorable with `restoreNote`). */
export async function trashNote(db: Database, notebookId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(notes)
    .set({ deletedAt: new Date() })
    .where(and(live(notebookId), eq(notes.id, id)))
    .returning({ id: notes.id });
  return rows.length > 0;
}

export async function restoreNote(db: Database, notebookId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(notes)
    .set({ deletedAt: null })
    .where(and(eq(notes.notebookId, notebookId), eq(notes.id, id), isNotNull(notes.deletedAt)))
    .returning({ id: notes.id });
  return rows.length > 0;
}

export async function exportNotes(db: Database, notebookId: string): Promise<Note[]> {
  return db
    .select()
    .from(notes)
    .where(live(notebookId))
    .orderBy(desc(notes.pinned), desc(notes.updatedAt));
}
