import { Form, Link, useNavigation } from 'react-router';
import type { Route } from './+types/home';
import { CheckIcon, NoteIcon, PinIcon, SearchIcon, SyncIcon } from '~/components/icons';
import { DESCRIPTION, pageTitle } from '~/lib/meta';
import { readSyncCode } from '~/lib/notebook.server';

export const meta: Route.MetaFunction = () => [
  { title: pageTitle() },
  { name: 'description', content: DESCRIPTION },
  { property: 'og:title', content: pageTitle() },
  { property: 'og:description', content: DESCRIPTION },
];

export async function loader({ request }: Route.LoaderArgs) {
  return {
    hasNotebook: (await readSyncCode(request)) !== null,
    missing: new URL(request.url).searchParams.has('missing'),
  };
}

const VALUE = [
  {
    Icon: NoteIcon,
    title: 'Nothing to set up',
    body: 'No account, no password, no email. One click and you are typing.',
  },
  {
    Icon: CheckIcon,
    title: 'Never lose a thought',
    body: 'Every keystroke is saved to a real database within a second. Close the tab whenever you like.',
  },
  {
    Icon: SearchIcon,
    title: 'Find it in seconds',
    body: 'Search every title and line as you type. Pin the notes you live in so they stay on top.',
  },
  {
    Icon: SyncIcon,
    title: 'Yours to take anywhere',
    body: 'A private sync code opens your notebook on any device, and one click downloads it all as Markdown.',
  },
] as const;

function StartButton({ hasNotebook, label }: { hasNotebook: boolean; label?: string }) {
  const navigation = useNavigation();
  const busy = navigation.formAction === '/start';
  if (hasNotebook) {
    return (
      <Link to="/notes" className="button button--primary button--large">
        Open my notes
      </Link>
    );
  }
  return (
    <Form method="post" action="/start">
      <button type="submit" className="button button--primary button--large" disabled={busy}>
        {busy ? 'Opening your notebook…' : (label ?? 'Start writing, free')}
      </button>
    </Form>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { hasNotebook, missing } = loaderData;
  return (
    <div className="home">
      {missing ? (
        <div className="container">
          <p className="callout callout--warning" role="status">
            We couldn&rsquo;t find a notebook for this browser. Start a new one, or enter your sync
            code on the <Link to="/sync">Sync page</Link>.
          </p>
        </div>
      ) : null}
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero__copy">
          <p className="eyebrow">Notes for work and study</p>
          <h1 id="hero-title" className="hero__title">
            Write it down <em>before it&rsquo;s gone.</em>
          </h1>
          <p className="hero__lede">
            Ideas get lost in chat threads, email drafts and sticky notes. Writr gives every memo
            one calm place: it saves as you type, finds anything in a second, and asks nothing of
            you first.
          </p>
          <div className="hero__actions">
            <StartButton hasNotebook={hasNotebook} />
            <Link to="/sync" className="button button--ghost button--large">
              I have a sync code
            </Link>
          </div>
          <p className="hero__fine">No sign-up. Free. Works on any screen, light or dark.</p>
        </div>
        <div className="hero__preview" aria-hidden="true">
          <div className="preview">
            <div className="preview__list">
              <div className="preview__search">
                <SearchIcon /> Search notes
              </div>
              <div className="preview__item preview__item--active">
                <strong>
                  <PinIcon /> Lecture 7: cell biology
                </strong>
                <span>Mitochondria make ATP through…</span>
              </div>
              <div className="preview__item">
                <strong>Sprint retro</strong>
                <span>Keep: pairing on Fridays…</span>
              </div>
              <div className="preview__item">
                <strong>Gift ideas</strong>
                <span>Mum: the blue teapot…</span>
              </div>
            </div>
            <div className="preview__editor">
              <span className="preview__status">● Saved</span>
              <strong className="preview__title">Lecture 7: cell biology</strong>
              <span className="preview__line" />
              <span className="preview__line preview__line--short" />
              <span className="preview__line" />
              <span className="preview__line preview__line--mid" />
              <span className="preview__caret" />
            </div>
          </div>
        </div>
      </section>

      <section className="container value" aria-labelledby="value-title">
        <h2 id="value-title" className="section-title">
          Less hunting, more thinking
        </h2>
        <ul className="value__grid" role="list">
          {VALUE.map(({ Icon, title, body }) => (
            <li key={title} className="value__card">
              <span className="value__icon">
                <Icon />
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="container steps" aria-labelledby="steps-title">
        <h2 id="steps-title" className="section-title">
          Three steps, ten seconds
        </h2>
        <ol className="steps__list">
          <li>
            <strong>Start writing.</strong> You get a private notebook with a few tips inside.
          </li>
          <li>
            <strong>Type.</strong> Writr saves as you go. Pin, search and tidy whenever.
          </li>
          <li>
            <strong>Take it with you.</strong> Use your sync code on your phone or laptop.
          </li>
        </ol>
        <div className="steps__cta">
          <StartButton hasNotebook={hasNotebook} label="Start my notebook" />
        </div>
      </section>

      <footer className="site-footer container">
        <p>
          Writr by{' '}
          <a href="https://leowong.vercel.app" rel="noopener">
            Leo Wong
          </a>
          . Rebuilt in 2026 from a 2022 Express note taker.{' '}
          <a href="https://github.com/leoelicos/writr" rel="noopener">
            Source on GitHub
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
