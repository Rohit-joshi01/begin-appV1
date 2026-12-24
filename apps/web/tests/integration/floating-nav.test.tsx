/** @vitest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FloatingNav, NAV_ITEMS } from '~/components/navigation/FloatingNav';

function routes(badges = {}) {
  const page = (name: string) => (
    <>
      <p>{name} page</p>
      <FloatingNav badges={badges} />
    </>
  );
  return NAV_ITEMS.map(({ to, label }) => ({ path: to, element: page(label) }));
}

beforeEach(() => {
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
  vi.stubGlobal('requestAnimationFrame', () => 0);
  return () => {
    vi.unstubAllGlobals();
  };
});

describe('floating nav', () => {
  it('names all seven destinations and marks the current one', () => {
    render(
      <RouterProvider router={createMemoryRouter(routes(), { initialEntries: ['/app/people'] })} />,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('aria-label'))).toEqual(NAV_ITEMS.map((i) => i.label));
    expect(within(nav).getByRole('link', { name: 'People' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // Once mounted, the sliding pill takes over from the item's own white background.
    expect(nav.querySelector('[data-on]')?.parentElement?.className).toMatch(/ready/);
  });

  it('moves the current mark when you pick another destination', async () => {
    const user = userEvent.setup();
    render(<RouterProvider router={createMemoryRouter(routes(), { initialEntries: ['/app'] })} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('link', { name: 'Ventures' }));
    expect(await screen.findByText('Ventures page')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Ventures' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current');
  });

  it('counts new items in the accessible name', () => {
    render(
      <RouterProvider
        router={createMemoryRouter(routes({ '/app/requests': 2 }), { initialEntries: ['/app'] })}
      />,
    );
    expect(screen.getByRole('link', { name: 'Requests, 2 new' })).toBeInTheDocument();
  });

  it('server-renders the current item as the white pill, with no sliding pill yet', () => {
    const html = renderToString(
      <RouterProvider
        router={createMemoryRouter(routes(), { initialEntries: ['/app/updates'] })}
      />,
    );
    expect(html).toMatch(
      /aria-current="page"[^>]*aria-label="Updates"|aria-label="Updates"[^>]*aria-current="page"/,
    );
    expect(html).toContain('data-on="false"');
    expect(html).not.toMatch(/class="[^"]*ready/);
  });
});
