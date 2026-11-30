import { describe, expect, it } from 'vitest';
import { isUuid, LIMITS, parseNoteInput } from '~/lib/validation';

describe('parseNoteInput', () => {
  it('accepts empty notes (drafts are allowed)', () => {
    expect(parseNoteInput(new FormData())).toEqual({ ok: true, value: { title: '', body: '' } });
  });
  it('trims and single-spaces titles, keeps body whitespace but normalises CRLF', () => {
    const form = new FormData();
    form.set('title', '  Week  1\n notes ');
    form.set('body', '  indented\r\nline\n\n');
    expect(parseNoteInput(form)).toEqual({
      ok: true,
      value: { title: 'Week 1 notes', body: '  indented\nline\n\n' },
    });
  });
  it('reads JSON objects too and ignores non-string fields', () => {
    expect(parseNoteInput({ title: 'API', body: 5 })).toEqual({
      ok: true,
      value: { title: 'API', body: '' },
    });
  });
  it('rejects over-long titles and bodies with a friendly message', () => {
    const long = parseNoteInput({ title: 'x'.repeat(LIMITS.title + 1), body: '' });
    expect(long).toMatchObject({ ok: false, error: expect.stringContaining('title') });
    const huge = parseNoteInput({ title: '', body: 'x'.repeat(LIMITS.body + 1) });
    expect(huge).toMatchObject({ ok: false, error: expect.stringContaining('characters') });
  });
});

describe('isUuid', () => {
  it('accepts v4 uuids only', () => {
    expect(isUuid('2f1c4a5e-8b7d-4c3a-9e2f-1a2b3c4d5e6f')).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid("1' or 1=1")).toBe(false);
  });
});
