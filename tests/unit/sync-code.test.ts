import { getRandomValues } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ALPHABET, formatSyncCode, generateSyncCode, normaliseSyncCode } from '~/lib/sync-code';

const random = (bytes: Uint8Array) => getRandomValues(bytes);
const SHAPE = /^WRTR(-[0-9A-HJKMNP-TV-Z]{4}){4}$/;

describe('generateSyncCode', () => {
  it('has the WRTR-XXXX-XXXX-XXXX-XXXX shape', () => {
    for (let i = 0; i < 50; i += 1) expect(generateSyncCode(random)).toMatch(SHAPE);
  });
  it('never uses the confusable letters I, L, O or U', () => {
    expect(ALPHABET).toHaveLength(32);
    expect(ALPHABET).not.toMatch(/[ILOU]/);
  });
  it('is random enough not to repeat', () => {
    const codes = new Set(Array.from({ length: 2000 }, () => generateSyncCode(random)));
    expect(codes.size).toBe(2000);
  });
  it('maps bytes deterministically', () => {
    const zeros = generateSyncCode((bytes) => bytes.fill(0));
    expect(zeros).toBe('WRTR-0000-0000-0000-0000');
    const maxed = generateSyncCode((bytes) => bytes.fill(255));
    expect(maxed).toBe('WRTR-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
  });
});

describe('normaliseSyncCode', () => {
  const code = 'WRTR-7K3M-Q9PX-2B4D-HN6F';
  it.each([
    code,
    code.toLowerCase(),
    'wrtr 7k3m q9px 2b4d hn6f',
    '7K3MQ9PX2B4DHN6F',
    '  WRTR7K3M-Q9PX2B4D-HN6F  ',
  ])('accepts %s', (input) => expect(normaliseSyncCode(input)).toBe(code));

  it('treats O as 0 and I/L as 1', () => {
    expect(normaliseSyncCode('WRTR-OOOO-IIII-LLLL-0000')).toBe('WRTR-0000-1111-1111-0000');
  });
  it.each([
    '',
    'WRTR',
    'WRTR-7K3M-Q9PX-2B4D',
    'WRTR-7K3M-Q9PX-2B4D-HN6F-AAAA',
    'WRTR-UUUU-UUUU-UUUU-UUUU',
    'WRTR-7K3M-Q9PX-2B4D-HN6!',
  ])('rejects %j', (input) => expect(normaliseSyncCode(input)).toBeNull());
  it('rejects non-strings', () => {
    expect(normaliseSyncCode(undefined)).toBeNull();
    expect(normaliseSyncCode(123)).toBeNull();
  });
  it('round-trips formatSyncCode', () => {
    expect(normaliseSyncCode(formatSyncCode('ABCDEFGHJKMNPQRS'))).toBe('WRTR-ABCD-EFGH-JKMN-PQRS');
  });
});
