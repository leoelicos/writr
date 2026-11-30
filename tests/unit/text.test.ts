import { describe, expect, it } from 'vitest';
import {
  displayTitle,
  escapeLike,
  excerpt,
  normaliseQuery,
  notesToMarkdown,
  pluralise,
  readingMinutes,
  relativeTime,
  safeRedirect,
  UNTITLED,
  wordCount,
} from '~/lib/text';

describe('displayTitle', () => {
  it('falls back for blank titles', () => {
    expect(displayTitle('')).toBe(UNTITLED);
    expect(displayTitle('   \n ')).toBe(UNTITLED);
  });
  it('collapses whitespace', () => expect(displayTitle('  Lecture \n 7 ')).toBe('Lecture 7'));
});

describe('excerpt', () => {
  it('returns short text unchanged but single-spaced', () => {
    expect(excerpt('Hello\n\nworld')).toBe('Hello world');
  });
  it('cuts on a word boundary with an ellipsis', () => {
    const text = 'alpha beta gamma delta epsilon zeta eta theta';
    const result = excerpt(text, 20);
    expect(result.endsWith('…')).toBe(true);
    expect(result.length).toBeLessThanOrEqual(21);
    expect(text.startsWith(result.slice(0, -1))).toBe(true);
    expect(result).not.toMatch(/\s…$/);
  });
  it('hard-cuts one giant word', () => {
    expect(excerpt('x'.repeat(50), 10)).toBe(`${'x'.repeat(10)}…`);
  });
  it('handles empty bodies', () => expect(excerpt('')).toBe(''));
});

describe('wordCount and readingMinutes', () => {
  it('counts words, not punctuation or bullets', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('  • one, two;  three! ')).toBe(3);
    expect(wordCount("don't re-read it")).toBe(3);
  });
  it('counts non-English words', () => expect(wordCount('café naïve 東京')).toBe(3));
  it('reads at ~220 wpm with a one-minute floor', () => {
    expect(readingMinutes('')).toBe(0);
    expect(readingMinutes('hi')).toBe(1);
    expect(readingMinutes(Array.from({ length: 660 }, () => 'word').join(' '))).toBe(3);
  });
});

describe('pluralise', () => {
  it.each([
    [0, '0 notes'],
    [1, '1 note'],
    [2, '2 notes'],
  ])('%i', (n, expected) => expect(pluralise(n, 'note')).toBe(expected));
});

describe('search helpers', () => {
  it('escapes LIKE wildcards', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
  });
  it('normalises the query box', () => {
    expect(normaliseQuery('  two   words ')).toBe('two words');
    expect(normaliseQuery(null)).toBe('');
    expect(normaliseQuery(42)).toBe('');
    expect(normaliseQuery('a'.repeat(300))).toHaveLength(100);
  });
});

describe('safeRedirect', () => {
  it.each([
    ['/notes?q=1', '/notes?q=1'],
    ['//evil.com', '/'],
    ['https://evil.com', '/'],
    ['/\\evil.com', '/'],
    [undefined, '/'],
  ])('%s -> %s', (input, expected) => expect(safeRedirect(input)).toBe(expected));
});

describe('relativeTime', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms);
  it.each([
    [10_000, 'just now'],
    [5 * 60_000, '5 min ago'],
    [3 * 3_600_000, '3 h ago'],
    [30 * 3_600_000, 'yesterday'],
    [4 * 86_400_000, '4 days ago'],
  ])('%i ms', (ms, expected) => expect(relativeTime(ago(ms), now)).toBe(expected));
  it('shows a date after a week, with the year only when it differs', () => {
    expect(relativeTime(new Date('2026-11-01T12:00:00Z'), now)).toMatch(/Nov/);
    expect(relativeTime(new Date('2026-11-01T12:00:00Z'), now)).not.toMatch(/2026/);
    expect(relativeTime(new Date('2024-03-01T12:00:00Z'), now)).toMatch(/2024/);
  });
});

describe('notesToMarkdown', () => {
  it('exports every note with a heading, pin marker and body', () => {
    const at = new Date('2026-12-01T00:00:00Z');
    const md = notesToMarkdown(
      [
        { title: 'Pinned', body: 'Body one\n', pinned: true, createdAt: at, updatedAt: at },
        { title: '', body: 'Body two', pinned: false, createdAt: at, updatedAt: at },
      ],
      at,
    );
    expect(md).toContain('# Writr notes');
    expect(md).toContain('2 notes');
    expect(md).toContain('## Pinned 📌');
    expect(md).toContain(`## ${UNTITLED}`);
    expect(md).toContain('Body two');
    expect(md.split('\n---\n')).toHaveLength(3);
  });
});
