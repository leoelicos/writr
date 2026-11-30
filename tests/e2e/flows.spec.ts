import { expect, test } from '@playwright/test';
import { startNotebook, syncCode, writeNote } from './helpers';

test.describe('core note flows', () => {
  test('landing page explains the value and starts a notebook with welcome notes', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: /Write it down before it’s gone/ }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Never lose a thought' })).toBeVisible();
    await startNotebook(page);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Your notebook is ready' }),
    ).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '3 notes' })).toBeVisible();
    // Home now offers to reopen instead of creating a second notebook.
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Open my notes' }).first()).toBeVisible();
  });

  test('writes a note, autosaves it, and keeps it after a reload', async ({ page }) => {
    await startNotebook(page);
    const url = await writeNote(page, 'Lecture 7: cell biology', 'Mitochondria make ATP.');
    await expect(page.getByRole('link', { name: /Lecture 7: cell biology/ })).toBeVisible();
    await expect(page.locator('#note-stats')).toContainText('3 words');
    await page.goto(url.replace('?new=1', ''));
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
      'Lecture 7: cell biology',
    );
    await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toHaveValue(
      'Mitochondria make ATP.',
    );
  });

  test('saves when you click straight to another note', async ({ page }) => {
    await startNotebook(page);
    await writeNote(page, 'First', 'one');
    const body = page.getByRole('textbox', { name: 'Note', exact: true });
    await body.fill('one two three changed');
    await page.getByRole('link', { name: /Study checklist/ }).click();
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
      'Study checklist (example)',
    );
    await page.getByRole('link', { name: /^First/ }).click();
    await expect(body).toHaveValue('one two three changed');
  });

  test('searches titles and text with highlighted matches', async ({ page }) => {
    await startNotebook(page);
    await writeNote(
      page,
      'Groceries',
      `${'Bread, eggs, butter, apples, rice, '.repeat(4)}oat milk, 50% dark chocolate`,
    );
    await page.goto('/notes');
    const search = page.getByRole('searchbox', { name: 'Search notes' });
    await search.fill('chocolate');
    await expect(page).toHaveURL(/q=chocolate/);
    await expect(
      page.getByRole('status').filter({ hasText: '1 note match “chocolate”' }),
    ).toBeVisible();
    await expect(page.locator('.note-list mark').first()).toHaveText(/chocolate/i);
    await search.fill('50%');
    await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible();
    await search.fill('xylophone');
    await expect(page.getByText('Nothing matches “xylophone”.')).toBeVisible();
    await page.getByRole('link', { name: 'Clear search' }).click();
    await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible();
  });

  test('pins a note to the top and unpins it', async ({ page }) => {
    await startNotebook(page);
    await page.getByRole('link', { name: /Study checklist/ }).click();
    const pin = page.getByRole('button', { name: 'Pin note' });
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    const titles = () => page.locator('.note-list__title, .note-link__title').allInnerTexts();
    await expect(page.locator('.note-list li').nth(1)).toContainText('Pinned: Study checklist');
    expect((await titles()).slice(0, 2).every((t) => t.startsWith('Pinned'))).toBe(true);
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.note-list li').last()).toContainText('Study checklist');
    await expect(page.locator('.note-list li').last()).not.toContainText('Pinned');
  });

  test('deletes a note with an Undo', async ({ page }) => {
    await startNotebook(page);
    await writeNote(page, 'Throwaway', 'bye');
    await page.getByRole('button', { name: 'Delete note' }).click();
    await expect(page).toHaveURL(/\/notes\?deleted=/);
    await expect(page.getByText('Note moved to the trash.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Throwaway/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Throwaway');
    await expect(page.getByRole('link', { name: /Throwaway/ })).toBeVisible();
  });

  test('downloads every note as Markdown', async ({ page }) => {
    await startNotebook(page);
    await writeNote(page, 'Exported', 'Take me with you');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: /Download all/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^writr-notes-\d{4}-\d{2}-\d{2}\.md$/);
    const text = await (await file.createReadStream()).toArray();
    const markdown = Buffer.concat(text).toString('utf8');
    expect(markdown).toContain('## Exported');
    expect(markdown).toContain('Take me with you');
  });

  test('a sync code opens the same notebook in another browser', async ({ page, browser }) => {
    await startNotebook(page);
    await writeNote(page, 'Synced thought', 'from device one');
    const code = await syncCode(page);

    const other = await browser.newContext();
    const phone = await other.newPage();
    await phone.goto('/sync');
    await phone
      .getByRole('textbox', { name: 'Sync code' })
      .fill(code.toLowerCase().replaceAll('-', ' '));
    await phone.getByRole('button', { name: 'Open notebook' }).click();
    await expect(phone).toHaveURL(/\/notes$/);
    await expect(phone.getByRole('link', { name: /Synced thought/ })).toBeVisible();
    await other.close();
  });

  test('rejects malformed and unknown sync codes accessibly', async ({ page }) => {
    await page.goto('/sync');
    const input = page.getByRole('textbox', { name: 'Sync code' });
    await input.fill('hello');
    await page.getByRole('button', { name: 'Open notebook' }).click();
    await expect(page.getByRole('alert')).toContainText('doesn’t look like a sync code');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill('WRTR-0000-0000-0000-0000');
    await page.getByRole('button', { name: 'Open notebook' }).click();
    await expect(page.getByRole('alert')).toContainText('No notebook uses that code');
  });

  test('forgetting the notebook on this device signs the browser out', async ({ page }) => {
    await startNotebook(page);
    await page.goto('/sync');
    await page.getByRole('button', { name: 'Forget on this device' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: 'Start writing, free' })).toBeVisible();
    await page.goto('/notes');
    await expect(page).toHaveURL(/\/\?missing=1$/);
    await expect(page.getByRole('status')).toContainText('couldn’t find a notebook');
  });

  test('theme choice persists across reloads', async ({ page }) => {
    await page.goto('/');
    // The action sets the cookie; the revalidation after it proves the browser stored it.
    const saved = () => page.waitForResponse((r) => r.url().includes('/_.data') && r.ok());
    let done = saved();
    await page.getByRole('radio', { name: 'Dark' }).check();
    await done;
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    done = saved();
    await page.getByRole('radio', { name: 'System' }).check();
    await done;
    await page.reload();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  });

  test('unknown pages and notes show a friendly 404', async ({ page }) => {
    const res = await page.goto('/nope');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await startNotebook(page);
    const missing = await page.goto('/notes/00000000-0000-4000-8000-000000000000');
    expect(missing?.status()).toBe(404);
  });
});

test.describe('REST API (kept from the 2022 Express app)', () => {
  test('creates, reads, updates and deletes notes in the cookie notebook', async ({ page }) => {
    const anon = await page.request.get('/api/notes');
    expect(anon.status()).toBe(401);
    await startNotebook(page);
    const api = page.request;
    const created = await api.post('/api/notes', { data: { title: 'From API', body: 'curl' } });
    expect(created.status()).toBe(201);
    const { note } = (await created.json()) as { note: { id: string; notebookId?: string } };
    expect(note.notebookId).toBeUndefined();
    const listed = (await (await api.get('/api/notes?q=curl')).json()) as {
      notes: { title: string }[];
    };
    expect(listed.notes.map((n) => n.title)).toEqual(['From API']);
    const put = await api.put(`/api/notes/${note.id}`, { data: { title: 'Edited', body: 'x' } });
    expect(((await put.json()) as { note: { title: string } }).note.title).toBe('Edited');
    expect((await api.post('/api/notes', { data: { title: 'x'.repeat(201) } })).status()).toBe(400);
    expect((await api.delete(`/api/notes/${note.id}`)).status()).toBe(200);
    expect((await api.get(`/api/notes/${note.id}`)).status()).toBe(404);
    expect((await api.get('/api/notes/not-a-uuid')).status()).toBe(404);
  });

  test('health check reports the database', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.ok()).toBe(true);
    expect(await res.json()).toMatchObject({ ok: true });
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('starting, writing and saving still work with plain forms', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start writing, free' }).click();
    await expect(page).toHaveURL(/\/notes/);
    await page.getByRole('button', { name: 'New note' }).first().click();
    await page.getByRole('textbox', { name: 'Title' }).fill('No JS needed');
    await page.getByRole('textbox', { name: 'Note', exact: true }).fill('Progressive enhancement');
    await page.getByRole('button', { name: /^Save/ }).click();
    await expect(page.getByRole('link', { name: /No JS needed/ })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('No JS needed');
  });
});
