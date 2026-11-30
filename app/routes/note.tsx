import { useCallback, useEffect, useRef, useState } from 'react';
import { data, Form, Link, redirect, useFetcher, useSearchParams } from 'react-router';
import type { Route } from './+types/note';
import { LocalTime } from '~/components/LocalTime';
import { ArrowLeftIcon, PinIcon, TrashIcon } from '~/components/icons';
import { getDb } from '~/lib/db.server';
import { pageTitle } from '~/lib/meta';
import { requireNotebook } from '~/lib/notebook.server';
import { getNote, restoreNote, setPinned, trashNote, updateNote } from '~/lib/notes.server';
import { displayTitle, normaliseQuery, pluralise, readingMinutes, wordCount } from '~/lib/text';
import { isUuid, LIMITS, parseNoteInput } from '~/lib/validation';

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: pageTitle(loaderData ? displayTitle(loaderData.note.title) : 'Note') },
];

export async function loader({ request, params }: Route.LoaderArgs) {
  const db = await getDb();
  const { notebook } = await requireNotebook(db, request);
  const note = isUuid(params.id) ? await getNote(db, notebook.id, params.id) : null;
  if (!note) throw data('Note not found', { status: 404 });
  return {
    note: {
      id: note.id,
      title: note.title,
      body: note.body,
      pinned: note.pinned,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    },
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const db = await getDb();
  const { notebook } = await requireNotebook(db, request);
  if (!isUuid(params.id)) throw data('Note not found', { status: 404 });
  const form = await request.formData();
  const intent = form.get('intent');
  const q = normaliseQuery(form.get('q'));
  const keep = q ? `&q=${encodeURIComponent(q)}` : '';

  switch (intent) {
    case 'save': {
      const parsed = parseNoteInput(form);
      if (!parsed.ok) return data({ ok: false as const, error: parsed.error }, { status: 400 });
      const note = await updateNote(db, notebook.id, params.id, parsed.value);
      if (!note) throw data('Note not found', { status: 404 });
      return { ok: true as const, savedAt: note.updatedAt.toISOString() };
    }
    case 'pin':
    case 'unpin': {
      if (!(await setPinned(db, notebook.id, params.id, intent === 'pin'))) {
        throw data('Note not found', { status: 404 });
      }
      return { ok: true as const, pinned: intent === 'pin' };
    }
    case 'delete': {
      if (!(await trashNote(db, notebook.id, params.id))) {
        throw data('Note not found', { status: 404 });
      }
      throw redirect(`/notes?deleted=${params.id}${keep}`);
    }
    case 'restore': {
      await restoreNote(db, notebook.id, params.id);
      throw redirect(`/notes/${params.id}`);
    }
    default:
      throw data('Unknown action', { status: 400 });
  }
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

const STATUS_TEXT: Record<SaveState, string> = {
  saved: 'Saved',
  dirty: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Not saved',
};

export default function NoteRoute({ loaderData }: Route.ComponentProps) {
  // Re-mount the editor per note so uncontrolled fields reset cleanly.
  return <Editor key={loaderData.note.id} note={loaderData.note} />;
}

function Editor({ note }: { note: Route.ComponentProps['loaderData']['note'] }) {
  const [searchParams] = useSearchParams();
  const q = normaliseQuery(searchParams.get('q'));
  const isNew = searchParams.has('new');
  const save = useFetcher<typeof action>({ key: `save-${note.id}` });
  const pin = useFetcher();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const dirtyRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);

  const pinned = pin.formData ? pin.formData.get('intent') === 'pin' : note.pinned;
  const result = save.data;
  const error = !dirty && result && !result.ok ? result.error : null;
  const savedAt = result && result.ok && 'savedAt' in result ? result.savedAt : note.updatedAt;
  const state: SaveState = dirty
    ? 'dirty'
    : save.state !== 'idle'
      ? 'saving'
      : error
        ? 'error'
        : 'saved';

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const form = formRef.current;
    if (!form || !dirtyRef.current) return;
    dirtyRef.current = false;
    setDirty(false);
    void save.submit(form);
  }, [save]);

  // Last-chance save when the tab is hidden or closed, or the editor unmounts
  // without a blur (keyboard navigation). keepalive lets the request finish.
  useEffect(() => {
    const beacon = () => {
      const form = formRef.current;
      if (!form || !dirtyRef.current) return;
      dirtyRef.current = false;
      void fetch(form.action, { method: 'POST', body: new FormData(form), keepalive: true });
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') beacon();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', beacon);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', beacon);
      window.clearTimeout(timer.current);
      beacon();
    };
  }, []);

  const onEdit = () => {
    const form = formRef.current;
    if (!form) return;
    dirtyRef.current = true;
    setDirty(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 700);
  };

  const words = wordCount(body);
  const minutes = readingMinutes(body);
  const back = q ? `/notes?q=${encodeURIComponent(q)}` : '/notes';

  return (
    <article className="editor" aria-labelledby="editor-heading">
      <div className="editor__bar">
        <Link to={back} className="button button--ghost button--small editor__back">
          <ArrowLeftIcon /> <span className="editor__back-label">All notes</span>
        </Link>
        <h1
          id="editor-heading"
          className="visually-hidden"
          {...(isNew ? {} : { 'data-route-focus': '' })}
        >
          {`Editing: ${displayTitle(title)}`}
        </h1>
        <p
          className={`save-status save-status--${state}`}
          role="status"
          aria-live="polite"
          data-testid="save-status"
        >
          <span className="save-status__dot" aria-hidden="true" />
          {state === 'saved' ? (
            <>
              Saved <LocalTime value={savedAt} />
            </>
          ) : (
            STATUS_TEXT[state]
          )}
        </p>
        <div className="editor__actions">
          <pin.Form method="post">
            <input type="hidden" name="intent" value={pinned ? 'unpin' : 'pin'} />
            <button
              type="submit"
              className="icon-button"
              aria-pressed={pinned}
              title={pinned ? 'Unpin note' : 'Pin note'}
            >
              <PinIcon />
              <span className="visually-hidden">Pin note</span>
            </button>
          </pin.Form>
          <Form method="post">
            <input type="hidden" name="intent" value="delete" />
            <input type="hidden" name="q" value={q} />
            <button type="submit" className="icon-button icon-button--danger" title="Delete note">
              <TrashIcon />
              <span className="visually-hidden">Delete note</span>
            </button>
          </Form>
        </div>
      </div>

      <save.Form
        ref={formRef}
        method="post"
        className="editor__form"
        onInput={onEdit}
        onBlur={(event) => {
          // Save as soon as focus leaves the note (e.g. clicking another note).
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) flush();
        }}
        onSubmit={() => {
          window.clearTimeout(timer.current);
          dirtyRef.current = false;
          setDirty(false);
        }}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
            event.preventDefault();
            dirtyRef.current = true;
            flush();
          }
        }}
      >
        <input type="hidden" name="intent" value="save" />
        <label htmlFor="note-title" className="visually-hidden">
          Title
        </label>
        <input
          id="note-title"
          name="title"
          className="editor__title"
          defaultValue={note.title}
          placeholder="Untitled note"
          maxLength={LIMITS.title}
          autoComplete="off"
          enterKeyHint="next"
          {...(isNew ? { 'data-route-focus': '' } : {})}
          onChange={(event) => setTitle(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              document.getElementById('note-body')?.focus();
            }
          }}
        />
        <label htmlFor="note-body" className="visually-hidden">
          Note
        </label>
        <textarea
          id="note-body"
          name="body"
          className="editor__body"
          defaultValue={note.body}
          placeholder="Start writing…"
          maxLength={LIMITS.body}
          aria-describedby="note-stats"
          onChange={(event) => setBody(event.currentTarget.value)}
        />
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="editor__foot">
          <p id="note-stats" className="editor__stats">
            {pluralise(words, 'word')}
            {minutes ? ` · ${minutes} min read` : ''} · created <LocalTime value={note.createdAt} />
          </p>
          <button type="submit" className="button button--small">
            Save <kbd aria-hidden="true">Ctrl S</kbd>
          </button>
        </div>
      </save.Form>
    </article>
  );
}
