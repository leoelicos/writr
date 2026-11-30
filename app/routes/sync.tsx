import { useState } from 'react';
import { data, Form, Link, redirect, useActionData, useNavigation } from 'react-router';
import type { Route } from './+types/sync';
import { CheckIcon, CopyIcon } from '~/components/icons';
import { getDb } from '~/lib/db.server';
import { pageTitle } from '~/lib/meta';
import { findNotebook, getNotebook, notebookCookie } from '~/lib/notebook.server';
import { normaliseSyncCode } from '~/lib/sync-code';

export const meta: Route.MetaFunction = () => [{ title: pageTitle('Sync your notebook') }];

export async function loader({ request }: Route.LoaderArgs) {
  const db = await getDb();
  const found = await getNotebook(db, request);
  return { code: found?.code ?? null };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get('intent');

  if (intent === 'forget') {
    throw redirect('/', {
      headers: { 'Set-Cookie': await notebookCookie.serialize('', { maxAge: 0 }) },
    });
  }

  const code = normaliseSyncCode(form.get('code'));
  if (!code) {
    return data(
      { error: 'That doesn’t look like a sync code. It should look like WRTR-ABCD-1234-…' },
      { status: 400 },
    );
  }
  const db = await getDb();
  if (!(await findNotebook(db, code))) {
    return data(
      { error: 'No notebook uses that code. Check for typos and try again.' },
      { status: 404 },
    );
  }
  throw redirect('/notes', { headers: { 'Set-Cookie': await notebookCookie.serialize(code) } });
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button button--small"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        });
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy code'}</span>
    </button>
  );
}

export default function Sync({ loaderData }: Route.ComponentProps) {
  const { code } = loaderData;
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const busy = navigation.state === 'submitting' && navigation.formAction === '/sync';
  const error = actionData && 'error' in actionData ? actionData.error : null;

  return (
    <div className="container narrow sync">
      <h1>Sync your notebook</h1>
      <p className="lede">
        Writr has no accounts. Each notebook has a private sync code instead: enter it on another
        device to open the same notes there.
      </p>

      {code ? (
        <section className="card" aria-labelledby="your-code">
          <h2 id="your-code">Your sync code</h2>
          <p className="sync__code" data-testid="sync-code">
            {code}
          </p>
          <div className="sync__row">
            <CopyButton text={code} />
            <Link to="/notes" className="button button--ghost button--small">
              Back to my notes
            </Link>
          </div>
          <p className="callout callout--warning">
            Anyone with this code can read and edit your notes. Share it only with your own devices.
          </p>
        </section>
      ) : null}

      <section className="card" aria-labelledby="enter-code">
        <h2 id="enter-code">{code ? 'Open a different notebook' : 'Open your notebook here'}</h2>
        <Form method="post" className="stack" noValidate>
          <input type="hidden" name="intent" value="open" />
          <div className="field">
            <label htmlFor="sync-input">Sync code</label>
            <p id="sync-hint" className="field__hint">
              Dashes and capitals are optional.
            </p>
            <input
              id="sync-input"
              name="code"
              className="input input--code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              placeholder="WRTR-XXXX-XXXX-XXXX-XXXX"
              aria-describedby={error ? 'sync-hint sync-error' : 'sync-hint'}
              aria-invalid={error ? true : undefined}
            />
            {error ? (
              <p id="sync-error" className="field-error" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <button type="submit" className="button button--primary" disabled={busy}>
            {busy ? 'Opening…' : 'Open notebook'}
          </button>
        </Form>
        {!code ? (
          <p className="muted">
            New here? <Link to="/">Start a notebook</Link> instead.
          </p>
        ) : null}
      </section>

      {code ? (
        <section className="card card--quiet" aria-labelledby="forget-title">
          <h2 id="forget-title">Forget this notebook on this device</h2>
          <p>
            Signs this browser out of the notebook. Your notes stay safe and come back with the code
            above, so copy it first.
          </p>
          <Form method="post">
            <input type="hidden" name="intent" value="forget" />
            <button type="submit" className="button button--danger button--small">
              Forget on this device
            </button>
          </Form>
        </section>
      ) : null}
    </div>
  );
}
