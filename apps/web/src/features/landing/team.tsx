import type { CSSProperties } from 'react';
import dev from '@assets/team/dev.svg?raw';
import farhan from '@assets/team/farhan.svg?raw';
import ishaan from '@assets/team/ishaan.svg?raw';
import meera from '@assets/team/meera.svg?raw';
import nisha from '@assets/team/nisha.svg?raw';
import sana from '@assets/team/sana.svg?raw';
import you from '@assets/team/you.svg?raw';
import { rigTeam, type TeamDrawing } from './rig';
import h from './home.module.css';

/** The characters of the new landing page, redrawn with named layers (assest/team). */
export type Member = 'you' | 'meera' | 'dev' | 'sana' | 'nisha' | 'farhan' | 'ishaan';

const DRAWINGS: Record<Member, TeamDrawing> = {
  you: rigTeam(you),
  meera: rigTeam(meera),
  dev: rigTeam(dev),
  sana: rigTeam(sana),
  nisha: rigTeam(nisha),
  farhan: rigTeam(farhan),
  ishaan: rigTeam(ishaan),
};

/**
 * Where the middle of each body is, as a share of the drawing's height. Props stick out on one
 * side, so the drawing's own middle is not it.
 */
export const BODY: Record<Member, number> = {
  you: 0.285,
  meera: 0.495,
  dev: 0.489,
  sana: 0.474,
  nisha: 0.584,
  farhan: 0.597,
  ishaan: 0.674,
};

/** The middle of each whole drawing, prop included, as a share of its height. */
export const MIDDLE: Record<Member, number> = {
  you: 0.366,
  meera: 0.366,
  dev: 0.366,
  sana: 0.366,
  nisha: 0.421,
  farhan: 0.421,
  ishaan: 0.458,
};

/**
 * A character drawn inline, so its legs can walk and its eyes can follow the cursor (unless it is
 * `still`).
 */
export function Figure({ who, still }: { who: Member; still?: boolean }) {
  const { viewBox, width, height, markup } = DRAWINGS[who];
  return (
    <svg
      viewBox={viewBox}
      style={{ aspectRatio: `${String(width)} / ${String(height)}` }}
      fill="none"
      data-folk={who}
      data-still={still ? '' : undefined}
      aria-hidden="true"
      // The markup is the project's own artwork (assest/team), rigged when this module loads.
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

/** A character looking out of the box it is in. The box needs the `peek` class. */
export function Head({ who }: { who: Member }) {
  return (
    <span className={h.head} style={{ '--body': BODY[who] } as CSSProperties}>
      <Figure who={who} />
    </span>
  );
}
