import { z } from 'zod';

export const LIMITS = {
  title: 200,
  body: 50_000,
  notesPerNotebook: 1_000,
} as const;

export const noteInput = z.object({
  title: z
    .string()
    .max(LIMITS.title, `Keep the title under ${LIMITS.title} characters.`)
    .transform((value) => value.replace(/\s+/g, ' ').trim()),
  body: z
    .string()
    .max(LIMITS.body, `Notes can be up to ${LIMITS.body.toLocaleString('en-AU')} characters.`)
    .transform((value) => value.replace(/\r\n/g, '\n')),
});

export type NoteInput = z.infer<typeof noteInput>;

const uuid = z.uuid();

export function isUuid(value: unknown): value is string {
  return uuid.safeParse(value).success;
}

/** Reads title/body from a form or JSON body into a validated NoteInput. */
export function parseNoteInput(
  source: FormData | Record<string, unknown>,
): { ok: true; value: NoteInput } | { ok: false; error: string } {
  const get = (key: string) =>
    source instanceof FormData ? (source.get(key) ?? '') : (source[key] ?? '');
  const raw = { title: get('title'), body: get('body') };
  const result = noteInput.safeParse({
    title: typeof raw.title === 'string' ? raw.title : '',
    body: typeof raw.body === 'string' ? raw.body : '',
  });
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? 'That note could not be saved.' };
}
