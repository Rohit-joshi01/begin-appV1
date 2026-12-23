import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GitHubMark, GoogleMark, LogoMark } from '~/components/illustrations/BrandMarks';
import {
  Canteen,
  Chair,
  Gate,
  Hostel,
  Lab,
  Library,
  Sparks,
  Tree,
} from '~/components/illustrations/Buildings';
import { Character, CharacterParts } from '~/components/illustrations/Character';
import {
  HeadlineUnderline,
  LongTable,
  PlanArcs,
  TableChair,
} from '~/components/illustrations/LandingArt';
import { LongTableScene, RoundTableScene } from '~/components/illustrations/Scenes';
import { HAIRS, MOUTHS, PROPS } from '~/lib/character';

/**
 * Every drawing the web app shows, by file name. scripts/export-assets.ts renders this list into
 * the repository's `assest/` folder as SVG and PNG files. The components stay the source of
 * truth: the app draws them inline so the landing motion can move eyes, bodies and strokes.
 */
export interface AssetEntry {
  /** Folder inside assest/svg and assest/png. */
  group: string;
  name: string;
  /** One-line description for assest/README.md. */
  about: string;
  svg: string;
}

/** Attributes for drawings whose stroke normally comes from page CSS. */
type RootAttrs = Record<string, string | number>;

function entry(
  group: string,
  name: string,
  about: string,
  node: ReactElement,
  attrs: RootAttrs = {},
): AssetEntry {
  const html = renderToStaticMarkup(node);
  // Scenes wrap their drawing in HTML (the seat tag); keep only the drawing.
  const start = html.indexOf('<svg');
  const end = html.lastIndexOf('</svg>') + '</svg>'.length;
  let svg = html.slice(start, end);
  const extra = Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${String(v)}"`)
    .join('');
  svg = svg.replace('<svg', `<svg${extra}`);
  return { group, name, about, svg };
}

const GREY = 'var(--color-surface-2)';
const INK = 'var(--color-ink)';

/** The round avatar crop (CharacterAvatar draws the circle with CSS; a file needs it drawn). */
function Avatar({ hair }: { hair: (typeof HAIRS)[number] }) {
  return (
    <svg viewBox="26 18 68 68" width={136} height={136}>
      <defs>
        <clipPath id="avatar-clip">
          <circle cx="60" cy="52" r="34" />
        </clipPath>
      </defs>
      <circle cx="60" cy="52" r="34" fill={GREY} />
      <g clipPath="url(#avatar-clip)">
        <CharacterParts look={{ hair }} />
      </g>
    </svg>
  );
}

export function renderAssets(): AssetEntry[] {
  const list: AssetEntry[] = [
    entry('brand', 'logo-mark', 'The "b" bracket mark beside the wordmark.', <LogoMark />),
    entry('brand', 'google', 'Google mark on the "Continue with Google" button.', <GoogleMark />),
    entry('brand', 'github', 'GitHub mark on the "Continue with GitHub" button.', <GitHubMark />),

    entry('characters', 'character', 'The Begin character, default look.', <Character />),
    entry('characters', 'character-round', 'The rounder body shape.', <Character shape="round" />),
    entry(
      'characters',
      'character-bust',
      'Head and shoulders, used at tables.',
      <Character bust />,
    ),
    ...HAIRS.map((hair) =>
      entry('characters/hair', hair, `Hair: ${hair}.`, <Character hair={hair} />),
    ),
    ...PROPS.map((prop) =>
      entry('characters/props', prop, `Holding a ${prop}.`, <Character prop={prop} />),
    ),
    ...MOUTHS.map((mouth) =>
      entry('characters/mouths', mouth, `Mouth: ${mouth}.`, <Character mouth={mouth} />),
    ),
    ...HAIRS.map((hair) =>
      entry('characters/avatars', hair, `Round avatar, ${hair} hair.`, <Avatar hair={hair} />),
    ),

    entry('campus', 'hostel', 'Hostel block with laundry line.', <Hostel />),
    entry('campus', 'library', 'Library with clock and bookmark.', <Library />),
    entry('campus', 'canteen', 'Canteen with bunting.', <Canteen />),
    entry('campus', 'lab', 'Lab with a bicycle.', <Lab />),
    entry('campus', 'gate', 'Campus gate (empty and error screens).', <Gate />),
    entry('campus', 'tree', 'Tree.', <Tree />),
    entry('campus', 'chair', 'Chair (messages empty state).', <Chair />),
    entry('campus', 'sparks', 'Little sparks.', <Sparks />),

    entry(
      'scenes',
      'round-table',
      'Round table with a free seat (sign-up and log-in).',
      <RoundTableScene />,
    ),
    entry('scenes', 'long-table', 'Long table with a free seat.', <LongTableScene seatLabel="" />),
    entry(
      'scenes',
      'landing-table',
      'Landing "pull up a chair": the table with three seated.',
      <LongTable />,
    ),
    entry('scenes', 'landing-chair', 'Landing: the chair that tucks in.', <TableChair />),

    entry(
      'landing',
      'headline-underline',
      'Coral stroke under "breakthrough."',
      <HeadlineUnderline />,
      { fill: 'none', stroke: 'var(--color-coral)', 'stroke-width': 5, 'stroke-linecap': 'round' },
    ),
    entry(
      'landing',
      'plan-arcs',
      'Arcs joining the people in "One person is a plan."',
      <PlanArcs />,
      {
        fill: 'none',
        stroke: 'var(--color-coral)',
        'stroke-width': 2,
        'stroke-linecap': 'round',
      },
    ),
  ];
  // The logo mark and GitHub mark use the text colour; files get ink.
  return list.map((a) => ({ ...a, svg: a.svg.replaceAll('currentColor', INK) }));
}
