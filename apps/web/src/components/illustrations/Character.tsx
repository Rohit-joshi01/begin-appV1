import { useId, type CSSProperties } from 'react';
import type { CharacterLook, Hair, Mouth, Prop } from '~/lib/character';

const INK = 'var(--color-ink)';
const PAPER = 'var(--color-paper)';
const CORAL = 'var(--color-coral)';
const BLUSH = 'var(--color-blush)';
const GREY = 'var(--color-surface-2)';
const S = 3; // outline weight in the 120 × 160 drawing

export interface CharacterProps extends Partial<CharacterLook> {
  /** Accessible label; omit to mark the drawing decorative. */
  title?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  /** Hide the legs and feet, used by the head-and-shoulders avatar crop. */
  bust?: boolean;
  /** Explicit size, needed when the drawing is nested inside another SVG. */
  width?: number | undefined;
  height?: number | undefined;
}

/**
 * The Begin character: a tall bean body with round eyes, blush and stick limbs, varied by
 * hair and the thing it holds. Drawn in a 120 × 160 box with the feet on the bottom edge.
 */
export function Character({
  hair = 'fringe',
  prop = 'none',
  mouth = 'smile',
  shape = 'tall',
  title,
  className,
  style,
  bust = false,
  width,
  height,
}: CharacterProps) {
  const rx = shape === 'round' ? 20 : 12;
  // A stable 0–1600 ms breathing phase, identical on the server and in the browser.
  const phase = phaseFromId(useId());
  return (
    <svg
      viewBox="0 0 120 160"
      width={width}
      height={height}
      className={className}
      style={{ '--phase': `${phase}ms`, ...style } as CSSProperties}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-character=""
    >
      {/* Motion hooks: `hover` (lean), `body` (breathing); styled only where a page opts in. */}
      <g data-part="hover">
        <g data-part="body">
          {!bust && (
            <g stroke={INK} strokeWidth={S}>
              <path d="M54 120v28M67 120v28" />
              <rect x="49" y="147" width="9" height="5" rx="2.5" fill={INK} />
              <rect x="63" y="147" width="9" height="5" rx="2.5" fill={INK} />
            </g>
          )}
          {hair === 'ponytail' && <Ponytail />}
          {hair === 'bob' && <BobBack />}
          {/* right arm (viewer's right) */}
          <path d="M80 76q8 10 7 24" stroke={INK} strokeWidth={S} />
          <circle cx="87" cy="102" r="3.6" fill={PAPER} stroke={INK} strokeWidth={2.5} />
          {/* body */}
          <rect
            x="40"
            y="27"
            width="40"
            height="94"
            rx={rx}
            fill={PAPER}
            stroke={INK}
            strokeWidth={S}
          />
          <Face mouth={mouth} />
          <HairFront hair={hair} />
          {/* left arm reaching to the prop */}
          <path d="M41 78q-6 6-11 12" stroke={INK} strokeWidth={S} />
          <PropShape prop={prop} />
          <circle cx="30" cy="91" r="3.6" fill={PAPER} stroke={INK} strokeWidth={2.5} />
        </g>
      </g>
    </svg>
  );
}

function phaseFromId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash % 1601;
}

function Face({ mouth }: { mouth: Mouth }) {
  return (
    <g>
      {[52, 68].map((cx) => (
        <g key={cx} data-part="eye">
          <circle cx={cx} cy="56" r="5.6" fill={PAPER} stroke={INK} strokeWidth={2.2} />
          <g data-part="pupil">
            <circle cx={cx + 0.6} cy="56.6" r="3" fill={INK} />
            <circle cx={cx + 1.6} cy="55.2" r="0.9" fill={PAPER} />
          </g>
        </g>
      ))}
      <ellipse cx="46" cy="65" rx="3.4" ry="2" fill={BLUSH} />
      <ellipse cx="74" cy="65" rx="3.4" ry="2" fill={BLUSH} />
      {mouth === 'smile' && <path d="M56 66q4 3.5 8 0" stroke={INK} strokeWidth={2} />}
      {mouth === 'open' && (
        <path d="M55.5 65.5h9q-1 5-4.5 5t-4.5-5z" fill={INK} stroke={INK} strokeWidth={1.5} />
      )}
      {mouth === 'o' && <ellipse cx="60" cy="67.5" rx="1.8" ry="2.2" fill={INK} />}
    </g>
  );
}

function HairFront({ hair }: { hair: Hair }) {
  switch (hair) {
    case 'fringe':
      return (
        <path
          d="M40 44V38q0-11 12-11h16q12 0 12 11v6q-5-4-9 0-5-5-10 0-5-5-10 0-5-4-11 0z"
          fill={INK}
          stroke={INK}
          strokeWidth={S}
        />
      );
    case 'spiky':
      return (
        <path
          d="M40 44V38q0-11 12-11h16q12 0 12 11v6l-6-4-4 5-5-6-5 6-5-6-4 5-4-5z"
          fill={INK}
          stroke={INK}
          strokeWidth={S}
        />
      );
    case 'bun':
      return (
        <g>
          <circle cx="60" cy="15" r="7" fill={INK} />
          <rect x="53" y="20" width="14" height="4" rx="2" fill={CORAL} />
          <path
            d="M41 46q2-20 19-20t19 20q-10-12-19-12t-19 12z"
            fill={INK}
            stroke={INK}
            strokeWidth={S}
          />
        </g>
      );
    case 'ponytail':
      return (
        <path
          d="M41 46q1-20 19-20t19 18q-8-10-19-10t-19 12z"
          fill={INK}
          stroke={INK}
          strokeWidth={S}
        />
      );
    case 'bob':
      return (
        <path
          d="M41 50q0-24 19-24t19 24q-4-14-19-14T41 50z"
          fill={INK}
          stroke={INK}
          strokeWidth={S}
        />
      );
    case 'curly':
      return (
        <g fill={INK}>
          {[44, 51, 58, 65, 72, 78].map((cx, i) => (
            <circle key={cx} cx={cx} cy={i % 2 ? 29 : 31} r="6" />
          ))}
          <path d="M40 44V36h40v8q-6-5-10-1-5-5-10 0-5-5-10 0-4-4-10 1z" />
        </g>
      );
    case 'beanie':
      return (
        <g stroke={INK} strokeWidth={S}>
          <circle cx="60" cy="13" r="4.5" fill={INK} />
          <path d="M42 38q0-21 18-21t18 21z" fill={PAPER} />
          <rect x="39" y="35" width="42" height="9" rx="4.5" fill={PAPER} />
          <path
            d="M45 37.5v4M50 37.5v4M55 37.5v4M60 37.5v4M65 37.5v4M70 37.5v4M75 37.5v4"
            strokeWidth={1.6}
          />
        </g>
      );
    case 'headband':
      return (
        <g>
          <path
            d="M40 46V38q0-11 12-11h16q12 0 12 11v8q-8-8-20-8t-20 8z"
            fill={INK}
            stroke={INK}
            strokeWidth={S}
          />
          <path d="M44 31q16-9 32 0" stroke={CORAL} strokeWidth={4.5} />
        </g>
      );
  }
}

function Ponytail() {
  return (
    <g>
      <path d="M74 30q20 6 14 44-4-14-12-22z" fill={INK} stroke={INK} strokeWidth={S} />
      <circle cx="80" cy="31" r="3.4" fill={CORAL} />
    </g>
  );
}

function BobBack() {
  return <path d="M37 76V46q0-22 23-22t23 22v30q-3 4-6 0V50H43v26q-3 4-6 0z" fill={INK} />;
}

function PropShape({ prop }: { prop: Prop }) {
  const common = { stroke: INK, strokeWidth: 2.6 };
  switch (prop) {
    case 'none':
      return null;
    case 'laptop':
      return (
        <g {...common}>
          <rect x="6" y="70" width="26" height="19" rx="2.5" fill={PAPER} />
          <path d="M11 76h10M11 80h14" strokeWidth={1.8} />
          <path d="M11 84h8" stroke={CORAL} strokeWidth={1.8} />
          <path d="M1 92h36" strokeWidth={3.2} />
        </g>
      );
    case 'sketchpad':
      return (
        <g {...common} transform="rotate(-8 18 82)">
          <rect x="4" y="68" width="26" height="26" rx="3" fill={PAPER} />
          <path d="M8 68v-3M13 68v-3M18 68v-3M23 68v-3M27 68v-3" strokeWidth={1.6} />
          <path d="M8 88q3-10 7-4t8-6" strokeWidth={2} />
          <circle cx="24" cy="76" r="2.4" strokeWidth={1.6} />
        </g>
      );
    case 'clipboard':
      return (
        <g {...common}>
          <rect x="7" y="68" width="23" height="29" rx="3" fill={PAPER} />
          <rect x="13" y="65" width="11" height="5" rx="1.5" fill={INK} />
          <path
            d="M11 76l2 2 3-3M19 77h7M11 83l2 2 3-3M19 84h7M11 90h4M19 91h7"
            strokeWidth={1.6}
          />
        </g>
      );
    case 'notebook':
      return (
        <g {...common} transform="rotate(-6 18 82)">
          <rect x="6" y="68" width="24" height="28" rx="2" fill={PAPER} />
          <path d="M10 68v28" strokeWidth={2} />
          <path d="M14 75h11M14 80h11M14 85h9" strokeWidth={1.6} />
          <path d="M22 96v6l2.5-2 2.5 2v-6" fill={CORAL} stroke={CORAL} strokeWidth={1.2} />
        </g>
      );
    case 'circuit':
      return (
        <g {...common}>
          <rect x="3" y="74" width="30" height="20" rx="3" fill={PAPER} />
          <rect x="14" y="79" width="8" height="9" fill={INK} strokeWidth={1} />
          <path d="M7 80h5M7 85h5M24 80h3M24 86h4M18 79v-3" strokeWidth={1.4} />
          <circle cx="29" cy="78" r="2" fill={CORAL} stroke={CORAL} strokeWidth={1} />
          <circle cx="7" cy="90" r="1" fill={INK} strokeWidth={0.8} />
        </g>
      );
    case 'megaphone':
      return (
        <g {...common}>
          <path d="M28 85l-18-7v20l18-7z" fill={PAPER} />
          <rect x="27" y="83" width="5" height="10" rx="1.5" fill={PAPER} />
          <path d="M14 80v16" strokeWidth={1.6} />
          <path d="M7 81q-3 7 0 14M3 78q-5 10 0 20" strokeWidth={1.8} />
        </g>
      );
    case 'camera':
      return (
        <g {...common}>
          <rect x="3" y="74" width="28" height="20" rx="3" fill={PAPER} />
          <path d="M9 74l2-4h8l2 4" fill={PAPER} />
          <circle cx="17" cy="84" r="6" fill={PAPER} />
          <circle cx="17" cy="84" r="3" fill={INK} strokeWidth={1} />
          <circle cx="27" cy="78" r="1.2" fill={CORAL} stroke={CORAL} strokeWidth={0.8} />
        </g>
      );
    case 'bulb':
      return (
        <g {...common}>
          <circle cx="18" cy="78" r="8" fill={PAPER} />
          <path d="M15 78l3 3 3-3M18 81v4" stroke={CORAL} strokeWidth={1.8} />
          <rect x="14" y="86" width="8" height="5" rx="1.5" fill={PAPER} />
          <path d="M18 64v-4M8 68l-3-3M28 68l3-3M5 78H1M31 78h4" strokeWidth={1.8} />
        </g>
      );
  }
}

/** Head-and-shoulders crop of a character in a circle, used wherever a face is needed. */
export function CharacterAvatar({
  look,
  size = 40,
  ring,
  title,
  className,
  ...rest
}: {
  look: Partial<CharacterLook>;
  size?: number;
  ring?: 'ink' | 'coral' | undefined;
  title?: string | undefined;
  className?: string | undefined;
  'data-person-hover'?: string;
}) {
  const ringColor = ring === 'coral' ? CORAL : ring === 'ink' ? INK : 'transparent';
  return (
    <span
      {...rest}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        overflow: 'hidden',
        background: GREY,
        boxShadow: ring ? `inset 0 0 0 2px ${ringColor}` : undefined,
      }}
    >
      <svg viewBox="26 18 68 68" width={size} height={size} aria-hidden="true">
        <CharacterParts look={look} />
      </svg>
    </span>
  );
}

/** The character drawing without its own <svg>, so it can sit inside another drawing. */
export function CharacterParts({ look }: { look: Partial<CharacterLook> }) {
  const { hair = 'fringe', mouth = 'smile', shape = 'tall' } = look;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {hair === 'ponytail' && <Ponytail />}
      {hair === 'bob' && <BobBack />}
      <rect
        x="40"
        y="27"
        width="40"
        height="94"
        rx={shape === 'round' ? 20 : 12}
        fill={PAPER}
        stroke={INK}
        strokeWidth={S}
      />
      <Face mouth={mouth} />
      <HairFront hair={hair} />
    </g>
  );
}
