import { sql } from 'drizzle-orm';
import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * A notebook is an anonymous, private collection of notes. There are no
 * accounts: the browser holds the notebook's sync code in an httpOnly cookie,
 * and the database only stores a SHA-256 hash of it.
 */
export const notebooks = pgTable('notebooks', {
  id: uuid().primaryKey().defaultRandom(),
  codeHash: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const notes = pgTable(
  'notes',
  {
    id: uuid().primaryKey().defaultRandom(),
    notebookId: uuid()
      .notNull()
      .references(() => notebooks.id, { onDelete: 'cascade' }),
    title: text().notNull().default(''),
    body: text().notNull().default(''),
    pinned: boolean().notNull().default(false),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Soft delete so "Undo" works; trashed notes are hidden everywhere else. */
    deletedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    index('notes_notebook_live_idx')
      .on(table.notebookId, table.pinned, table.updatedAt)
      .where(sql`${table.deletedAt} is null`),
  ],
);

export type Notebook = typeof notebooks.$inferSelect;
export type Note = typeof notes.$inferSelect;
