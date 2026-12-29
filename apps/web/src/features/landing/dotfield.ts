/**
 * The hero's dot field (DESIGN.md §5.1): a grid of small dots that ripples outward on load; near
 * the pointer dots grow, darken toward ink and lean away like grass, and the nearest one turns
 * tomato. It draws only while on screen and while something is moving.
 */

export const GAP = 28;
export const RADIUS = 1.15;
export const REACH = 170;
export const RIPPLE_S = 1.4;
const LEAN = 6;
const GROW = 1.6;
const GREY = [214, 214, 210] as const; // #d6d6d2
const INK = [20, 20, 20] as const;
const TOMATO = 'rgb(242, 92, 59)';

/** 0 → 1 strength of the pointer's pull on a dot `d` px away. */
export function influence(d: number): number {
  if (d >= REACH) return 0;
  const k = 1 - d / REACH;
  return k * k;
}

/** How visible a dot is while the load ripple spreads (front reaches `maxDist` at RIPPLE_S). */
export function rippleAlpha(dist: number, maxDist: number, seconds: number): number {
  const p = Math.min(1, seconds / RIPPLE_S);
  const front = maxDist * (1 - (1 - p) ** 3); // ease out
  const behind = front - dist;
  return Math.max(0, Math.min(1, behind / 60));
}

/** Grid positions filling a w × h box. */
export function grid(w: number, h: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const ox = ((w % GAP) + GAP) / 2;
  const oy = ((h % GAP) + GAP) / 2;
  for (let y = oy; y < h; y += GAP) for (let x = ox; x < w; x += GAP) out.push({ x, y });
  return out;
}

function mix(a: readonly number[], b: readonly number[], t: number): string {
  const c = a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * t));
  return `rgb(${c.join(', ')})`;
}

/** Starts the field on a canvas; returns the cleanup. `still` draws once, with no motion. */
export function startDotField(canvas: HTMLCanvasElement, still: boolean): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  let dots: { x: number; y: number; k: number }[] = [];
  let w = 0;
  let h = 0;
  let origin = { x: 0, y: 0 };
  let maxDist = 1;
  let start = performance.now();
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;
  let visible = true;

  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = grid(w, h).map((d) => ({ ...d, k: 0 }));
    origin = { x: w / 2, y: h * 0.62 };
    maxDist = Math.hypot(Math.max(origin.x, w - origin.x), Math.max(origin.y, h - origin.y)) + 60;
  };

  const draw = (now: number) => {
    frame = 0;
    const seconds = still ? RIPPLE_S : (now - start) / 1000;
    ctx.clearRect(0, 0, w, h);
    let moving = seconds < RIPPLE_S;
    let nearest: { x: number; y: number; d: number } | null = null;
    for (const dot of dots) {
      const target = pointer ? influence(Math.hypot(dot.x - pointer.x, dot.y - pointer.y)) : 0;
      dot.k += (target - dot.k) * 0.18;
      if (Math.abs(target - dot.k) > 0.004) moving = true;
      const alpha = rippleAlpha(Math.hypot(dot.x - origin.x, dot.y - origin.y), maxDist, seconds);
      if (alpha <= 0) continue;
      let x = dot.x;
      let y = dot.y;
      if (pointer && dot.k > 0.001) {
        const dx = dot.x - pointer.x;
        const dy = dot.y - pointer.y;
        const d = Math.hypot(dx, dy) || 1;
        x += (dx / d) * LEAN * dot.k;
        y += (dy / d) * LEAN * dot.k;
        if (d < REACH && (!nearest || d < nearest.d)) nearest = { x, y, d };
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mix(GREY, INK, dot.k * 0.85);
      ctx.beginPath();
      ctx.arc(x, y, RADIUS + GROW * dot.k, 0, Math.PI * 2);
      ctx.fill();
    }
    if (nearest) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = TOMATO;
      ctx.beginPath();
      ctx.arc(nearest.x, nearest.y, RADIUS + GROW, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (moving && visible && !still) frame = requestAnimationFrame(draw);
  };

  const kick = () => {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  };

  size();
  start = performance.now();
  if (still) draw(start);
  else kick();
  if (still) {
    const ro = new ResizeObserver(() => {
      size();
      draw(performance.now());
    });
    ro.observe(canvas);
    return () => {
      ro.disconnect();
    };
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    pointer = x >= -REACH && y >= -REACH && x <= w + REACH && y <= h + REACH ? { x, y } : null;
    kick();
  };
  const onLeave = () => {
    pointer = null;
    kick();
  };
  // A finger never "leaves" the page, so let go of it when the touch ends or turns into a scroll.
  const onRelease = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') onLeave();
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onRelease, { passive: true });
  window.addEventListener('pointercancel', onRelease, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    kick();
  });
  io.observe(canvas);
  const ro = new ResizeObserver(() => {
    size();
    kick();
  });
  ro.observe(canvas);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onRelease);
    window.removeEventListener('pointercancel', onRelease);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    io.disconnect();
    ro.disconnect();
  };
}
