export const SITE = 'Writr';

export function pageTitle(title?: string) {
  return title ? `${title} · ${SITE}` : `${SITE}: notes for work and study`;
}

export const DESCRIPTION =
  'A calm, fast notepad for work and study. No account, saves as you type, search, pins, and private sync across devices.';
