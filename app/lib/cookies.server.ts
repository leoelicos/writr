import { createCookie } from 'react-router';

export type Theme = 'light' | 'dark' | 'system';

export const themeCookie = createCookie('writr_theme', {
  path: '/',
  sameSite: 'lax',
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' && process.env.VERCEL === '1',
  maxAge: 60 * 60 * 24 * 365,
});

export async function getTheme(request: Request): Promise<Theme> {
  const value: unknown = await themeCookie.parse(request.headers.get('Cookie'));
  return value === 'light' || value === 'dark' ? value : 'system';
}
