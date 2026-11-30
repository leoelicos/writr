import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import type { Database } from './db-types';
import './env.server';
import { applyMigrations } from './migrate';
import { migrations } from './migrations.server';
import * as schema from './schema';

export type { Database };

/**
 * DATABASE_URL set   -> real Postgres (Neon in production, or any local Postgres).
 * DATABASE_URL unset -> PGlite: Postgres compiled to WASM, in-process. Stored in
 *                       PGLITE_DIR if set, otherwise in memory. Migrated on first
 *                       use, so `npm run dev`, CI and preview deploys need no setup.
 */
export function isDemoDatabase() {
  return !process.env.DATABASE_URL;
}

/** Arbitrary, app-specific key for the bootstrap advisory lock. */
const BOOTSTRAP_LOCK = 97_872_022;

/**
 * Applies pending migrations inside one transaction that holds a Postgres
 * advisory lock. Every serverless instance calls this on cold start: the first
 * one does the work, the others wait for the lock and then find nothing to do.
 * A brand-new database (or a deploy with a new migration) needs no manual step.
 * New notebooks are seeded with welcome notes when they are created.
 */
export async function bootstrapDatabase(db: Database): Promise<{ migrated: string[] }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${BOOTSTRAP_LOCK})`);
    const migrated = await applyMigrations(tx as unknown as Database, migrations);
    return { migrated };
  });
}

export async function createPgliteDatabase(dataDir?: string): Promise<Database> {
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  await client.waitReady;
  const db = drizzlePglite({ client, schema, casing: 'snake_case' }) as unknown as Database;
  await bootstrapDatabase(db);
  return db;
}

async function createPostgresDatabase(url: string): Promise<Database> {
  // pg is CommonJS; the default import is the supported ESM interop path.
  // oxlint-disable-next-line import/no-named-as-default-member
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  const db = drizzlePg({ client: pool, schema, casing: 'snake_case' }) as unknown as Database;
  await bootstrapDatabase(db);
  return db;
}

declare global {
  // Survives Vite HMR in dev so we don't open a new pool on every edit.
  var __writrDb: Promise<Database> | undefined;
}

export function getDb(): Promise<Database> {
  globalThis.__writrDb ??= (
    process.env.DATABASE_URL
      ? createPostgresDatabase(process.env.DATABASE_URL)
      : createPgliteDatabase(process.env.PGLITE_DIR || undefined)
  ).catch((error: unknown) => {
    // Don't cache a failed connection: let the next request retry.
    globalThis.__writrDb = undefined;
    throw error;
  });
  return globalThis.__writrDb;
}
