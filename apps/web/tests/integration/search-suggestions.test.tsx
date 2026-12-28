/** @vitest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SuggestInput } from '~/components/ui/SuggestInput';
import { suggestWords, wordIndex } from '~/features/search/suggest';

const index = wordIndex(['machine learning', 'motion', 'Meera Iyer']);

function setup() {
  const searched = vi.fn();
  render(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        searched(new FormData(e.currentTarget).get('q'));
      }}
    >
      <SuggestInput
        name="q"
        aria-label="Search"
        maxLength={100}
        suggest={(typed) => suggestWords(index, typed)}
      />
    </form>,
  );
  return { user: userEvent.setup(), searched, input: screen.getByRole('combobox') };
}
const options = () => screen.queryAllByRole('option').map((o) => o.textContent);

describe('SuggestInput', () => {
  it('builds a search word by word with the keyboard', async () => {
    const { user, searched, input } = setup();
    await user.type(input, 'ma');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(options()).toEqual(['machine']);

    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', screen.getByRole('option').id);
    await user.keyboard('{Enter}');
    expect(input).toHaveValue('machine ');
    expect(searched).not.toHaveBeenCalled();

    // The next word is offered at once.
    expect(options()).toEqual(['machine learning']);
    await user.keyboard('{ArrowDown}{Enter}{Enter}');
    expect(searched).toHaveBeenCalledExactlyOnceWith('machine learning ');
  });

  it('searches for exactly what was typed when nothing is picked', async () => {
    const { user, searched, input } = setup();
    await user.type(input, 'mo{Enter}');
    expect(searched).toHaveBeenCalledExactlyOnceWith('mo');
    expect(options()).toEqual([]);
  });

  it('goes back to the text past either end of the list', async () => {
    const { user, input } = setup();
    await user.type(input, 'm{ArrowUp}');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Meera');
    await user.keyboard('{ArrowDown}');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('fills in a clicked word and keeps the focus', async () => {
    const { user, input } = setup();
    await user.type(input, 'learning m');
    const list = screen.getByRole('listbox', { name: 'Suggestions' });
    await user.click(within(list).getByText('motion'));
    expect(input).toHaveValue('learning motion ');
    expect(input).toHaveFocus();
  });

  it('closes on Escape without losing the text, and when leaving', async () => {
    const { user, input } = setup();
    await user.type(input, 'm{Escape}');
    expect(options()).toEqual([]);
    expect(input).toHaveValue('m');
    await user.type(input, 'o');
    expect(options()).toEqual(['motion']);
    await user.tab();
    expect(options()).toEqual([]);
  });

  it('leaves the text alone while changing its middle', async () => {
    const { user, input } = setup();
    await user.type(input, 'x m');
    await user.type(input, 'y', { initialSelectionStart: 1, initialSelectionEnd: 1 });
    expect(input).toHaveValue('xy m');
    expect(options()).toEqual([]);
  });
});
