import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('server-renders the story and says the examples are examples', async ({ page, request }) => {
    const html = await (await request.get('/')).text();
    expect(html).toContain('Example people, places and ventures on this page');
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Begin/ }).first()).toBeVisible();
    await expect(page.getByText('Example people, places and ventures on this page')).toBeVisible();
  });

  test('the curtain lifts once, and the empty place is filled as you scroll on', async ({
    page,
  }) => {
    await page.goto('/');
    const curtain = page.locator('[data-curtain]');
    await expect(curtain).toBeVisible();
    await expect(curtain).toBeHidden();
    const place = page.getByRole('button', { name: /for the empty place|Meet someone else/ });
    await page.mouse.move(5, 5);
    await page.mouse.wheel(0, 500);
    await expect(place).toHaveAccessibleName(/Meet someone else$/);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(curtain).toBeHidden();
  });

  test('a link to a section opens at that section', async ({ page }) => {
    await page.goto('/#questions');
    await expect(page.locator('#questions')).toBeInViewport();
  });

  test('asking around: the messages fill the gap while the screen holds still', async ({
    page,
  }) => {
    await page.goto('/#lost');
    const section = page.getByRole('region', { name: /^Startups ask everywhere/ });
    const ask = section.getByText('Let me ask around');
    await expect(section).toBeInViewport();
    await expect(ask).toBeHidden();
    await section.evaluate((el) => {
      const end = el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      window.scrollTo({ top: end, behavior: 'instant' });
    });
    await expect(ask).toBeInViewport();
    await expect(section.getByText('Anyone know a designer?')).toBeInViewport();
  });

  test('the squares clear and the app picture stays busy', async ({ page }) => {
    await page.goto('/#how-it-works');
    const app = page.getByRole('img', { name: /^An example of the Today page/ });
    await app.evaluate((el) => {
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    await expect(page.locator('[data-square]').first()).toBeHidden();
    await expect(app).toContainText('I redrew a clinic’s booking screen this week.');
    await expect(app).toContainText('Sent');
  });

  test('six loose pieces become one page while the screen holds still', async ({ page }) => {
    await page.goto('/#places');
    const sheet = page.getByRole('img', { name: /^One page holds the whole search/ });
    const hello = sheet.getByText('Say hello');
    // Whether the last piece is still outside the page it belongs to.
    const away = async () => {
      const [a, b] = [await hello.boundingBox(), await sheet.boundingBox()];
      if (!a || !b) throw new Error('not laid out');
      return a.x > b.x + b.width || a.x + a.width < b.x;
    };
    const scrollTo = (share: number) =>
      sheet.evaluate((el, at) => {
        const run = el.parentElement?.parentElement as HTMLElement;
        const top = run.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: top + at * (run.offsetHeight - window.innerHeight),
          behavior: 'instant',
        });
      }, share);
    await scrollTo(0);
    await expect.poll(away).toBe(true);
    await scrollTo(1);
    await expect.poll(away).toBe(false);
    await expect(sheet).toBeInViewport({ ratio: 1 });
  });

  test('resting the mouse on a closed panel opens it', async ({ page }) => {
    await page.goto('/#highlights');
    const row = page.getByRole('region', { name: 'Everything around the first hello.' });
    const panel = row.getByRole('button', { name: 'Keep the people you like' });
    await expect(panel).toHaveAttribute('aria-expanded', 'false');
    await panel.hover();
    await expect(panel).toHaveAttribute('aria-expanded', 'true');
    await expect(row.getByText('Save someone now and decide later.')).toBeVisible();
    await expect(row.getByText('One plain sentence is enough to start.')).toBeHidden();
  });

  test('pointing at a card turns it to show who made the work', async ({ page }) => {
    await page.goto('/#people');
    const card = page.getByRole('button', { name: /Made by Riya, video maker/ });
    const matrix = () =>
      card.evaluate((el) => getComputedStyle(el.firstElementChild as Element).transform);
    await page.mouse.move(2, 2);
    await expect.poll(matrix).toBe('none');
    await card.hover();
    // Half a turn: the card's width now runs the other way.
    await expect.poll(matrix).toMatch(/^matrix3d\(-1, /);
  });

  test('the wheel glides, and a link glides to its section', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-curtain]')).toBeHidden();
    const y = () => page.evaluate(() => window.scrollY);
    await page.mouse.move(5, 400);
    await page.mouse.wheel(0, 600);
    // Partway first, then all of it.
    await expect.poll(y, { intervals: [20] }).toBeGreaterThan(0);
    expect(await y()).toBeLessThan(600);
    await expect.poll(y).toBe(600);

    await page.mouse.wheel(0, -100);
    await page.getByRole('navigation', { name: 'Main' }).getByText('Questions').click();
    await expect(page).toHaveURL(/#questions$/);
    await expect
      .poll(() => page.locator('#questions').evaluate((el) => el.getBoundingClientRect().top))
      .toBeCloseTo(72, -1);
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
