import { expect, test } from '@playwright/test';
import { signUpWithPage } from './support/helpers';

test.describe('likes, saved posts and deleting', () => {
  test("a stranger likes and saves a team's ask; the owner is told, then deletes it", async ({
    browser,
  }) => {
    const ownerCtx = await browser.newContext();
    const owner = await ownerCtx.newPage();
    await signUpWithPage(owner, 'Ishaan Rao');
    const strangerCtx = await browser.newContext();
    const stranger = await strangerCtx.newPage();
    await signUpWithPage(stranger, 'Lena Fox');
    const name = `Cyclr ${Date.now().toString(36)}`;
    const call = `Map the bike stands ${Date.now().toString(36)}`;

    // A venture on Explore with one open call.
    await owner.goto('/app/ventures/new');
    await owner.getByRole('textbox', { name: 'Name' }).fill(name);
    await owner.getByRole('textbox', { name: /One line about it/ }).fill('Campus bike sharing');
    await owner.getByRole('button', { name: 'Create the page' }).click();
    await expect(owner).toHaveURL(/\/app\/ventures\?v=/);
    await owner.getByRole('switch', { name: 'Show on Explore' }).click();
    await expect(owner.getByText(`${name} is on Explore now.`)).toBeVisible();
    await owner.getByRole('button', { name: 'Post an ask' }).first().click();
    await owner
      .getByRole('dialog')
      .getByLabel(/What do you need/)
      .fill(call);
    await owner.getByRole('dialog').getByRole('button', { name: 'Post the ask' }).click();
    await expect(owner.getByRole('heading', { name: call })).toBeVisible();

    // The stranger saves it from Today; Saved in Settings has it, even after a reload.
    await stranger.goto('/app');
    const post = stranger.getByRole('article', { name: `${name}: ${call}` });
    await post.getByRole('button', { name: 'Save' }).click();
    await expect(post.getByRole('button', { name: 'Saved' })).toBeVisible();
    await post.getByRole('button', { name: 'Like' }).click();
    await expect(post.getByRole('button', { name: 'Liked' })).toBeVisible();
    await stranger.goto('/app/settings');
    const saved = stranger.getByRole('region', { name: 'Saved' });
    await expect(saved.getByRole('link', { name: new RegExp(call) })).toBeVisible();

    // The owner hears about the like in Updates, and the link opens the ask.
    await owner.goto('/app/updates');
    await owner.getByRole('link', { name: `Lena Fox liked your ask: ${call}` }).click();
    await expect(owner).toHaveURL(/\/app\/open-calls\?ask=/);
    await expect(owner.getByRole('heading', { name: call })).toBeVisible();

    // The owner deletes the ask from the ⋯ menu on its card in Today.
    await owner.goto('/app');
    await owner
      .getByRole('button', { name: `More for the ask ${call}` })
      .first()
      .click();
    await owner.getByRole('menuitem', { name: 'Delete ask' }).click();
    await owner
      .getByRole('dialog', { name: 'Delete this ask?' })
      .getByRole('button', { name: 'Delete ask' })
      .click();
    await expect(owner.getByText('Ask deleted.')).toBeVisible();
    await expect(owner.getByRole('button', { name: `More for the ask ${call}` })).toHaveCount(0);
    await expect(owner).toHaveURL(/\/app$/);

    await stranger.reload();
    await expect(saved.getByText(call)).toHaveCount(0);

    // Then the venture, from its page.
    await owner.goto('/app/ventures');
    await owner.getByRole('button', { name: 'Delete venture' }).click();
    await owner
      .getByRole('dialog', { name: `Delete ${name}?` })
      .getByRole('button', { name: 'Delete venture' })
      .click();
    await expect(owner.getByText('Venture deleted.')).toBeVisible();
    await expect(owner.getByText('No ventures yet')).toBeVisible();

    await ownerCtx.close();
    await strangerCtx.close();
  });
});
