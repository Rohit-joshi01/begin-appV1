import type { CharacterLook } from '~/lib/character';
import { Character } from './Character';

/*
 * Drawings used only by the landing page. They live here, next to the other illustrations, so the
 * page and the exported asset files (`pnpm --filter @begin/web assets:export`) share one source.
 */

const INK = 'var(--color-ink)';
const PAPER = 'var(--color-paper)';

/** The hand-drawn coral stroke under "breakthrough." (stroke colour comes from the page CSS). */
export function HeadlineUnderline({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 300 20" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M4 14 C 80 4, 200 4, 296 12" pathLength={1} />
    </svg>
  );
}

/** The two arcs that join the founder to the people who join the plan. */
export function PlanArcs({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 600 90" className={className} aria-hidden="true">
      <path d="M95 80 Q197 -10 300 80" />
      <path d="M300 80 Q403 -10 505 80" />
    </svg>
  );
}

export const SEATED: readonly Partial<CharacterLook>[] = [
  { hair: 'beanie', mouth: 'smile' },
  { hair: 'bun', prop: 'notebook', mouth: 'smile' },
  { hair: 'fringe', prop: 'notebook', mouth: 'open' },
];

/** The long table with three people already seated (S4, "pull up a chair"). */
export function LongTable({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 460 260" className={className} aria-hidden="true">
      {SEATED.map((look, i) => (
        <g key={i} transform={`translate(${30 + i * 92} ${10 + (i % 2) * 10}) scale(0.86)`}>
          <Character {...look} bust width={120} height={160} />
        </g>
      ))}
      <g stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none">
        <rect x="10" y="132" width="330" height="14" rx="3" fill={PAPER} />
        <path d="M32 146l-8 104M318 146l8 104M62 146l-4 70M288 146l4 70" />
        <rect x="62" y="118" width="38" height="14" rx="2" fill={PAPER} />
        <path d="M150 118h30l4 14h-38z" fill={INK} />
        <rect x="240" y="116" width="14" height="16" rx="3" fill={PAPER} />
      </g>
    </svg>
  );
}

/** The empty chair that tucks in at the table. */
export function TableChair({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 70 110" className={className}>
      <g stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none">
        <path d="M58 6v56" />
        <rect x="6" y="56" width="58" height="10" rx="2" fill={PAPER} />
        <path d="M10 66v40M60 66v40M10 88h50" />
      </g>
    </svg>
  );
}
