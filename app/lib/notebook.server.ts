import { createHash, getRandomValues } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { createCookie, redirect } from 'react-router';
import type { Database } from './db-types';
import { notebooks, notes, type Notebook } from './schema';
import { generateSyncCode, normaliseSyncCode } from './sync-code';
import { welcomeNotes } from './welcome';

const secure = process.env.NODE_ENV === 'production' && process.env.VERCEL === '1';

/** Holds the notebook's sync code. httpOnly so page scripts can never read it. */
export const notebookCookie = createCookie('writr_notebook', {
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
  secure,
  maxAge: 60 * 60 * 24 * 400,
});

export function hashSyncCode(code: string): string {
  return createHash('sha256').update(`writr:${code}`).digest('hex');
}

export async function readSyncCode(request: Request): Promise<string | null> {
  const value: unknown = await notebookCookie.parse(request.headers.get('Cookie'));
  return normaliseSyncCode(value);
}

export async function findNotebook(db: Database, code: string): Promise<Notebook | null> {
  const [row] = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.codeHash, hashSyncCode(code)))
    .limit(1);
  return row ?? null;
}

/** Creates a notebook with the welcome notes; returns it and its (only) plain-text code. */
export async function createNotebook(db: Database): Promise<{ notebook: Notebook; code: string }> {
  const code = generateSyncCode((bytes) => getRandomValues(bytes));
  return db.transaction(async (tx) => {
    const [notebook] = await tx
      .insert(notebooks)
      .values({ codeHash: hashSyncCode(code) })
      .returning();
    if (!notebook) throw new Error('Could not create a notebook');
    // Stagger timestamps so the list shows them in the order written above.
    const base = Date.now();
    await tx.insert(notes).values(
      welcomeNotes.map((note, i) => {
        const at = new Date(base - i * 1000);
        return { ...note, notebookId: notebook.id, createdAt: at, updatedAt: at };
      }),
    );
    return { notebook, code };
  });
}

export async function getNotebook(db: Database, request: Request) {
  const code = await readSyncCode(request);
  if (!code) return null;
  const notebook = await findNotebook(db, code);
  return notebook ? { notebook, code } : null;
}

/** For pages that need a notebook: no cookie (or a stale one) goes back home. */
export async function requireNotebook(db: Database, request: Request) {
  const found = await getNotebook(db, request);
  if (!found) {
    throw redirect('/?missing=1', {
      headers: { 'Set-Cookie': await notebookCookie.serialize('', { maxAge: 0 }) },
    });
  }
  return found;
}
