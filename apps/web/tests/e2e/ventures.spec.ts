import { expect, test } from '@playwright/test';
import { signUpWithPage } from './support/helpers';

test.describe('ventures, open calls and requests', () => {
  test('two students go from a new venture to a conversation', async ({ browser }) => {
    const ownerCtx = await browser.newContext();
    const owner = await ownerCtx.newPage();
    await signUpWithPage(owner, 'Kabir Shah');
    const helperCtx = await browser.newContext();
    const helper = await helperCtx.newPage();
    const helperEmail = await signUpWithPage(helper, 'Tara Bose', {
      skills: ['figma'],
      // Came to join a team, so asks can be answered.
      headline: 'CSE · 2nd year · Open to join',
    });

    // Create the venture through the form.
    await owner.goto('/app/ventures/new');
    await owner.getByRole('textbox', { name: 'Name' }).fill('Washr');
    await owner
      .getByRole('textbox', { name: /One line about it/ })
      .fill('Laundry slots for hostels');
    await owner.getByRole('radio', { name: 'Building MVP' }).click();
    await owner.getByRole('button', { name: 'Create the page' }).click();
    await expect(owner).toHaveURL(/\/app\/ventures\?v=/);
    await expect(owner.getByRole('heading', { name: 'Washr' }).first()).toBeVisible();

    // Post an ask.
    await owner.getByRole('button', { name: 'Post an ask' }).first().click();
    const dialog = owner.getByRole('dialog');
    await dialog.getByLabel(/What do you need/).fill('Design the booking screen');
    await dialog.getByRole('button', { name: 'Post the ask' }).click();
    await expect(owner).toHaveURL(/\/app\/open-calls/);
    await expect(owner.getByRole('heading', { name: 'Design the booking screen' })).toBeVisible();

    // It is the owner's own ask: there is nothing to answer.
    await expect(owner.getByRole('button', { name: 'Close this ask' })).toBeVisible();
    await expect(owner.getByRole('button', { name: 'I can help' })).toHaveCount(0);
    await expect(owner.getByRole('link', { name: 'See the venture' })).toHaveCount(0);
    await expect(owner.getByRole('link', { name: 'Talk about it' })).toHaveCount(0);

    await owner.goto('/app/ventures');

    // Invite the helper by email.
    await owner.getByLabel('Invite someone to the team').fill(helperEmail);
    await owner.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(owner.getByText(`${helperEmail} is invited.`)).toBeVisible();

    // The owner sees it under Sent.
    await owner.goto('/app/requests?tab=sent');
    await expect(owner.getByText(helperEmail, { exact: false })).toBeVisible();

    // The request is waiting for the helper, who accepts it.
    await helper.goto('/app/requests');
    await expect(helper.getByText('Kabir Shah invited you to join Washr')).toBeVisible();
    await helper.getByRole('button', { name: 'Accept' }).click();
    await expect(helper.getByText(/You are on the Washr team now/)).toBeVisible();

    // Not on the page yet: the helper sees why, the owner adds them.
    await helper.goto('/app/open-calls');
    await expect(helper.getByText(/not on its page yet/)).toBeVisible();
    await owner.goto('/app/ventures');
    await owner.getByRole('button', { name: /Add to the page/ }).click();
    await expect(owner.getByRole('button', { name: /Add to the page/ })).toHaveCount(0);

    // The helper takes the ask and starts the conversation.
    await helper.goto('/app/open-calls');
    await helper.getByRole('button', { name: 'I can help' }).click();
    await expect(helper.getByRole('button', { name: 'You are helping' })).toBeVisible();
    await helper.getByRole('link', { name: 'Talk about it' }).click();
    await helper
      .getByRole('textbox', { name: 'Write a message' })
      .fill('I can start this weekend.');
    await helper.getByRole('button', { name: 'Send' }).click();
    // Scoped to the conversation: the thread list also previews the last message.
    await expect(
      helper
        .getByRole('region', { name: 'Design the booking screen' })
        .getByText('I can start this weekend.'),
    ).toBeVisible();

    await owner.goto('/app/messages');
    await owner.getByRole('radio', { name: 'Open call threads' }).click();
    await owner.getByText('Design the booking screen').first().click();
    await expect(
      owner
        .getByRole('region', { name: 'Design the booking screen' })
        .getByText('I can start this weekend.'),
    ).toBeVisible();

    await ownerCtx.close();
    await helperCtx.close();
  });

  test('a venture on Explore is visible to a stranger until it is taken off', async ({
    browser,
  }) => {
    const ownerCtx = await browser.newContext();
    const owner = await ownerCtx.newPage();
    await signUpWithPage(owner, 'Rhea Nair');
    const strangerCtx = await browser.newContext();
    const stranger = await strangerCtx.newPage();
    await signUpWithPage(stranger, 'Omar Khan');
    const name = `Tiffin ${Date.now().toString(36)}`;

    // Team-only by default.
    await owner.goto('/app/ventures/new');
    await owner.getByRole('textbox', { name: 'Name' }).fill(name);
    await owner.getByRole('textbox', { name: /One line about it/ }).fill('Shared lunch runs');
    await owner.getByRole('button', { name: 'Create the page' }).click();
    await expect(owner).toHaveURL(/\/app\/ventures\?v=/);
    const search = `/app/ventures?tab=explore&q=${encodeURIComponent(name)}`;
    await stranger.goto(search);
    await expect(stranger.getByText('No ventures match')).toBeVisible();

    await owner.getByRole('switch', { name: 'Show on Explore' }).click();
    await expect(owner.getByText(`${name} is on Explore now.`)).toBeVisible();
    await stranger.reload();
    await expect(stranger.getByRole('article', { name })).toBeVisible();

    // On a phone the page opens over the list and fits the screen.
    const desktop = stranger.viewportSize();
    await stranger.setViewportSize({ width: 360, height: 740 });
    await stranger.getByRole('button', { name: new RegExp(name) }).click();
    await expect(stranger.getByRole('link', { name: 'Message Rhea' })).toBeVisible();
    expect(
      await stranger.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    if (desktop) await stranger.setViewportSize(desktop);

    await stranger.getByRole('button', { name: "See Rhea's page" }).click();
    await expect(stranger.getByRole('dialog', { name: "Rhea Nair's page" })).toBeVisible();

    await owner.getByRole('switch', { name: 'Show on Explore' }).click();
    await expect(owner.getByText(/is off Explore/)).toBeVisible();
    await stranger.goto(search);
    await expect(stranger.getByText('No ventures match')).toBeVisible();

    await ownerCtx.close();
    await strangerCtx.close();
  });

  test('empty screens explain what to do next', async ({ page }) => {
    await signUpWithPage(page, 'Empty Screens');
    await page.goto('/app/requests');
    await expect(page.getByText('Nothing waiting at your gate')).toBeVisible();
    await page.goto('/app/open-calls');
    await expect(page.getByText('No open calls yet')).toBeVisible();
    await page.goto('/app/messages');
    await expect(page.getByText('No conversations yet')).toBeVisible();
    await page.getByRole('radio', { name: 'Open call threads' }).click();
    await expect(page.getByText('Your seat is saved')).toBeVisible();
  });

  test('my page saves profile details @mobile', async ({ page }) => {
    await signUpWithPage(page, 'Neel Das');
    await page.goto('/app/me');
    const college = page.getByRole('combobox', { name: 'College' });
    await college.fill('iit bombay');
    await page.getByRole('option', { name: /IIT Bombay/ }).click();
    await page.getByRole('button', { name: 'Save my page' }).click();
    await expect(page.getByText('Everything is saved.')).toBeVisible();
    await page.reload();
    await expect(college).toHaveValue('Indian Institute of Technology Bombay (IIT Bombay)');
  });
});
