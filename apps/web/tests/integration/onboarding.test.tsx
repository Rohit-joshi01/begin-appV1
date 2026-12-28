/** @vitest-environment jsdom */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { afterOnboarding, Onboarding, parseStart } from '~/features/onboarding/Onboarding';
import { fetchMyProfile } from '~/features/profile/api';
import { DEFAULT_EXTRAS } from '~/stores/local';
import { startBackend, type Backend } from './support/backend';
import { renderScreen } from './support/render';

let backend: Backend;

beforeAll(async () => {
  backend = await startBackend();
});

afterAll(() => {
  backend.cleanup();
});

async function openPageStep(name: string) {
  const { user, api } = await backend.user(name);
  const me = { id: user.id, name: user.name, email: user.email };
  renderScreen(<Onboarding user={{ id: me.id, name: me.name }} profile={null} />, {
    api,
    user: me,
    path: '/app/onboarding',
  });
  const ui = userEvent.setup();
  await ui.click(await screen.findByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Make your page' });
  return { ui, api };
}

const college = () => screen.getByRole('combobox', { name: 'College' });

describe('How are you starting?', () => {
  it('sends only "I have an idea" on to Start a venture', () => {
    expect(afterOnboarding('idea')).toBe('/app/ventures/new');
    expect(afterOnboarding('join')).toBe('/app');
    expect(parseStart('join')).toBe('join');
    expect(parseStart('both')).toBeNull();
    expect(parseStart('venture')).toBeNull();
    expect(parseStart(null)).toBeNull();
  });

  it('offers exactly two choices, and one is picked even if "Both" was saved before', async () => {
    const { user, api } = await backend.user('Both Before');
    const me = { id: user.id, name: user.name, email: user.email };
    localStorage.setItem(
      'begin-local',
      JSON.stringify({
        state: {
          saved: {},
          extras: { [me.id]: { ...DEFAULT_EXTRAS, year: '3rd', start: 'both' } },
        },
        version: 1,
      }),
    );
    renderScreen(<Onboarding user={{ id: me.id, name: me.name }} profile={null} />, {
      api,
      user: me,
      path: '/app/onboarding',
    });
    const radios = await screen.findAllByRole('radio');
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(['idea', 'join']);
    const ui = userEvent.setup();
    await ui.click(screen.getByRole('button', { name: 'Continue' }));
    // The saved year is filled in, so the old choice was read too.
    expect(await screen.findByRole('textbox', { name: 'Year' })).toHaveValue('3rd');
    await ui.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('radio', { name: /I have an idea/ })).toBeChecked();
  });

  it('opens on the second step with the choice the first step sent before the app loaded', async () => {
    const { user, api } = await backend.user('Url Starter');
    const me = { id: user.id, name: user.name, email: user.email };
    renderScreen(
      <Onboarding user={{ id: me.id, name: me.name }} profile={null} initialStart="join" />,
      { api, user: me, path: '/app/onboarding' },
    );
    expect(await screen.findByRole('heading', { name: 'Make your page' })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('radio', { name: /I want to join a team/ })).toBeChecked();
  });

  it('picks with the keyboard like any radio group', async () => {
    const { user, api } = await backend.user('Key Picker');
    const me = { id: user.id, name: user.name, email: user.email };
    renderScreen(<Onboarding user={{ id: me.id, name: me.name }} profile={null} />, {
      api,
      user: me,
      path: '/app/onboarding',
    });
    const ui = userEvent.setup();
    const idea = await screen.findByRole('radio', { name: /I have an idea/ });
    expect(idea).toBeChecked();
    await ui.click(idea);
    await ui.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: /I want to join a team/ })).toBeChecked();
  });
});

describe('Make your page', () => {
  it('will not finish until every required field is filled in', async () => {
    const { ui, api } = await openPageStep('Riya Sen');
    // No sample number in Weekly hours.
    expect(
      screen.getByRole('spinbutton', { name: 'Weekly hours you can give' }),
    ).not.toHaveAttribute('placeholder');
    for (const name of ['College', 'Year', 'Branch', 'Bio']) {
      expect(
        screen.getByRole(name === 'College' ? 'combobox' : 'textbox', { name }),
      ).toBeRequired();
    }

    await ui.click(screen.getByRole('button', { name: 'Finish my page' }));
    expect(
      await screen.findByText('Fill in College, Year, Branch, Bio and Skills.'),
    ).toBeInTheDocument();
    // The first field that needs filling gets the focus, and says what it needs.
    await waitFor(() => {
      expect(college()).toHaveFocus();
    });
    expect(college()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Add at least one skill: type it and press Enter')).toBeInTheDocument();

    // Picking a college from the list.
    await ui.type(college(), 'galgot');
    const list = screen.getByRole('listbox', { name: 'College' });
    await ui.click(within(list).getByRole('option', { name: 'Galgotias University' }));
    expect(college()).toHaveValue('Galgotias University');
    await ui.type(screen.getByRole('textbox', { name: 'Year' }), '2nd');
    await ui.type(screen.getByRole('textbox', { name: 'Branch' }), 'ECE');
    await ui.type(screen.getByRole('textbox', { name: 'Bio' }), 'Building robots.');
    // The summary keeps up as fields are filled.
    expect(screen.getByText('Fill in Skills.')).toBeInTheDocument();
    expect(await fetchMyProfile(api)).toBeNull();

    await ui.type(screen.getByRole('textbox', { name: 'Skills' }), 'arduino{Enter}');
    expect(screen.queryByText(/^Fill in/)).not.toBeInTheDocument();
    await ui.click(screen.getByRole('button', { name: 'Finish my page' }));
    await waitFor(async () => {
      expect(await fetchMyProfile(api)).toMatchObject({ location: 'Galgotias University' });
    });
  });

  it('takes a college that is not on the list through Other', async () => {
    const { ui, api } = await openPageStep('Kabir Das');
    await ui.click(college());
    await ui.keyboard('{ArrowDown}');
    await ui.type(college(), 'zz unlisted');
    expect(screen.getByText('No college matches. Pick Other to type it.')).toBeInTheDocument();
    await ui.keyboard('{Enter}');
    expect(college()).toHaveValue('Other: my college isn’t listed');

    const own = screen.getByRole('textbox', { name: 'Your college’s name' });
    expect(own).toHaveFocus();
    await ui.click(screen.getByRole('button', { name: 'Finish my page' }));
    expect(own).toHaveAttribute('aria-invalid', 'true');

    await ui.type(own, 'Hill Valley Institute');
    await ui.type(screen.getByRole('textbox', { name: 'Year' }), '1st');
    await ui.type(screen.getByRole('textbox', { name: 'Branch' }), 'ME');
    await ui.type(screen.getByRole('textbox', { name: 'Bio' }), 'Cars.');
    await ui.type(screen.getByRole('textbox', { name: 'Skills' }), 'cad{Enter}');
    await ui.click(screen.getByRole('button', { name: 'Finish my page' }));
    await waitFor(async () => {
      expect(await fetchMyProfile(api)).toMatchObject({ location: 'Hill Valley Institute' });
    });
  });
});
