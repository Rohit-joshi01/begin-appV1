/** @vitest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Landing } from '~/features/landing/Landing';

/**
 * The landing page's interactions, in jsdom. Scroll-linked motion is browser-only and is checked
 * in Playwright; here jsdom has no layout, so the page renders in its settled state and every
 * control must still work.
 */

function SignUpProbe() {
  const location = useLocation();
  return <p>Sign-up page {location.search}</p>;
}

function renderLanding(signedIn = false) {
  const router = createMemoryRouter([
    { path: '/', element: <Landing signedIn={signedIn} /> },
    { path: '/signup', element: <SignUpProbe /> },
    { path: '*', element: <p>Elsewhere</p> },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  // jsdom has none of these; the page uses them for the badge, the showcase and font loading.
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  return () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  };
});

describe('landing page', () => {
  it('shows every beat, with its anchor for the nav', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Your startup is one person short.' }),
    ).toBeInTheDocument();
    for (const id of ['lost', 'how-it-works', 'trust', 'give', 'showcase', 'questions', 'join']) {
      expect(document.getElementById(id), id).not.toBeNull();
    }
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const [name, href] of [
      ['How it works', '#how-it-works'],
      ['Ventures', '#showcase'],
      ['Questions', '#questions'],
    ] as const) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(within(nav).getByRole('link', { name: 'Join Begin' })).toHaveAttribute(
      'href',
      '/signup',
    );
    // The page has one fixed colour: no colour button.
    expect(within(nav).queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'Find your people' })).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(screen.getAllByText('Example').length).toBeGreaterThan(0);
  });

  it('offers Open Begin to someone signed in', () => {
    renderLanding(true);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Open Begin' })).toHaveAttribute('href', '/app');
    expect(within(nav).queryByRole('link', { name: 'Log in' })).toBeNull();
  });

  it('hides the top bar while you read on, and brings it back when you scroll up', () => {
    renderLanding();
    const bar = screen.getByRole('navigation', { name: 'Main' }).parentElement as HTMLElement;
    const scrollTo = (y: number) => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
      fireEvent.scroll(window);
    };
    expect(bar.className).not.toMatch(/small|away/);
    scrollTo(900);
    expect(bar.className).toMatch(/small/);
    expect(bar.className).toMatch(/away/);
    scrollTo(700);
    expect(bar.className).not.toMatch(/away/);
    scrollTo(0);
    expect(bar.className).not.toMatch(/small|away/);
  });

  it('shows what founders hear when they ask around', () => {
    renderLanding();
    const asking = screen.getByRole('region', {
      name: 'Startups ask everywhere for one good person nearby',
    });
    expect(within(asking).getByText(/Startups keep/)).toBeInTheDocument();
    expect(within(asking).getByText(/person nearby/)).toBeInTheDocument();
    expect(asking.querySelectorAll('li')).toHaveLength(11);
  });

  it('introduces one person after another for the empty place', async () => {
    const user = userEvent.setup();
    renderLanding();
    expect(screen.getByText('Who is missing?')).toBeInTheDocument();
    // Pointing at the place brings someone in; pressing it brings the next person.
    await user.hover(screen.getByRole('button', { name: 'Meet someone for the empty place' }));
    expect(screen.queryByText('Who is missing?')).toBeNull();
    await user.click(
      screen.getByRole('button', { name: /^Nisha, Marketer\. .* Meet someone else$/ }),
    );
    expect(screen.getByText('Rewrote a budget app’s first page')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Sana, Writer\./ }));
    await user.click(screen.getByRole('button', { name: /^Ishaan, Planner\./ }));
    expect(screen.getByRole('button', { name: /^Nisha, Marketer\./ })).toBeInTheDocument();
  });

  it('lets go of a dragged note once it is dropped on the board', () => {
    renderLanding();
    const board = screen.getByRole('group', { name: 'Campus noticeboard' });
    vi.spyOn(board, 'getBoundingClientRect').mockReturnValue(new DOMRect(400, 0, 600, 400));
    const card = screen.getByRole('button', { name: /^Pin to the board: Need a designer/ });
    card.setPointerCapture = () => undefined;
    const dragged = () => document.querySelector('[data-drag-note]');

    fireEvent.pointerDown(card, { clientX: 50, clientY: 50 });
    fireEvent.pointerMove(card, { clientX: 600, clientY: 200 });
    expect(dragged()).toBeInTheDocument();
    // No click follows: the drop has disabled the card.
    fireEvent.pointerUp(card, { clientX: 600, clientY: 200 });
    expect(within(board).getByText(/hostel laundry app/)).toBeInTheDocument();
    expect(card).toBeDisabled();

    fireEvent.pointerMove(card, { clientX: 60, clientY: 60 });
    expect(dragged()).not.toBeInTheDocument();
  });

  it('pins an ask to the board, says who can help, and clears', async () => {
    const user = userEvent.setup();
    renderLanding();
    const board = screen.getByRole('group', { name: 'Campus noticeboard' });
    const before = within(board).queryAllByText(/hostel laundry app/).length;

    await user.click(
      screen.getByRole('button', {
        name: 'Pin to the board: Need a designer for a hostel laundry app',
      }),
    );
    expect(within(board).getAllByText(/hostel laundry app/)).toHaveLength(before + 1);
    expect(
      screen.getByRole('button', { name: 'Pinned: Need a designer for a hostel laundry app' }),
    ).toBeDisabled();
    expect(screen.getByText('Pinned. Meera and Sana can help.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear the board' }));
    expect(within(board).queryAllByText(/hostel laundry app/)).toHaveLength(before);
    expect(
      screen.getByRole('button', {
        name: 'Pin to the board: Need a designer for a hostel laundry app',
      }),
    ).toBeEnabled();
    expect(screen.getByText('Pin an ask and see who walks over.')).toBeInTheDocument();
  });

  it('matches what you can give to asks that need it', async () => {
    const user = userEvent.setup();
    renderLanding();
    expect(screen.getByText('Pick a skill to see who needs it')).toBeInTheDocument();

    const skills = screen.getByRole('radiogroup', { name: 'What I can do' });
    const hours = screen.getByRole('radiogroup', { name: 'Hours a week' });
    await user.click(within(skills).getByRole('radio', { name: 'Code' }));
    await user.click(within(hours).getByRole('radio', { name: '8 hours' }));

    expect(screen.getByText('I can code for 8 hours a week.')).toBeInTheDocument();
    expect(
      screen.getByText('Example asks that need code for about 8 hours a week'),
    ).toBeInTheDocument();
    const rows = within(
      screen.getByText(/Example asks that need code/).parentElement as HTMLElement,
    ).getAllByRole('listitem');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(3);
    for (const row of rows) {
      expect(within(row).getByRole('link', { name: 'Say hello' })).toHaveAttribute(
        'href',
        '/signup',
      );
    }
    // Your team tag picks up the skill you gave.
    expect(screen.getByText('You · Code')).toBeInTheDocument();
  });

  it('filters questions by topic and keeps one answer open', async () => {
    const user = userEvent.setup();
    renderLanding();
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByRole('button')).toHaveLength(8);
    const first = within(panel).getByRole('button', {
      name: 'I have no idea yet. Is this for me?',
    });
    expect(first).toHaveAttribute('aria-expanded', 'true');

    const noCode = within(panel).getByRole('button', {
      name: 'I do not code. Will anyone want me?',
    });
    await user.click(noCode);
    expect(noCode).toHaveAttribute('aria-expanded', 'true');
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(noCode.getAttribute('aria-controls') ?? '')).not.toHaveAttribute(
      'inert',
    );
    expect(document.getElementById(first.getAttribute('aria-controls') ?? '')).toHaveAttribute(
      'inert',
    );

    await user.click(screen.getByRole('tab', { name: 'Teams and time' }));
    expect(screen.getByRole('tab', { name: 'Teams and time' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      within(screen.getByRole('tabpanel'))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['How much time does it take?', 'What happens after someone says hello?']);

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Ideas and privacy' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('carries the email to sign-up', async () => {
    const user = userEvent.setup();
    const router = renderLanding();
    const join = document.getElementById('join') as HTMLElement;
    await user.click(within(join).getByRole('radio', { name: 'Founder' }));
    expect(within(join).getByRole('radio', { name: 'Founder' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await user.type(within(join).getByRole('textbox', { name: 'Your email address' }), 'a@b.edu');
    await user.click(within(join).getByRole('button', { name: 'Join begin' }));
    expect(await screen.findByText('Sign-up page ?email=a%40b.edu')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/signup');
  });
});
