# AGENTS.md

Guidance for AI coding agents working on Writr.

## Product

Writr is a notes app for work and study: anonymous private notebooks (sync code in an httpOnly cookie, SHA-256 hash in the DB), autosave, search, pins, soft delete with Undo, Markdown export and a small REST API. It is deliberately **not** a blog or a local-only editor (sibling apps `submitted` and `txtly` cover those).

## Commands

- `npm run check` must pass: `typecheck` (react-router typegen + tsc, strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), `lint` (oxlint), `format:check` (oxfmt), `test` (Vitest).
- `npm run test:e2e` must pass (Playwright builds and serves on `E2E_PORT`, default 4733, with in-memory PGlite).
- Run `npx oxfmt` before committing.

## Rules

- Every query on `notes` must be scoped by `notebookId` (see `app/lib/notes.server.ts`). Add an isolation test for any new query.
- Never store or log a plain sync code. Only `hashSyncCode()` output goes in the DB.
- Schema changes: edit `app/lib/schema.ts`, run `npm run db:generate`, commit the SQL. Migrations run automatically at boot (`bootstrapDatabase`), so they must be additive/safe for a live DB.
- Forms must work without JavaScript; JS is enhancement (fetchers, autosave).
- Accessibility is a requirement: WCAG 2.2 AA. New pages need an axe test in `tests/e2e/a11y.spec.ts` (light + dark, 320 + 1280) and no horizontal scroll at 320 px. Colour tokens live in `app/styles/tokens.css` as `light-dark()` pairs and are contrast-tested in `tests/unit/contrast.test.ts`.
- Touch targets ≥ 24 px (aim for 44 px). Keep visible focus (`--focus`).
- No paid services. Secrets never go in the repo; `DATABASE_URL` lives in Vercel env vars.
