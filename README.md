# Writr

**A calm, fast notepad for work and study.** No account, saves as you type, finds anything in a second, and opens on any device with a private sync code.

**Live:** https://writr-leoelicos.vercel.app · **Stack:** React Router 8 (framework mode, SSR) · React 19 · strict TypeScript · Postgres (Neon) via Drizzle · Vercel

Writr started in 2022 as an Express + `db.json` note taker built to learn Express middleware (`express.json`, `express.static`, a hand-rolled request logger). This is the 2026 rebuild: same purpose (write a memo, save it, find it again) with a real database, private notebooks and an interface that works for everyone.

## What it does

| Pain                                  | Writr                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Signing up before you can jot a thing | One click makes a private notebook. No email, no password.                                         |
| Losing work to a closed tab           | Autosaves ~0.7 s after you stop typing, on blur, on `Ctrl/⌘ S`, and with a keepalive on tab close. |
| Notes scattered everywhere            | Instant search across titles and text, with highlighted matches. Pins keep key notes on top.       |
| Fear of deleting the wrong thing      | Delete moves to the trash with an **Undo**.                                                        |
| Being locked in                       | Sync code opens the notebook on any device; **Download all** exports Markdown.                     |

- **Private notebooks without accounts.** The browser keeps a 80-bit sync code (`WRTR-XXXX-XXXX-XXXX-XXXX`, Crockford base32) in an `httpOnly`, `SameSite=Lax` cookie. The database stores only its SHA-256 hash, and every query is scoped to the notebook.
- **Works without JavaScript.** Every action is a real `<form>`; JS adds autosave, live search and optimistic pins.
- **REST API** (kept from the original): `GET/POST /api/notes`, `GET/PUT/DELETE /api/notes/:id`, scoped to the cookie's notebook. `GET /api/health` checks the database.
- **Accessible:** WCAG 2.2 AA, checked by axe on every page in light and dark at 320 px and 1280 px. Skip link, focus management on navigation, live save status, 44 px targets, keyboard-only flows, reduced-motion support, palette contrast unit-tested.
- **Responsive from 320 px:** two-pane on desktop, list and editor as separate screens on phones.

## Run it

```bash
nvm use        # Node 24
npm install
npm run dev    # http://localhost:5173, in-memory PGlite, no setup needed
```

With no `DATABASE_URL`, Writr uses [PGlite](https://pglite.dev) (Postgres in WASM, in memory or in `PGLITE_DIR`). Set `DATABASE_URL` for real Postgres. Migrations in `drizzle/` apply automatically on first boot under an advisory lock, so a fresh database needs no manual step (`npm run db:migrate` also exists). New notebooks are seeded with three welcome notes.

| Script                        | What it does                                                               |
| ----------------------------- | -------------------------------------------------------------------------- |
| `npm run check`               | Typecheck, lint (oxlint), format check (oxfmt), unit tests                 |
| `npm test`                    | Vitest unit + PGlite integration tests                                     |
| `npm run test:e2e`            | Playwright: flows, keyboard, 320 px+, axe (builds and serves on port 4733) |
| `npm run build` / `npm start` | Production build and server                                                |
| `npm run db:generate`         | New migration from `app/lib/schema.ts`                                     |

## Hosting

- **Vercel** project `writr`, linked to this repo (region `syd1`). Pushes to `main` deploy to production; PRs get preview deploys.
- **Neon** project `writr` (free tier, AWS Sydney). `DATABASE_URL` is a sensitive Production env var. Previews have no `DATABASE_URL`, so they run the in-memory demo database and show a demo banner.

## Project layout

```
app/
  root.tsx            document, security headers, theme, error boundary
  routes/             home, notes layout + editor, sync, export, REST API, health
  lib/                schema, db bootstrap, notebook (cookie + hashing), queries, validation, text utils
  components/         header, theme switch, route focus, icons, local time
  styles/             tokens (contrast-tested), base, layout, components
drizzle/              SQL migrations
tests/unit/           Vitest (pure functions + PGlite integration)
tests/e2e/            Playwright (flows, keyboard, responsive, axe)
```

## License

© Leo Wong. [MIT](./LICENSE).
