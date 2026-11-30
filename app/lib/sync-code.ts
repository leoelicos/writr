/**
 * Sync codes look like `WRTR-7K3M-Q9PX-2B4D-HN6F`: 16 random characters from
 * Crockford's base32 (no I, L, O or U), so 80 bits of entropy. Typing is
 * forgiving: lowercase, spaces, missing dashes and the look-alikes O->0 and
 * I/L->1 are all accepted.
 */
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PREFIX = 'WRTR';
const LENGTH = 16;

export function generateSyncCode(random: (bytes: Uint8Array) => Uint8Array): string {
  const bytes = random(new Uint8Array(LENGTH));
  // 256 is a multiple of 32, so `% 32` has no modulo bias.
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
  return formatSyncCode(chars);
}

export function formatSyncCode(chars: string): string {
  return [PREFIX, ...(chars.match(/.{1,4}/g) ?? [])].join('-');
}

/** Returns the canonical `WRTR-XXXX-XXXX-XXXX-XXXX` form, or null if invalid. */
export function normaliseSyncCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let chars = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (chars.startsWith(PREFIX)) chars = chars.slice(PREFIX.length);
  if (chars.length !== LENGTH) return null;
  for (const char of chars) if (!ALPHABET.includes(char)) return null;
  return formatSyncCode(chars);
}
