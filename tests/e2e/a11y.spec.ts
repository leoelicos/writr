import { test } from '@playwright/test';
import { expectNoAxeViolations, startNotebook, writeNote } from './helpers';

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [320, 1280]) {
    test.describe(`${scheme} · ${width}px`, () => {
      test.use({ colorScheme: scheme, viewport: { width, height: 900 } });

      test('home has no axe violations', async ({ page }) => {
        await page.goto('/');
        await expectNoAxeViolations(page);
      });

      test('notes list, editor, search and toast have no axe violations', async ({ page }) => {
        await startNotebook(page);
        await expectNoAxeViolations(page);
        await writeNote(page, 'Axe check', 'Testing contrast and labels');
        await expectNoAxeViolations(page);
        await page.goto('/notes?q=axe');
        await expectNoAxeViolations(page);
        await page.goto('/notes');
        await page.getByRole('link', { name: /Axe check/ }).click();
        await page.getByRole('button', { name: 'Delete note' }).click();
        await page.getByText('Note moved to the trash.').waitFor();
        await expectNoAxeViolations(page);
      });

      test('sync page (with and without errors) has no axe violations', async ({ page }) => {
        await startNotebook(page);
        await page.goto('/sync');
        await expectNoAxeViolations(page);
        await page.getByRole('textbox', { name: 'Sync code' }).fill('bad');
        await page.getByRole('button', { name: 'Open notebook' }).click();
        await page.getByRole('alert').waitFor();
        await expectNoAxeViolations(page);
      });

      test('404 page has no axe violations', async ({ page }) => {
        await page.goto('/does-not-exist');
        await expectNoAxeViolations(page);
      });
    });
  }
}
