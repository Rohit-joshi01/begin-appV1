import { expect, test } from '@playwright/test';
import { logIn, signUpInUi, uniqueEmail } from './support/helpers';

test.describe('sign up, log in and onboarding', () => {
  test('protected pages send visitors to log in and back', async ({ page }) => {
    await page.goto('/app/people');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fpeople/);
  });

  test('a new student signs up, makes a page and lands on Today', async ({ page }) => {
    await signUpInUi(page, 'Riya Sen');
    // It decides where "Finish" goes. No retry needed: the choice counts even before the app loads.
    await page.getByRole('radio', { name: /I want to join a team/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Make your page' })).toBeVisible();
    // Finishing with required fields empty stays here and says what is missing.
    await page.getByRole('button', { name: 'Finish my page' }).click();
    await expect(page.getByText('Fill in College, Year, Branch, Bio and Skills.')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'College' })).toBeFocused();

    await page.getByRole('combobox', { name: 'College' }).fill('galgotias');
    await page.getByRole('option', { name: 'Galgotias University', exact: true }).click();
    await page.getByRole('textbox', { name: 'Branch' }).fill('ECE');
    await page.getByRole('textbox', { name: 'Year' }).fill('2nd');
    await page.getByRole('textbox', { name: 'Bio' }).fill('Robots and small circuits.');
    await page.getByRole('textbox', { name: 'Skills' }).fill('arduino');
    await page.getByRole('textbox', { name: 'Skills' }).press('Enter');
    await expect(page.getByText(/^Fill in/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Finish my page' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Riya');
  });

  test('joining a team never leads to Start a venture, even when tapped while loading', async ({
    page,
  }) => {
    await signUpInUi(page, 'Early Tapper');
    // Hold the app's JavaScript back: the page is the server's HTML only, as on a slow phone.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/assets\/.+\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/onboarding', { waitUntil: 'commit' });
    const join = page.getByRole('radio', { name: /I want to join a team/ });
    await join.click();
    await expect(join).toBeChecked();

    // The app loads; the tap still counts, and so does Continue.
    release();
    await page.waitForLoadState('networkidle');
    await expect(join).toBeChecked();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Make your page' })).toBeVisible();
    await page.getByRole('combobox', { name: 'College' }).fill('galgotias');
    await page.getByRole('option', { name: 'Galgotias University', exact: true }).click();
    await page.getByRole('textbox', { name: 'Year' }).fill('1st');
    await page.getByRole('textbox', { name: 'Branch' }).fill('CSE');
    await page.getByRole('textbox', { name: 'Bio' }).fill('Looking for a team.');
    await page.getByRole('textbox', { name: 'Skills' }).fill('python');
    await page.getByRole('textbox', { name: 'Skills' }).press('Enter');
    await page.getByRole('button', { name: 'Finish my page' }).click();
    await expect(page).toHaveURL(/\/app$/);
  });

  test('Continue pressed before the app loads keeps the choice', async ({ page }) => {
    await signUpInUi(page, 'Quick Continue');
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/assets\/.+\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/onboarding', { waitUntil: 'commit' });
    await page.getByRole('radio', { name: /I want to join a team/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    // Without the app, the form still goes to the next step, carrying the choice.
    await expect(page).toHaveURL(/\/onboarding\?start=join/);
    release();
    await expect(page.getByRole('heading', { name: 'Make your page' })).toBeVisible();
  });

  test('log in with a wrong password shows why, then works', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('meera@sample.test');
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('That email and password do not match.')).toBeVisible();
    await logIn(page, 'meera@sample.test');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Meera');
  });

  test('sign-up works before JavaScript loads (server form action)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/signup');
    await page.getByLabel('Full name').fill('No Script');
    await page.getByLabel('College email').fill(uniqueEmail('nojs'));
    await page.getByLabel('Password').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await context.close();
  });

  test('log out ends the session @mobile', async ({ page }) => {
    await logIn(page, 'farhan@sample.test');
    await page.goto('/app/settings');
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/$|\/login/);
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);
  });
});
