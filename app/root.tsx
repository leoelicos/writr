import {
  data,
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import type { Route } from './+types/root';
import literataUrl from '@fontsource-variable/literata/files/literata-latin-wght-normal.woff2?url';
import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import { RouteFocus } from './components/RouteFocus';
import { SiteHeader } from './components/SiteHeader';
import { getTheme } from './lib/cookies.server';
import { isDemoDatabase } from './lib/db.server';
import { DESCRIPTION } from './lib/meta';
import { readSyncCode } from './lib/notebook.server';
import '@fontsource-variable/literata/wght.css';
import '@fontsource-variable/inter/wght.css';
import './styles/app.css';

const securityHeaders: Route.MiddlewareFunction = async (_args, next) => {
  const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return response;
};

export const middleware: Route.MiddlewareFunction[] = [securityHeaders];

export async function loader({ request }: Route.LoaderArgs) {
  return data({
    theme: await getTheme(request),
    hasNotebook: (await readSyncCode(request)) !== null,
    demo: isDemoDatabase(),
  });
}

export const links: Route.LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'manifest', href: '/site.webmanifest' },
  { rel: 'preload', href: interUrl, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', href: literataUrl, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const root = useRouteLoaderData<typeof loader>('root');
  const theme = root?.theme ?? 'system';
  return (
    <html lang="en-AU" data-theme={theme === 'system' ? undefined : theme}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="description" content={DESCRIPTION} />
        <meta name="color-scheme" content={theme === 'system' ? 'light dark' : theme} />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f8f6f1" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111318" />
        <Meta />
        <Links />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <SiteHeader theme={loaderData.theme} hasNotebook={loaderData.hasNotebook} />
      {loaderData.demo ? (
        <aside className="demo-banner" aria-label="Demo mode">
          Demo mode: notes live in this server&rsquo;s memory and may reset at any time.
        </aside>
      ) : null}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <RouteFocus />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const root = useRouteLoaderData<typeof loader>('root');
  let status = 500;
  let heading = 'Something went wrong';
  let details = 'An unexpected error occurred. Your saved notes are safe. Try again in a moment.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (error.status === 404) {
      heading = 'Page not found';
      details = "That page or note doesn't exist. It may have been deleted, or the link is wrong.";
    } else {
      details = error.statusText || details;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <>
      <title>{`${status} ${heading} · Writr`}</title>
      <SiteHeader theme={root?.theme ?? 'system'} hasNotebook={root?.hasNotebook ?? false} />
      <main id="main" tabIndex={-1}>
        <div className="container error-page">
          <p className="error-page__code" aria-hidden="true">
            {status}
          </p>
          <h1>{heading}</h1>
          <p>{details}</p>
          <Link className="button button--primary" to={root?.hasNotebook ? '/notes' : '/'}>
            {root?.hasNotebook ? 'Back to my notes' : 'Go home'}
          </Link>
          {stack ? (
            <pre>
              <code>{stack}</code>
            </pre>
          ) : null}
        </div>
      </main>
    </>
  );
}
