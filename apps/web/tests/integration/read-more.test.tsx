/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadMore } from '~/components/ui/ReadMore';

/** jsdom has no layout, so say how tall the full text is; lines are 20px. */
function show(height: number) {
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(height);
  return render(
    <>
      <style>{'p { line-height: 20px }'}</style>
      <ReadMore text="Water runs out every morning." about="the problem" />
    </>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ReadMore', () => {
  it('has no button when the text fits in four lines', () => {
    show(80);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens and folds longer text', async () => {
    const user = userEvent.setup();
    show(100);
    const more = screen.getByRole('button', { name: 'Read more about the problem' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await user.click(more);
    const less = screen.getByRole('button', { name: 'Read less about the problem' });
    expect(less).toHaveAttribute('aria-expanded', 'true');
    await user.click(less);
    expect(screen.getByRole('button', { name: 'Read more about the problem' })).toBeVisible();
  });
});
