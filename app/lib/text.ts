/** Pure text helpers shared by server and client. Unit tested in tests/unit/text.test.ts. */

export const UNTITLED = 'Untitled note';

export function displayTitle(title: string): string {
  const clean = title.trim().replace(/\s+/g, ' ');
  return clean || UNTITLED;
}

/** First meaningful line(s) of a note body, collapsed and cut on a word boundary. */
export function excerpt(body: string, max = 120): string {
  const clean = body.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function wordCount(text: string): number {
  const words = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu);
  return words ? words.length : 0;
}

/** Minutes to read at ~220 wpm, never below 1 for non-empty text. */
export function readingMinutes(text: string): number {
  const words = wordCount(text);
  return words === 0 ? 0 : Math.max(1, Math.round(words / 220));
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Escapes LIKE wildcards so a search for "50%" means the literal text. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Normalises a search box value: trimmed, single-spaced, capped. */
export function normaliseQuery(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, 100);
}

/** Only allow same-site relative redirects ("/notes?q=x"), never "//evil.com". */
export function safeRedirect(to: unknown, fallback = '/'): string {
  if (typeof to !== 'string' || !to.startsWith('/') || to.startsWith('//') || to.includes('\\')) {
    return fallback;
  }
  return to;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", then a date. */
export function relativeTime(date: Date, now: Date, locale = 'en-AU'): string {
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`;
  if (diff < 2 * DAY) return 'yesterday';
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} days ago`;
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

export interface ExportableNote {
  title: string;
  body: string;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** One Markdown document with every note, pinned first, for "Download all". */
export function notesToMarkdown(notes: readonly ExportableNote[], exportedAt: Date): string {
  const header = `# Writr notes\n\nExported ${exportedAt.toISOString()} · ${pluralise(notes.length, 'note')}\n`;
  const sections = notes.map((note) => {
    const pin = note.pinned ? ' 📌' : '';
    const meta = `_Created ${note.createdAt.toISOString()} · updated ${note.updatedAt.toISOString()}_`;
    return `## ${displayTitle(note.title)}${pin}\n\n${meta}\n\n${note.body.trim()}\n`;
  });
  return [header, ...sections].join('\n---\n\n');
}
