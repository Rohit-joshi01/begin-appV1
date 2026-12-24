/**
 * Geometry for the nav's liquid glass: a refraction map for its rim, the squash of the droplet that
 * flows between links, and the direction of the light that follows the cursor. Pure functions, so
 * they are tested without a browser.
 */

/** Neutral value of a displacement channel: no movement. */
export const NEUTRAL = 128;

/**
 * An RGBA displacement map for a rounded rectangle `w` × `h` with corner `radius`, for SVG
 * feDisplacementMap (red = x, green = y). In a band `band` px wide along the edge the map pulls each
 * pixel from further inside, strongest at the rim, so the backdrop bends there like thick glass.
 * The middle and everything outside the shape are left alone.
 */
export function lensMap(
  w: number,
  h: number,
  radius: number,
  band: number,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(w * h * 4);
  const hx = w / 2;
  const hy = h / 2;
  const r = Math.max(0, Math.min(radius, hx, hy));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const px = x + 0.5 - hx;
      const py = y + 0.5 - hy;
      // Signed distance to the rounded rectangle (negative inside).
      const qx = Math.abs(px) - (hx - r);
      const qy = Math.abs(py) - (hy - r);
      const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const depth = -sd;
      let dx = 0;
      let dy = 0;
      if (depth > 0 && depth < band) {
        const t = 1 - depth / band;
        const k = t * t;
        // Outward normal: from the corner centre in the corners, straight out along the sides.
        let nx = 0;
        let ny = 0;
        if (qx > 0 && qy > 0) {
          const l = Math.hypot(qx, qy);
          nx = qx / l;
          ny = qy / l;
        } else if (qx > qy) nx = 1;
        else ny = 1;
        dx = -nx * Math.sign(px) * k;
        dy = -ny * Math.sign(py) * k;
      }
      const i = (y * w + x) * 4;
      out[i] = Math.round(NEUTRAL + dx * 127);
      out[i + 1] = Math.round(NEUTRAL + dy * 127);
      out[i + 2] = NEUTRAL;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** A droplet stretched wider than its resting width gets thinner, like liquid; it never fattens. */
export function squash(width: number, rest: number): number {
  if (rest <= 0 || width <= rest) return 1;
  return Math.max(0.72, Math.sqrt(rest / width));
}

/**
 * The CSS linear-gradient angle (0–360 deg) whose start faces a light at (`dx`, `dy`) from the centre, so
 * the bright edge of the rim is the one nearest the cursor.
 */
export function lightAngle(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 180;
  const deg = (Math.atan2(-dx, dy) * 180) / Math.PI;
  return (deg + 360) % 360;
}
