import type { CharacterLook } from '~/lib/character';
import { Character } from './Character';
import styles from './Scenes.module.css';

const INK = 'var(--color-ink)';
const PAPER = 'var(--color-paper)';
const CORAL = 'var(--color-coral)';

interface Seat {
  look: Partial<CharacterLook>;
  x: number;
  y: number;
  scale: number;
}

const ROUND_TABLE_SEATS: Seat[] = [
  { look: { hair: 'fringe', mouth: 'smile', shape: 'round' }, x: 40, y: 98, scale: 0.62 },
  { look: { hair: 'beanie', prop: 'laptop', mouth: 'open' }, x: 108, y: 52, scale: 0.8 },
  { look: { hair: 'bun', mouth: 'smile' }, x: 180, y: 46, scale: 0.84 },
  { look: { hair: 'curly', prop: 'notebook', mouth: 'o' }, x: 250, y: 56, scale: 0.8 },
];

/** Characters around a round table with laptop, mug and books; one chair is "Your seat". */
export function RoundTableScene({ seatLabel = 'Your seat' }: { seatLabel?: string }) {
  return (
    <div className={styles.scene}>
      <svg viewBox="0 0 420 300" className={styles.svg} aria-hidden="true">
        {ROUND_TABLE_SEATS.map((seat) => (
          <g key={`${seat.x}`} transform={`translate(${seat.x} ${seat.y}) scale(${seat.scale})`}>
            <Character {...seat.look} bust width={120} height={160} />
          </g>
        ))}
        <g stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <ellipse cx="200" cy="186" rx="186" ry="34" fill={PAPER} />
          <path d="M14 186v12q186 46 372 0v-12" fill={PAPER} />
          <path d="M60 214l-10 70M340 214l10 70M140 226l-4 62M262 226l4 62" />
          <rect
            x="70"
            y="170"
            width="26"
            height="14"
            rx="2"
            fill={CORAL}
            transform="rotate(-8 83 177)"
          />
          <path d="M150 160h40l6 20h-52z" fill={INK} />
          <circle cx="173" cy="169" r="3" fill={CORAL} stroke="none" />
          <rect x="216" y="164" width="16" height="20" rx="3" fill={PAPER} />
          <path d="M218 172h12" stroke={CORAL} strokeWidth={4} />
          <path
            d="M252 180q16-8 30 0 14-8 30 0v-12q-16-6-30 2-14-8-30-2z"
            fill={PAPER}
            strokeWidth={2.4}
          />
          <path d="M322 186l26-26" stroke={CORAL} strokeWidth={5} />
        </g>
        <g transform="translate(336 118) scale(0.62)">
          <Character hair="bun" mouth="smile" prop="none" bust width={120} height={160} />
        </g>
        <g stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round">
          <path d="M350 214h52M356 214v60M396 214v60M350 240h52" />
          <rect x="346" y="204" width="60" height="10" rx="2" fill={PAPER} />
        </g>
      </svg>
      <span className={styles.seatTag}>{seatLabel}</span>
    </div>
  );
}

const LONG_TABLE: Partial<CharacterLook>[] = [
  { hair: 'beanie', mouth: 'smile' },
  { hair: 'bun', prop: 'notebook', mouth: 'smile' },
  { hair: 'fringe', prop: 'notebook', mouth: 'open' },
  { hair: 'bob', mouth: 'smile' },
];

/** A long table with characters seated behind it and an empty chair: "Pull up a chair". */
export function LongTableScene({ seatLabel }: { seatLabel: string }) {
  return (
    <div className={styles.scene}>
      <svg viewBox="0 0 460 260" className={styles.svg} aria-hidden="true">
        {LONG_TABLE.map((look, i) => (
          <g
            key={i}
            transform={`translate(${40 + i * 78} ${8 + (i % 2) * 10}) scale(${i === 2 ? 0.96 : 0.86})`}
          >
            <Character {...look} bust width={120} height={160} />
          </g>
        ))}
        <g stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none">
          <rect x="18" y="132" width="390" height="14" rx="3" fill={PAPER} />
          <path d="M40 146l-8 104M386 146l8 104M70 146l-4 70M356 146l4 70" />
          <rect x="70" y="118" width="38" height="14" rx="2" fill={PAPER} />
          <path d="M150 118h30l4 14h-38z" fill={INK} />
          <rect x="250" y="116" width="14" height="16" rx="3" fill={PAPER} />
        </g>
        <g transform="translate(370 66) scale(0.72)">
          <Character hair="ponytail" prop="megaphone" mouth="smile" bust width={120} height={160} />
        </g>
        <g stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none">
          <rect x="382" y="150" width="64" height="10" rx="2" fill={PAPER} />
          <path d="M386 160v94M442 160v94M386 200h56M440 150V96" />
        </g>
      </svg>
      <span className={styles.seatTagRight}>{seatLabel}</span>
    </div>
  );
}

/** A character standing on a ground line next to a building, for empty states. */
export function GroundScene({
  building,
  look,
}: {
  building: React.ReactNode;
  look: Partial<CharacterLook>;
}) {
  return (
    <div className={styles.ground}>
      <Character {...look} className={styles.groundCharacter} />
      <div className={styles.groundBuilding}>{building}</div>
      <span className={styles.groundSparkA} aria-hidden="true" />
      <span className={styles.groundSparkB} aria-hidden="true" />
    </div>
  );
}
