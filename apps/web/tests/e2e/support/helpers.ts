import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { SAMPLE_PASSWORD } from './seed';

let counter = 0;

export function uniqueEmail(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}@e2e.test`;
}

/** Signs up through the real form and lands on onboarding. */
export async function signUpInUi(page: Page, name: string, email = uniqueEmail('student')) {
  await page.goto('/signup');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('College email').fill(email);
  await page.getByLabel('Password').fill('e2e-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  return email;
}

/** Fast path for tests that are not about onboarding: account + minimal page via the API. */
export async function signUpWithPage(
  page: Page,
  name: string,
  extra: { skills?: string[]; headline?: string } = {},
) {
  const email = uniqueEmail('member');
  const request: APIRequestContext = page.request;
  const res = await request.post('/api/auth/sign-up/email', {
    data: { name, email, password: 'e2e-password-123' },
    headers: {
      origin: new URL(page.url() === 'about:blank' ? 'http://localhost:4173' : page.url()).origin,
    },
  });
  expect(res.ok()).toBeTruthy();
  const username = `${name.toLowerCase().replace(/[^a-z]+/g, '_')}_${Math.random().toString(36).slice(2, 7)}`;
  expect(
    (
      await request.post('/api/v1/profiles/me', {
        data: { username, headline: extra.headline ?? 'CSE · 2nd year', isPublic: true },
      })
    ).ok(),
  ).toBeTruthy();
  for (const skill of extra.skills ?? []) {
    expect(
      (await request.post('/api/v1/profiles/me/skills', { data: { name: skill } })).ok(),
    ).toBeTruthy();
  }
  return email;
}

export async function logIn(page: Page, email: string, password = SAMPLE_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/app/);
}
