/** @vitest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, type ProfileDraft } from '~/features/profile/api';
import { ProfileForm } from '~/features/profile/ProfileForm';
import { ProfilePreview } from '~/features/profile/ProfilePreview';

/** My page's editor and live preview, wired the way MyPage wires them. */
function Editor({ layout }: { layout: 'cards' | 'sections' }) {
  const [draft, setDraft] = useState<ProfileDraft>({ ...EMPTY_DRAFT, name: 'Meera' });
  return (
    <>
      <ProfileForm layout={layout} draft={draft} onChange={setDraft} errors={{}} />
      <ProfilePreview draft={draft} userId="u1" />
    </>
  );
}

const previewArt = () =>
  screen.getByRole('region', { name: 'Live preview of your page' }).querySelector('div');

describe('profile banner picker', () => {
  it('offers only the eight preset banners, with coral chosen, and no upload', () => {
    render(<Editor layout="cards" />);
    const group = screen.getByRole('radiogroup', { name: 'Banner' });
    const options = within(group).getAllByRole('radio');
    expect(options.map((o) => o.closest('label')?.textContent)).toEqual([
      'Coral',
      'Marigold',
      'Fern',
      'Lagoon',
      'Sky',
      'Iris',
      'Rose',
      'Slate',
    ]);
    expect(within(group).getByRole('radio', { name: 'Coral' })).toBeChecked();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(previewArt()?.getAttribute('style')).toContain('var(--coral-main)');
  });

  it('updates the live preview when another banner is picked, by click or arrow key', async () => {
    const user = userEvent.setup();
    render(<Editor layout="cards" />);
    await user.click(screen.getByRole('radio', { name: 'Sky' }));
    expect(screen.getByRole('radio', { name: 'Sky' })).toBeChecked();
    expect(previewArt()?.getAttribute('style')).toContain('var(--sky-main)');

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Iris' })).toBeChecked();
    expect(previewArt()?.getAttribute('style')).toContain('var(--iris-main)');
  });

  it('is not part of onboarding', () => {
    render(<Editor layout="sections" />);
    expect(screen.queryByRole('radiogroup', { name: 'Banner' })).toBeNull();
  });
});
