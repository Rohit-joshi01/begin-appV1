import { expect, test } from '@playwright/test';
import { logIn } from './support/helpers';

test.describe('dashboard and people', () => {
  test('Today shows the campus and links into people @mobile', async ({ page }) => {
    await logIn(page, 'aarav@sample.test');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aarav');
    // Aarav is open to join a team, so Today suggests ventures, not people.
    await expect(page.getByRole('heading', { name: 'Ventures to join' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Meet someone' })).toHaveCount(0);
  });

  test('a student looking for a co-founder meets people on Today', async ({ page }) => {
    await logIn(page, 'ishaan@sample.test');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ishaan');
    await expect(page.getByRole('heading', { name: 'Meet someone' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ventures to join' })).toHaveCount(0);
  });

  test("Today's five ranks real students and opens a profile", async ({ page }) => {
    await logIn(page, 'aarav@sample.test');
    await page.goto('/app/people');
    const dev = page.getByRole('button', { name: "Open Dev Patel's page" });
    await expect(dev).toBeVisible();
    await expect(page.getByText(/Dev can help with (brand design|figma|motion)\b/)).toBeVisible();
    await dev.click();
    const panel = page.getByRole('dialog', { name: "Dev Patel's page" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText('Motion and brand.')).toBeVisible();
    await expect(panel.getByText('figma')).toBeVisible();
    await expect(panel.getByRole('button', { name: /Say hello/ })).toBeVisible();
    // People can be blocked, but there is no report form.
    await expect(panel.getByRole('button', { name: 'Block Dev' })).toBeVisible();
    await expect(panel.getByRole('button', { name: /report/i })).toHaveCount(0);
    // Only posts can be saved, not people.
    await expect(page.getByRole('button', { name: /^Saved?$/ })).toHaveCount(0);
  });

  test('the search bar suggests a word at a time @mobile', async ({ page, isMobile }) => {
    await logIn(page, 'meera@sample.test');
    await page.goto('/app');
    if (isMobile) await page.getByRole('button', { name: 'Search', exact: true }).click();
    const bar = page.getByRole('combobox', { name: /Search people/ });
    const option = (name: string) => page.getByRole('option', { name, exact: true });
    await bar.pressSequentially('pat');
    await option('Patel').click();
    await expect(bar).toHaveValue('Patel ');
    await expect(bar).toBeFocused();
    await bar.pressSequentially('figm');
    await expect(option('Patel figma')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(bar).toHaveValue('Patel figma ');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/search\?q=Patel\+figma/);
    await expect(page.getByRole('region', { name: /People/ }).getByRole('button')).toContainText([
      'Dev Patel',
    ]);
    await expect(page.getByRole('option')).toHaveCount(0);
  });

  test('changing the sentence re-ranks people', async ({ page }) => {
    await logIn(page, 'meera@sample.test');
    await page.goto('/app/people');
    await page.getByLabel('Who you need').selectOption({ label: 'someone who codes' });
    await expect(page.getByText(/Aarav can help with (react|node)\b/)).toBeVisible();
  });

  test('the campus map groups people by skills, not location', async ({ page }) => {
    await logIn(page, 'meera@sample.test');
    await page.goto('/app/people');
    await page.getByRole('radio', { name: 'Campus map' }).click();
    await expect(page.getByText(/not where they are right now/)).toBeVisible();
    await page.getByRole('radio', { name: /Lab/ }).click();
    await expect(page.getByText('Aarav Menon').last()).toBeVisible();
  });
});
