import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { bootstrapDatabase, type Database } from '~/lib/db.server';
import { migrations } from '~/lib/migrations.server';
import { createNotebook, findNotebook, hashSyncCode } from '~/lib/notebook.server';
import {
  countNotes,
  createNote,
  exportNotes,
  getNote,
  listNotes,
  NotebookFullError,
  publicNote,
  restoreNote,
  setPinned,
  trashNote,
  updateNote,
} from '~/lib/notes.server';
import * as schema from '~/lib/schema';
import { notebooks, notes } from '~/lib/schema';
import { LIMITS } from '~/lib/validation';
import { welcomeNotes } from '~/lib/welcome';

async function emptyDatabase() {
  const client = new PGlite();
  await client.waitReady;
  return drizzle({ client, schema, casing: 'snake_case' }) as unknown as Database;
}

describe('bootstrapDatabase (first boot)', () => {
  it('applies every migration to an empty database', async () => {
    const db = await emptyDatabase();
    const result = await bootstrapDatabase(db);
    expect(result.migrated).toEqual(migrations.map((m) => m.name).toSorted());
  });

  it('is idempotent, and safe under concurrent cold starts', async () => {
    const db = await emptyDatabase();
    const results = await Promise.all([bootstrapDatabase(db), bootstrapDatabase(db)]);
    expect(results.flatMap((r) => r.migrated)).toHaveLength(migrations.length);
    expect(await bootstrapDatabase(db)).toEqual({ migrated: [] });
    const applied = (await db.execute(
      sql`select count(*)::int as n from __writr_migrations`,
    )) as unknown as { rows: { n: number }[] };
    expect(applied.rows[0]?.n).toBe(migrations.length);
  });
});

describe('notebooks and notes', () => {
  let db: Database;
  beforeEach(async () => {
    db = await emptyDatabase();
    await bootstrapDatabase(db);
  });

  it('creates a notebook seeded with the welcome notes', async () => {
    const { notebook, code } = await createNotebook(db);
    expect(code).toMatch(/^WRTR(-[0-9A-Z]{4}){4}$/);
    const list = await listNotes(db, notebook.id);
    expect(list.map((n) => n.title)).toEqual(welcomeNotes.map((n) => n.title));
    expect(list[0]?.pinned).toBe(true);
  });

  it('stores only a hash of the sync code, and finds the notebook by code', async () => {
    const { notebook, code } = await createNotebook(db);
    const [row] = await db.select().from(notebooks);
    expect(row?.codeHash).toBe(hashSyncCode(code));
    expect(row?.codeHash).not.toContain(code.slice(5, 9));
    expect((await findNotebook(db, code))?.id).toBe(notebook.id);
    expect(await findNotebook(db, 'WRTR-0000-0000-0000-0000')).toBeNull();
  });

  it('lists pinned first, then most recently edited', async () => {
    const { notebook } = await createNotebook(db);
    const a = await createNote(db, notebook.id, { title: 'A', body: '' });
    const b = await createNote(db, notebook.id, { title: 'B', body: '' });
    await new Promise((r) => setTimeout(r, 5));
    await updateNote(db, notebook.id, a.id, { title: 'A edited', body: 'new' });
    const titles = (await listNotes(db, notebook.id)).map((n) => n.title);
    expect(titles[0]).toBe(welcomeNotes[0]?.title);
    expect(titles.slice(1, 3)).toEqual(['A edited', 'B']);
    await setPinned(db, notebook.id, b.id, true);
    const after = await listNotes(db, notebook.id);
    expect(after.filter((n) => n.pinned).map((n) => n.title)).toContain('B');
    expect(after.findIndex((n) => n.title === 'B')).toBeLessThan(
      after.findIndex((n) => n.title === 'A edited'),
    );
  });

  it('searches titles and bodies case-insensitively, with literal wildcards', async () => {
    const { notebook } = await createNotebook(db);
    await createNote(db, notebook.id, { title: 'Budget', body: 'Save 50% on rent' });
    await createNote(db, notebook.id, { title: 'Recipes', body: 'Pasta night' });
    expect((await listNotes(db, notebook.id, 'pasta')).map((n) => n.title)).toEqual(['Recipes']);
    expect((await listNotes(db, notebook.id, 'BUDGET')).map((n) => n.title)).toEqual(['Budget']);
    expect((await listNotes(db, notebook.id, '50%')).map((n) => n.title)).toEqual(['Budget']);
    expect(await listNotes(db, notebook.id, '%')).toHaveLength(1);
    expect(await listNotes(db, notebook.id, 'zzz')).toEqual([]);
  });

  it('previews search matches deep in a note body', async () => {
    const { notebook } = await createNotebook(db);
    const body = `${'Filler sentence about nothing much. '.repeat(10)}Remember the cyanide question.`;
    await createNote(db, notebook.id, { title: 'Biology', body });
    const [hit] = await listNotes(db, notebook.id, 'CYANIDE');
    expect(hit?.excerpt.startsWith('…')).toBe(true);
    expect(hit?.excerpt.slice(0, 60)).toContain('cyanide');
    const [plain] = await listNotes(db, notebook.id, 'biology');
    expect(plain?.excerpt.startsWith('Filler')).toBe(true);
  });

  it('keeps notebooks private from each other', async () => {
    const mine = await createNotebook(db);
    const theirs = await createNotebook(db);
    const secret = await createNote(db, theirs.notebook.id, { title: 'Secret', body: 'shh' });
    expect(await getNote(db, mine.notebook.id, secret.id)).toBeNull();
    expect(await updateNote(db, mine.notebook.id, secret.id, { title: 'x', body: '' })).toBeNull();
    expect(await setPinned(db, mine.notebook.id, secret.id, true)).toBe(false);
    expect(await trashNote(db, mine.notebook.id, secret.id)).toBe(false);
    expect((await listNotes(db, mine.notebook.id, 'Secret')).length).toBe(0);
    expect((await getNote(db, theirs.notebook.id, secret.id))?.title).toBe('Secret');
  });

  it('trashes and restores notes (Undo)', async () => {
    const { notebook } = await createNotebook(db);
    const note = await createNote(db, notebook.id, { title: 'Oops', body: '' });
    const before = await countNotes(db, notebook.id);
    expect(await trashNote(db, notebook.id, note.id)).toBe(true);
    expect(await getNote(db, notebook.id, note.id)).toBeNull();
    expect(await countNotes(db, notebook.id)).toBe(before - 1);
    expect(await trashNote(db, notebook.id, note.id)).toBe(false);
    expect(await restoreNote(db, notebook.id, note.id)).toBe(true);
    expect((await getNote(db, notebook.id, note.id))?.title).toBe('Oops');
    expect(await restoreNote(db, notebook.id, note.id)).toBe(false);
  });

  it('updates bump updatedAt', async () => {
    const { notebook } = await createNotebook(db);
    const note = await createNote(db, notebook.id);
    await new Promise((r) => setTimeout(r, 5));
    const updated = await updateNote(db, notebook.id, note.id, { title: 'T', body: 'B' });
    expect(updated?.updatedAt.getTime()).toBeGreaterThan(note.updatedAt.getTime());
  });

  it('caps a notebook at the note limit', async () => {
    const { notebook } = await createNotebook(db);
    const room = LIMITS.notesPerNotebook - welcomeNotes.length;
    await db
      .insert(notes)
      .values(
        Array.from({ length: room }, (_, i) => ({ notebookId: notebook.id, title: `n${i}` })),
      );
    await expect(createNote(db, notebook.id)).rejects.toBeInstanceOf(NotebookFullError);
  });

  it('exports live notes only, pinned first', async () => {
    const { notebook } = await createNotebook(db);
    const gone = await createNote(db, notebook.id, { title: 'Gone', body: '' });
    await trashNote(db, notebook.id, gone.id);
    const exported = await exportNotes(db, notebook.id);
    expect(exported.map((n) => n.title)).not.toContain('Gone');
    expect(exported[0]?.pinned).toBe(true);
  });

  it('publicNote hides internal fields', async () => {
    const { notebook } = await createNotebook(db);
    const note = await createNote(db, notebook.id, { title: 'T', body: 'B' });
    const shape = publicNote(note);
    expect(Object.keys(shape).toSorted()).toEqual(
      ['body', 'createdAt', 'id', 'pinned', 'title', 'updatedAt'].toSorted(),
    );
  });

  it('deleting a notebook cascades to its notes', async () => {
    const { notebook } = await createNotebook(db);
    await db.delete(notebooks).where(sql`${notebooks.id} = ${notebook.id}`);
    const rows = await db.select().from(notes);
    expect(rows).toHaveLength(0);
  });
});
