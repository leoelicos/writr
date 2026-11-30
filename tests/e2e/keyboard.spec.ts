import { expect, test } from '@playwright/test';
import { startNotebook } from './helpers';

test.describe('keyboard', () => {
  test('skip link jumps to the main content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('new notes focus the title; Enter moves to the body; Ctrl+S saves now', async ({ page }) => {
    await startNotebook(page);
    await page.getByRole('button', { name: 'New note' }).first().click();
    const title = page.getByRole('textbox', { name: 'Title' });
    await expect(title).toBeFocused();
    await page.keyboard.type('Keyboard only');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toBeFocused();
    await page.keyboard.type('Typed without a mouse');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByTestId('save-status')).toContainText('Saved');
    await expect(page.getByRole('link', { name: /Keyboard only/ })).toBeVisible();
  });

  test('opening a note moves focus into the editor and announces it', async ({ page }) => {
    await startNotebook(page);
    await page.getByRole('link', { name: /Study checklist/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#editor-heading')).toBeFocused();
    await expect(page.locator('#editor-heading')).toHaveText('Editing: Study checklist (example)');
  });

  test('theme switch is a radio group operable with arrow keys', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'System' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
