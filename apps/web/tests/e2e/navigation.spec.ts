import { expect, test } from '@playwright/test';
import { logIn } from './support/helpers';

test.describe('in-app navigation', () => {
  test('moving between app pages waits on no server round trip', async ({ page }) => {
    await logIn(page, 'aarav@sample.test');
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aarav');
    await page.waitForLoadState('networkidle');

    // Loader data (`.data`) requests block the page change; cached pages must not make one.
    const blocking: string[] = [];
    page.on('request', (r) => {
      if (new URL(r.url()).pathname.endsWith('.data')) blocking.push(r.url());
    });
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('link', { name: /^Messages/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Messages/ })).toBeVisible();
    await nav.getByRole('link', { name: /^Today/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aarav');
    await page.waitForLoadState('networkidle');
    expect(blocking).toEqual([]);
  });
});
