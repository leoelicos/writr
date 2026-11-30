import { useEffect, useRef } from 'react';
import {
  Form,
  Link,
  NavLink,
  Outlet,
  useNavigation,
  useParams,
  useSearchParams,
  useSubmit,
} from 'react-router';
import type { Route } from './+types/notes';
import { LocalTime } from '~/components/LocalTime';
import { DownloadIcon, PinIcon, PlusIcon, SearchIcon } from '~/components/icons';
import { getDb } from '~/lib/db.server';
import { requireNotebook } from '~/lib/notebook.server';
import { countNotes, listNotes } from '~/lib/notes.server';
import { displayTitle, excerpt, normaliseQuery, pluralise } from '~/lib/text';
import { isUuid } from '~/lib/validation';

export async function loader({ request }: Route.LoaderArgs) {
  const db = await getDb();
  const { notebook } = await requireNotebook(db, request);
  const url = new URL(request.url);
  const q = normaliseQuery(url.searchParams.get('q'));
  const [notes, total] = await Promise.all([
    listNotes(db, notebook.id, q),
    countNotes(db, notebook.id),
  ]);
  const deleted = url.searchParams.get('deleted');
  return {
    q,
    total,
    deleted: isUuid(deleted) ? deleted : null,
    notes: notes.map((note) => ({
      id: note.id,
      title: displayTitle(note.title),
      untitled: !note.title.trim(),
      excerpt: excerpt(note.excerpt, 90),
      pinned: note.pinned,
      updatedAt: note.updatedAt.toISOString(),
    })),
  };
}

/** Wraps matches of the search term in <mark> for the list. */
function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = term.toLowerCase();
  const parts: React.ReactNode[] = [];
  let from = 0;
  let at = lower.indexOf(needle, from);
  while (at !== -1 && parts.length < 20) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<mark key={at}>{text.slice(at, at + needle.length)}</mark>);
    from = at + needle.length;
    at = lower.indexOf(needle, from);
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

export default function NotesLayout({ loaderData }: Route.ComponentProps) {
  const { notes, q, total, deleted } = loaderData;
  const params = useParams();
  const navigation = useNavigation();
  const submit = useSubmit();
  const [searchParams] = useSearchParams();
  const timer = useRef<number | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);
  const creating = navigation.formAction === '/notes/new';
  const searching =
    navigation.state === 'loading' && new URLSearchParams(navigation.location.search).has('q');

  // Keep the box in sync with back/forward navigation.
  useEffect(() => {
    if (searchRef.current && document.activeElement !== searchRef.current) {
      searchRef.current.value = q;
    }
  }, [q]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const keep = q ? `?q=${encodeURIComponent(q)}` : '';
  const status = q ? `${pluralise(notes.length, 'note')} match “${q}”` : pluralise(total, 'note');

  return (
    <div className="workspace" data-view={params.id ? 'note' : 'list'}>
      <aside className="sidebar" aria-labelledby="notes-heading">
        <div className="sidebar__head">
          {/* The list is the page's h1 until a note is open; then the editor's is. */}
          {params.id ? (
            <h2 id="notes-heading" className="sidebar__title">
              Notes
            </h2>
          ) : (
            <h1 id="notes-heading" className="sidebar__title">
              Notes
            </h1>
          )}
          <Form method="post" action="/notes/new">
            <button type="submit" className="button button--primary" disabled={creating}>
              <PlusIcon /> {creating ? 'Creating…' : 'New note'}
            </button>
          </Form>
        </div>

        <Form
          method="get"
          action={params.id ? `/notes/${params.id}` : '/notes'}
          role="search"
          className="search"
        >
          <label htmlFor="note-search" className="visually-hidden">
            Search notes
          </label>
          <SearchIcon className="search__icon" />
          <input
            ref={searchRef}
            id="note-search"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search notes"
            autoComplete="off"
            maxLength={100}
            onChange={(event) => {
              const form = event.currentTarget.form;
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => {
                void submit(form, { replace: searchParams.has('q'), preventScrollReset: true });
              }, 250);
            }}
          />
          <button type="submit" className="visually-hidden">
            Search
          </button>
        </Form>

        <p className="sidebar__count" role="status" aria-live="polite" aria-busy={searching}>
          {status}
        </p>

        {notes.length ? (
          <ul className="note-list" role="list">
            {notes.map((note) => (
              <li key={note.id}>
                <NavLink
                  to={`/notes/${note.id}${keep}`}
                  className={({ isActive }) =>
                    `note-link${isActive ? ' note-link--active' : ''}${note.untitled ? ' note-link--untitled' : ''}`
                  }
                  preventScrollReset
                >
                  <span className="note-link__title">
                    {note.pinned ? (
                      <span className="note-link__pin">
                        <PinIcon />
                        <span className="visually-hidden">Pinned: </span>
                      </span>
                    ) : null}
                    <Highlight text={note.title} term={q} />
                  </span>
                  {note.excerpt ? (
                    <span className="note-link__excerpt">
                      <Highlight text={note.excerpt} term={q} />
                    </span>
                  ) : null}
                  <span className="note-link__meta">
                    <LocalTime value={note.updatedAt} />
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            {q ? (
              <>
                <p>Nothing matches “{q}”.</p>
                <Link to={params.id ? `/notes/${params.id}` : '/notes'}>Clear search</Link>
              </>
            ) : (
              <p>No notes yet. Your next good idea goes here.</p>
            )}
          </div>
        )}

        <div className="sidebar__foot">
          <a href="/notes/export" className="button button--ghost button--small" download>
            <DownloadIcon /> Download all (.md)
          </a>
        </div>
      </aside>

      <section className="pane" aria-label="Editor">
        {deleted ? (
          <div className="toast" role="status">
            <span>Note moved to the trash.</span>
            <Form method="post" action={`/notes/${deleted}`}>
              <input type="hidden" name="intent" value="restore" />
              <button type="submit" className="button button--small">
                Undo
              </button>
            </Form>
          </div>
        ) : null}
        <Outlet />
      </section>
    </div>
  );
}
