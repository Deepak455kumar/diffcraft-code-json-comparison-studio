import { expect, test } from '@playwright/test';

const REQUIRED_VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1600, height: 900 },
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 700 }
];

async function replaceEditorText(page, testId, newText) {
  const editor = page.getByTestId(testId);
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  if (newText.length > 0) {
    await editor.fill(newText);
  }
}

test.describe('DiffCraft v0.1.0 — End-to-End Browser Verification', () => {
  test('1–4. loads application, toggles Light/Dark mode, persists theme, and stores no user code', async ({
    page
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /See every change/i })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const storageKeys = await page.evaluate(() => Object.keys(window.localStorage));
    expect(storageKeys).toEqual(['diffcraft-theme']);
  });

  test('5, 6, 9, 10, 11. supports Text & Code modes, real typing, Compare button, statistics, and Ignore Whitespace', async ({
    page
  }) => {
    await page.goto('/');

    await page.getByTestId('mode-text').click();
    await page.getByRole('button', { name: 'Clear Original editor' }).click();
    await page.getByRole('button', { name: 'Clear Modified editor' }).click();

    await replaceEditorText(page, 'original-editor', 'alpha\nbeta value\ngamma');
    await replaceEditorText(page, 'modified-editor', 'alpha\n  beta   value  \ngamma');

    await page.getByTestId('compare-button').click();
    await expect(page.getByTestId('stat-changed')).toHaveText('2');
    await expect(page.getByTestId('stat-added')).toHaveText('+1');
    await expect(page.getByTestId('stat-removed')).toHaveText('−1');
    await expect(page.getByTestId('stat-similarity')).toHaveText('67%');

    // Enable Ignore Whitespace -> differences collapse to 0 while preserving raw editor text
    await page.getByTestId('toggle-ignore-whitespace').click();
    await expect(page.getByTestId('stat-changed')).toHaveText('0');
    await expect(page.getByTestId('stat-similarity')).toHaveText('100%');
    await expect(page.getByTestId('change-insights-panel')).toContainText(/whitespace-only differences/i);

    // Switch to Code mode + Python syntax highlighting without losing editor content
    await page.getByTestId('mode-code').click();
    await page.getByTestId('language-select').selectOption('python');
    await expect(page.getByTestId('original-editor')).toContainText('beta value');
  });

  test('7 & 8. supports JSON structural comparison, sample loading, key-order invariance, and invalid JSON errors', async ({
    page
  }) => {
    await page.goto('/');

    await page.getByTestId('mode-json').click();
    await page.getByTestId('toolbar-load-sample').click();

    await expect(page.getByTestId('json-structural-panel')).toBeVisible();
    await expect(page.getByTestId('json-structural-panel')).toContainText('$.supportedModes[2]');
    await expect(page.getByTestId('json-structural-panel')).toContainText('$.timeoutMs');

    // Test invalid JSON reporting
    await page.getByRole('button', { name: 'Clear Original editor' }).click();
    await replaceEditorText(page, 'original-editor', '{ "broken": ');
    await expect(page.getByTestId('json-error-alert')).toBeVisible();

    // Test key-order invariance
    await page.getByRole('button', { name: 'Clear Original editor' }).click();
    await page.getByRole('button', { name: 'Clear Modified editor' }).click();
    await replaceEditorText(page, 'original-editor', '{"b": 2, "a": 1}');
    await replaceEditorText(page, 'modified-editor', '{\n  "a": 1,\n  "b": 2\n}');
    await expect(page.getByTestId('json-identical-status')).toBeVisible();
    await expect(page.getByTestId('stat-changed')).toHaveText('0');
    await expect(page.getByTestId('stat-similarity')).toHaveText('100%');
  });

  test('12, 13, 14. supports Side-by-Side toggle, Unified view, and local Export Diff download', async ({
    page
  }) => {
    await page.goto('/');

    await expect(page.getByTestId('side-by-side-view')).toBeVisible();
    await page.getByTestId('toggle-side-by-side').click();
    await expect(page.getByTestId('unified-diff-view')).toBeVisible();
    await expect(page.getByTestId('unified-diff-view')).toContainText('items.reduce');

    // Verify local download on Export Diff
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-diff-button').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('diffcraft-code-javascript.diff');
    await expect(page.getByTestId('export-notice')).toBeVisible();
  });

  test('15. renders cleanly across all 7 required desktop, tablet, and mobile viewports without horizontal overflow', async ({
    page
  }) => {
    await page.goto('/');

    for (const vp of REQUIRED_VIEWPORTS) {
      await page.setViewportSize(vp);
      await expect(page.getByRole('heading', { name: /See every change/i })).toBeVisible();

      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth + 1;
      });
      expect(hasOverflow, `Unexpected horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
