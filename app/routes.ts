import { index, layout, prefix, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('start', 'routes/start.ts'),
  route('sync', 'routes/sync.tsx'),
  route('theme', 'routes/theme.ts'),
  route('notes/new', 'routes/notes.new.ts'),
  route('notes/export', 'routes/notes.export.ts'),
  layout('routes/notes.tsx', [
    route('notes', 'routes/notes._index.tsx'),
    route('notes/:id', 'routes/note.tsx'),
  ]),
  ...prefix('api', [
    route('health', 'routes/api.health.ts'),
    route('notes', 'routes/api.notes.ts'),
    route('notes/:id', 'routes/api.notes.$id.ts'),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
