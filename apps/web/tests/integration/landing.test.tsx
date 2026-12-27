/** @vitest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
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

/** Every IntersectionObserver the page makes, with the elements it watches, so tests can scroll. */
const watchers: { cb: IntersectionObserverCallback; els: Element[] }[] = [];

/** Pretend `id`'s section scrolled into (or out of) every observer watching it. */
function scrollPast(id: string, inView: boolean) {
  const el = document.getElementById(id);
  for (const w of watchers.filter((x) => el && x.els.includes(el))) {
    act(() => {
      w.cb(
        [{ target: el, isIntersecting: inView } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
  }
}

beforeEach(() => {
  // jsdom has neither; the page uses them for the nav, the badge and the dot field.
  watchers.length = 0;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      watcher: { cb: IntersectionObserverCallback; els: Element[] };
      constructor(cb: IntersectionObserverCallback) {
        this.watcher = { cb, els: [] };
        watchers.push(this.watcher);
      }
      observe(el: Element) {
        this.watcher.els.push(el);
      }
      disconnect() {
        this.watcher.els = [];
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
      screen.getByRole('heading', { level: 1, name: /Find the people closest/ }),
    ).toBeInTheDocument();
    for (const id of ['lost', 'how-it-works', 'trust', 'give', 'showcase', 'questions', 'join']) {
      expect(document.getElementById(id), id).not.toBeNull();
    }
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const [name, href] of [
      ['How it works', '#how-it-works'],
      ['Campus', '#trust'],
      ['Ventures', '#showcase'],
      ['Questions', '#questions'],
    ] as const) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(within(nav).getByRole('link', { name: 'Join begin' })).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(screen.getAllByText('Example').length).toBeGreaterThan(0);
  });

  it('marks the section you are reading in the nav, and moves the droplet to what you point at', async () => {
    const user = userEvent.setup();
    renderLanding();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const drop = nav.querySelector('[data-on]');
    const campus = within(nav).getByRole('link', { name: 'Campus' });
    const questions = within(nav).getByRole('link', { name: 'Questions' });
    expect(drop).toHaveAttribute('data-on', 'false');
    expect(campus).not.toHaveAttribute('aria-current');

    scrollPast('trust', true);
    expect(campus).toHaveAttribute('aria-current', 'location');
    expect(drop).toHaveAttribute('data-on', 'true');

    // Pointing at another link takes the droplet there; the reading mark stays put.
    await user.hover(questions);
    expect(questions.className).toMatch(/here/);
    expect(campus.className).not.toMatch(/here/);
    expect(campus).toHaveAttribute('aria-current', 'location');

    scrollPast('trust', false);
    expect(campus).not.toHaveAttribute('aria-current');
    await user.unhover(nav.querySelector('ul')?.parentElement as HTMLElement);
    expect(drop).toHaveAttribute('data-on', 'false');

    // Keyboard focus gets the droplet too.
    act(() => {
      questions.focus();
    });
    expect(drop).toHaveAttribute('data-on', 'true');
    act(() => {
      questions.blur();
    });
    expect(drop).toHaveAttribute('data-on', 'false');
  });

  it('glides to a section when a nav link is clicked, instead of jumping', async () => {
    const user = userEvent.setup();
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderLanding();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('link', { name: 'Campus' }));
    const trust = document.getElementById('trust');
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(scroll.mock.contexts.at(-1)).toBe(trust);
    expect(window.location.hash).toBe('#trust');
    expect(trust).toHaveFocus();
  });

  it('offers Open Begin to someone signed in', () => {
    renderLanding(true);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Open Begin' })).toHaveAttribute('href', '/app');
    expect(within(nav).queryByRole('link', { name: 'Log in' })).toBeNull();
  });

  it('lets you pick a character by click or arrow keys, and the page follows', async () => {
    const user = userEvent.setup();
    renderLanding();
    const group = screen.getByRole('radiogroup', { name: 'Pick who you are' });
    const faces = within(group).getAllByRole('radio');
    expect(faces).toHaveLength(6);
    expect(faces.filter((f) => f.getAttribute('aria-checked') === 'true')).toHaveLength(0);

    await user.click(within(group).getByRole('radio', { name: /Kabir/ }));
    expect(within(group).getByRole('radio', { name: /Kabir/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(
      screen.getByText(/Good pick\. Scroll, and Kabir walks the campus with you\./),
    ).toBeVisible();
    // The chair at the end is now saved for Kabir.
    expect(screen.getByText("Kabir's seat")).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    const next = faces[faces.indexOf(within(group).getByRole('radio', { name: /Kabir/ })) + 1];
    expect(next).toHaveAttribute('aria-checked', 'true');
    expect(next).toHaveFocus();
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
