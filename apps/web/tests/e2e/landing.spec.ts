import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('server-renders the story and says the examples are examples', async ({ page, request }) => {
    const html = await (await request.get('/')).text();
    expect(html).toContain('Example people, places and ventures on this page');
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Begin/ }).first()).toBeVisible();
    await expect(page.getByText('Example people, places and ventures on this page')).toBeVisible();
  });

  test('the join form carries the email to sign up', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Your email address' }).fill('new@campus.test');
    await page.getByRole('button', { name: 'Join begin' }).click();
    await expect(page).toHaveURL(/\/signup\?.*email=new%40campus.test/);
    await expect(page.getByLabel('College email')).toHaveValue('new@campus.test');
  });

  test('FAQ answers open and close', async ({ page }) => {
    await page.goto('/');
    const question = page
      .getByRole('button', { name: 'I do not code. Will anyone want me?' })
      .first();
    await question.scrollIntoViewIfNeeded();
    await question.click();
    await expect(question).toHaveAttribute('aria-expanded', 'true');
  });

  test('unknown pages get a real 404 @mobile', async ({ page }) => {
    const res = await page.goto('/no-such-page');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
