import type { CSSProperties, ReactNode } from 'react';

const INK = 'var(--color-ink)';
const PAPER = 'var(--color-paper)';
const CORAL = 'var(--color-coral)';
const GREY = 'var(--color-surface-2)';

interface DrawingProps {
  className?: string | undefined;
  style?: CSSProperties | undefined;
  title?: string | undefined;
}

function Drawing({
  viewBox,
  children,
  className,
  style,
  title,
}: DrawingProps & { viewBox: string; children: ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      fill="none"
      stroke={INK}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

function Windows({
  x,
  y,
  cols,
  rows,
  coral,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  coral?: [number, number];
}) {
  const cells = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const isCoral = coral?.[0] === r && coral[1] === c;
      cells.push(
        <g key={`${r}-${c}`}>
          <rect
            x={x + c * 20}
            y={y + r * 22}
            width="16"
            height="16"
            fill={isCoral ? CORAL : PAPER}
            strokeWidth={2.2}
          />
          {!isCoral && (
            <path
              d={`M${x + c * 20 + 8} ${y + r * 22}v16M${x + c * 20} ${y + r * 22 + 8}h16`}
              strokeWidth={1.4}
            />
          )}
        </g>,
      );
    }
  }
  return <g>{cells}</g>;
}

/** Hostel block with a solar panel, one coral window and a laundry line. */
export function Hostel(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 200 180" {...props}>
      <path d="M24 26h22v-8h10v8" />
      <path d="M58 22l8-10h26l-6 10z" fill={GREY} />
      <path d="M68 14l-3 8M76 14l-3 8M84 14l-3 8" strokeWidth={1.4} />
      <rect x="22" y="26" width="92" height="150" fill={PAPER} />
      <Windows x={30} y={36} cols={4} rows={4} coral={[2, 3]} />
      <rect x="54" y="132" width="28" height="44" fill={PAPER} />
      <path d="M68 132v44" strokeWidth={1.6} />
      <rect x="30" y="146" width="14" height="16" />
      <rect x="92" y="146" width="14" height="16" />
      <path d="M114 96l70-6M184 82v94" />
      <path d="M126 95l-4 4 3 2v14h12v-14l3-2-4-4z" fill={PAPER} strokeWidth={2} />
      <path d="M152 93v24h5l1-10 2 10h5V92z" fill={INK} strokeWidth={1.6} />
      <path d="M12 176h184" strokeWidth={3} />
    </Drawing>
  );
}

/** Library with columns, a clock in the pediment and a coral banner. */
export function Library(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 200 180" {...props}>
      <path d="M30 56l70-34 70 34z" fill={PAPER} />
      <circle cx="100" cy="42" r="9" fill={PAPER} />
      <path d="M100 37v5l4 2" strokeWidth={1.8} />
      <rect x="26" y="56" width="148" height="10" fill={PAPER} />
      <rect x="34" y="66" width="132" height="98" fill={PAPER} />
      {[44, 58, 72, 120, 134, 148].map((x) => (
        <path key={x} d={`M${x} 70v90M${x + 6} 70v90`} strokeWidth={1.6} />
      ))}
      <path d="M90 70h20v24l-10-6-10 6z" fill={CORAL} />
      <path d="M86 164v-46q14-14 28 0v46" fill={PAPER} />
      <path d="M100 112v52" strokeWidth={1.6} />
      <rect x="26" y="164" width="148" height="10" fill={PAPER} />
      <path d="M8 176h184" strokeWidth={3} />
    </Drawing>
  );
}

/** Canteen with a striped coral awning, bunting lights, a counter and stools. */
export function Canteen(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 220 180" {...props}>
      <path d="M14 172V10M206 172V12" />
      <path d="M14 14q96 22 192 0" strokeWidth={2} />
      {[30, 54, 78, 102, 126, 150, 174, 196].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={20 + Math.sin((x / 206) * Math.PI) * 8}
          r="5.5"
          fill={i % 2 ? CORAL : PAPER}
          strokeWidth={2}
        />
      ))}
      <path d="M36 58l10-20h108l10 20z" fill={PAPER} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M${36 + i * 21.3} 58q10.6 14 21.3 0`}
          fill={i % 2 ? PAPER : CORAL}
          strokeWidth={2}
        />
      ))}
      <path d="M58 38l-4 20M80 38l-2 20M102 38v20M124 38l2 20M146 38l4 20" strokeWidth={1.6} />
      <rect x="44" y="68" width="112" height="104" fill={PAPER} />
      <rect x="54" y="78" width="92" height="44" fill={GREY} />
      <path
        d="M64 112h22v-14H64zM90 112h10v-10H90zM104 112h10v-10h-10zM120 112h12v-16h-12z"
        fill={PAPER}
        strokeWidth={1.8}
      />
      <path d="M70 96q-3-4 0-8M78 96q-3-4 0-8" strokeWidth={1.4} />
      <rect x="48" y="122" width="104" height="8" fill={PAPER} />
      <rect x="62" y="140" width="76" height="16" fill={PAPER} />
      <path d="M72 148h22M104 148h24" strokeWidth={1.4} />
      <path d="M164 128h32M180 128v44M170 172v-24h10M186 148h10v24" />
      <rect x="176" y="118" width="8" height="10" fill={PAPER} strokeWidth={1.8} />
      <path d="M4 174h212" strokeWidth={3} />
    </Drawing>
  );
}

/** Lab with a factory roof, a flask of coral liquid and a bicycle. */
export function Lab(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 240 180" {...props}>
      <path d="M28 44V30l24-12v12l24-12v12l24-12v24" fill={PAPER} />
      <path d="M36 30l14-7M60 30l14-7M84 30l14-7" strokeWidth={1.4} />
      <rect x="28" y="44" width="110" height="130" fill={PAPER} />
      <path d="M138 50h10v124" />
      <rect x="40" y="54" width="86" height="14" fill={GREY} />
      <path d="M52 61h28M90 61h18" strokeWidth={1.4} />
      <rect x="40" y="80" width="40" height="40" fill={PAPER} />
      <path d="M60 80v40M40 100h40" strokeWidth={1.4} />
      <path d="M52 92v8l-6 12h20l-6-12v-8" fill={PAPER} strokeWidth={1.8} />
      <path d="M47 110l3-6h12l3 6z" fill={CORAL} stroke="none" />
      <circle cx="56" cy="88" r="2" strokeWidth={1.4} />
      <rect x="90" y="80" width="38" height="40" fill={PAPER} />
      <path d="M109 80v40M90 100h38" strokeWidth={1.4} />
      <path d="M36 122h48M88 122h44" strokeWidth={1.8} />
      <rect x="40" y="134" width="24" height="40" fill={PAPER} />
      <rect x="44" y="140" width="14" height="12" fill={GREY} strokeWidth={1.6} />
      <rect x="96" y="144" width="36" height="30" fill={GREY} />
      <path d="M96 144l36 30M132 144l-36 30" strokeWidth={1.4} />
      <circle cx="170" cy="156" r="16" />
      <circle cx="214" cy="156" r="16" />
      <path d="M170 156l14-22h22l8 22M184 134l8 22h-22M206 134l-2-8h-8M182 130h8" strokeWidth={2} />
      <path d="M18 174h216" strokeWidth={3} />
    </Drawing>
  );
}

/** Campus gate with an arch, railings, a coral flag and a lamp post. */
export function Gate(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 200 180" {...props}>
      <path d="M92 14V2" />
      <path d="M92 2h18l-4 5 4 5H92" fill={CORAL} strokeWidth={2} />
      <path d="M42 56q0-38 50-38t50 38" fill={PAPER} />
      <path d="M58 56q0-26 34-26t34 26" fill={PAPER} />
      <rect x="34" y="56" width="116" height="12" fill={PAPER} />
      <rect x="74" y="59" width="36" height="6" fill={GREY} strokeWidth={1.6} />
      <rect x="36" y="68" width="22" height="100" fill={PAPER} />
      <rect x="126" y="68" width="22" height="100" fill={PAPER} />
      <rect x="44" y="84" width="6" height="12" rx="3" strokeWidth={1.8} />
      <rect x="134" y="84" width="6" height="12" rx="3" strokeWidth={1.8} />
      {[64, 74, 84, 92, 100, 110, 120].map((x) => (
        <path key={x} d={`M${x} 168v-56M${x - 3} 116l3-6 3 6`} strokeWidth={1.8} />
      ))}
      <path d="M58 130h68M58 150h68" strokeWidth={1.6} />
      <rect x="32" y="166" width="120" height="6" fill={PAPER} strokeWidth={2} />
      <path d="M176 170V44h10" />
      <path d="M182 40h10l-2 12h-6z" fill={PAPER} strokeWidth={2} />
      <path d="M170 170h14" strokeWidth={3} />
      <path d="M6 174h190" strokeWidth={3} />
    </Drawing>
  );
}

/** A lone chair with a coral seat, from the Messages empty state. */
export function Chair(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 120 160" {...props}>
      <path d="M30 80V22q0-14 30-14t30 14v58" fill={PAPER} />
      <path d="M44 80V24M60 80V18M76 80V24" strokeWidth={2} />
      <rect x="22" y="80" width="76" height="14" rx="3" fill={CORAL} />
      <path d="M28 94l-6 60M92 94l6 60M36 94l-2 40M84 94l2 40M30 128h60" />
    </Drawing>
  );
}

/** A tree with round canopy, used between buildings. */
export function Tree(props: DrawingProps) {
  return (
    <Drawing viewBox="0 0 60 120" {...props}>
      <circle cx="30" cy="40" r="14" fill={PAPER} />
      <circle cx="20" cy="56" r="12" fill={PAPER} />
      <circle cx="40" cy="56" r="12" fill={PAPER} />
      <path d="M30 58v58M24 74l6 6 6-8" />
    </Drawing>
  );
}

/** Small decorative coral dots used around empty-state illustrations. */
export function Sparks({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
      <circle cx="18" cy="10" r="3" fill={CORAL} />
      <circle cx="104" cy="30" r="3.5" fill={CORAL} />
      <circle cx="88" cy="52" r="1.8" fill={CORAL} opacity="0.6" />
    </svg>
  );
}
