import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, startNotebook, writeNote } from './helpers';

for (const width of [320, 390, 768, 1280]) {
  test(`no sideways scrolling at ${width}px @mobile`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expectNoHorizontalScroll(page);
    await startNotebook(page);
    await expectNoHorizontalScroll(page);
    await writeNote(
      page,
      'A very long title that keeps going and going to test wrapping on small screens',
      `${'Supercalifragilisticexpialidocious '.repeat(20)}\nhttps://example.com/${'x'.repeat(120)}`,
    );
    await expectNoHorizontalScroll(page);
    await page.goto('/sync');
    await expectNoHorizontalScroll(page);
    await page.goto('/missing-page');
    await expectNoHorizontalScroll(page);
  });
}

test('on phones the list and the editor are separate screens @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startNotebook(page);
  await expect(page.getByRole('link', { name: /Welcome to Writr/ })).toBeVisible();
  await page.getByRole('link', { name: /Welcome to Writr/ }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search notes' })).toBeHidden();
  await page.getByRole('link', { name: 'All notes' }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('searchbox', { name: 'Search notes' })).toBeVisible();
});

test('touch targets are at least 24px (WCAG 2.2 2.5.8) @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startNotebook(page);
  await page.getByRole('link', { name: /Welcome to Writr/ }).click();
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input, label:has(input)')]
      .filter((el) => el.offsetParent !== null && !el.closest('.visually-hidden, .skip-link'))
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.width < 24 || r.height < 24))
      .map(({ el }) => el),
  );
  expect(small).toEqual([]);
});
