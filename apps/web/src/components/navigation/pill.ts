/**
 * Motion for the floating nav's white pill (the recording in assest/refernece): when you pick
 * another destination the pill slides there with its leading edge ahead of its trailing edge, so it
 * stretches into a long drop on the way and closes up on arrival. Pure, so it is unit-tested.
 */

export interface Span {
  l: number;
  r: number;
}

/** Per-frame share of the remaining distance each edge covers (at 60 fps). */
export const LEAD_RATE = 0.3;
export const TRAIL_RATE = 0.15;

/**
 * One frame of the slide from `cur` toward `target`. The edge on the side of travel moves at the
 * lead rate and the other edge at the trail rate; `dt` is the frame time in ms, so the motion is
 * the same at any refresh rate.
 */
export function step(cur: Span, target: Span, dt = 1000 / 60): Span {
  const right = (target.l + target.r) / 2 >= (cur.l + cur.r) / 2;
  const k = (rate: number) => 1 - (1 - rate) ** (dt / (1000 / 60));
  const lead = k(LEAD_RATE);
  const trail = k(TRAIL_RATE);
  return {
    l: cur.l + (target.l - cur.l) * (right ? trail : lead),
    r: cur.r + (target.r - cur.r) * (right ? lead : trail),
  };
}

/** Close enough to stop animating. */
export function settled(cur: Span, target: Span, within = 0.5): boolean {
  return Math.abs(cur.l - target.l) < within && Math.abs(cur.r - target.r) < within;
}

/** Whether the pill is far enough from home that labels should hide while it travels. */
export function travelling(cur: Span, target: Span, beyond = 12): boolean {
  return Math.abs((cur.l + cur.r) / 2 - (target.l + target.r) / 2) > beyond;
}
