import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll, 'page scrolls sideways').toBeLessThanOrEqual(client);
}

/** Starts a fresh notebook in this browser context and lands on /notes. */
export async function startNotebook(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start writing, free' }).click();
  await expect(page).toHaveURL(/\/notes\?welcome=1$/);
  await expect(page.getByRole('link', { name: /Welcome to Writr/ })).toBeVisible();
}

/** Creates a note through the UI and types into it. Returns its URL. */
export async function writeNote(page: Page, title: string, body: string) {
  await page.getByRole('button', { name: 'New note' }).first().click();
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}\?new=1$/);
  const titleBox = page.getByRole('textbox', { name: 'Title' });
  await expect(titleBox).toBeFocused();
  await titleBox.fill(title);
  await page.getByRole('textbox', { name: 'Note', exact: true }).fill(body);
  await expect(page.getByTestId('save-status')).toContainText('Saved', { timeout: 10_000 });
  return page.url();
}

export async function syncCode(page: Page) {
  await page.goto('/sync');
  const code = (await page.getByTestId('sync-code').textContent())?.trim() ?? '';
  expect(code).toMatch(/^WRTR(-[0-9A-Z]{4}){4}$/);
  return code;
}
