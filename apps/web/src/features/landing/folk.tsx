import type { CSSProperties } from 'react';
import dev from '@assets/folk/dev.svg?raw';
import farhan from '@assets/folk/farhan.svg?raw';
import isha from '@assets/folk/isha.svg?raw';
import ishaan from '@assets/folk/ishaan.svg?raw';
import kabir from '@assets/folk/kabir.svg?raw';
import meera from '@assets/folk/meera.svg?raw';
import nisha from '@assets/folk/nisha.svg?raw';
import riya from '@assets/folk/riya.svg?raw';
import sana from '@assets/folk/sana.svg?raw';
import you from '@assets/folk/you.svg?raw';
import { CAST, type Who } from './cast';
import { rigFolk, type Rigged } from './rig';

const FILES: Record<Who, string> = {
  you,
  meera,
  dev,
  sana,
  kabir,
  isha,
  nisha,
  farhan,
  ishaan,
  riya,
};

const rigs = new Map<Who, Rigged>();

/** The rigged drawing for a character (rigged once, then cached). */
export function rigFor(who: Who): Rigged {
  let r = rigs.get(who);
  if (!r) {
    r = rigFolk(FILES[who]);
    rigs.set(who, r);
  }
  return r;
}

interface FolkProps {
  who: Who;
  /** Eyes do not follow the cursor (small faces, avatars). */
  still?: boolean;
  /** Accessible name; omit for decorative characters. */
  title?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * A character from the designed cast, inline so its legs, eyes and body can move
 * (DESIGN.md §3.3). Drawn at its own aspect ratio; size it with CSS height.
 */
export function Folk({ who, still, title, className, style }: FolkProps) {
  const r = rigFor(who);
  return (
    <svg
      viewBox={r.viewBox}
      className={className}
      style={{ aspectRatio: `${String(r.width)} / ${String(r.height)}`, ...style }}
      fill="none"
      data-folk={who}
      data-still={still ? '' : undefined}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      // The markup is the project's own artwork (assest/folk), rigged when this module loads.
      dangerouslySetInnerHTML={{ __html: r.markup }}
    />
  );
}

/** The head-and-shoulders crop of a character, for faces and avatars. */
export function FolkFace({
  who,
  className,
  title,
}: {
  who: Who;
  className?: string;
  title?: string;
}) {
  const r = rigFor(who);
  return (
    <svg
      viewBox={r.faceBox}
      className={className}
      fill="none"
      data-folk={who}
      data-still=""
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: r.markup }}
    />
  );
}

export function labelOf(who: Who): string {
  return `${CAST[who].name} · ${CAST[who].role}`;
}
