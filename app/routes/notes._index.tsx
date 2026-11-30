import { Form, useSearchParams } from 'react-router';
import type { Route } from './+types/notes._index';
import { PlusIcon } from '~/components/icons';
import { pageTitle } from '~/lib/meta';

export const meta: Route.MetaFunction = () => [{ title: pageTitle('My notes') }];

export default function NotesIndex() {
  const [params] = useSearchParams();
  const welcome = params.has('welcome');
  return (
    <div className="pane__empty">
      <h2>{welcome ? 'Your notebook is ready' : 'Pick a note, or start a fresh one'}</h2>
      <p>
        {welcome
          ? 'We added a few tips to get you going. Open one, or start writing straight away.'
          : 'Everything you type is saved automatically.'}
      </p>
      <Form method="post" action="/notes/new">
        <button type="submit" className="button button--primary">
          <PlusIcon /> New note
        </button>
      </Form>
    </div>
  );
}
