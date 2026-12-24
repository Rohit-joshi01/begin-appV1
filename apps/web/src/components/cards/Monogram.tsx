import { monogram } from '~/lib/character';

/** Black rounded tile with a venture's initials ("Nb"), as in the Today feed. */
export function Monogram({ name, size = 34 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: size,
        height: size,
        flex: 'none',
        borderRadius: Math.round(size * 0.26),
        background: 'var(--color-ink)',
        color: 'var(--color-paper)',
        fontSize: size * 0.36,
        fontWeight: 650,
      }}
    >
      {monogram(name)}
    </span>
  );
}
