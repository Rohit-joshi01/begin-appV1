import {
  Bell,
  House,
  Inbox,
  Megaphone,
  MessageSquare,
  Rocket,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { cx } from '~/lib/cx';
import { settled, step, travelling, type Span } from './pill';
import styles from './FloatingNav.module.css';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** The seven destinations of the floating pill, in the recording's order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/app', label: 'Today', icon: House, end: true },
  { to: '/app/open-calls', label: 'Open calls', icon: Megaphone },
  { to: '/app/people', label: 'People', icon: Users },
  { to: '/app/ventures', label: 'Ventures', icon: Rocket },
  { to: '/app/requests', label: 'Requests', icon: Inbox },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
  { to: '/app/updates', label: 'Updates', icon: Bell },
];

/** The label width transition in FloatingNav.module.css; the pill follows the items until it ends. */
const LABEL_MS = 500;
/** Longest a slide can run. */
const MAX_SLIDE_MS = 1200;

/**
 * The floating nav, as in the recording: a capsule of dark glass with icon buttons. The current
 * destination sits in a white pill with its label. Picking another one slides the pill there,
 * stretching on the way while the labels step aside, and the bar eases to its new width.
 *
 * Without JavaScript the current item paints its own white background, so nothing waits on the
 * animation; once mounted, a single sliding pill takes over.
 */
export function FloatingNav({ badges = {} }: { badges?: Partial<Record<string, number>> }) {
  const { pathname } = useLocation();
  const pill = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const span = useRef<Span | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const box = pill.current;
    const el = thumb.current;
    if (!box || !el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let started = 0;
    let last = 0;

    const target = (): Span | null => {
      const link = box.querySelector<HTMLElement>('[aria-current="page"]');
      if (!link) return null;
      // Measured against the bar itself, whatever the links' offset parent is.
      const l =
        link.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientLeft;
      return { l, r: l + link.offsetWidth };
    };
    const paint = (s: Span, moving: boolean) => {
      el.style.transform = `translateX(${String(s.l)}px)`;
      el.style.width = `${String(s.r - s.l)}px`;
      box.dataset.moving = String(moving);
    };

    const tick = (now: number) => {
      const goal = target();
      if (!goal) {
        el.dataset.on = 'false';
        frame = 0;
        return;
      }
      el.dataset.on = 'true';
      const cur = span.current;
      if (!cur || still) {
        span.current = goal;
        paint(goal, false);
      } else {
        const next = step(cur, goal, Math.min(64, now - last || 16));
        span.current = next;
        paint(next, travelling(next, goal));
      }
      last = now;
      // Keep following until the pill is home and the labels have finished resizing the items
      // (the goal itself moves while they do).
      const elapsed = now - started;
      if ((settled(span.current, goal) && elapsed > LABEL_MS) || elapsed > MAX_SLIDE_MS) {
        span.current = goal;
        paint(goal, false);
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const run = () => {
      cancelAnimationFrame(frame);
      started = performance.now();
      last = started;
      frame = requestAnimationFrame(tick);
    };

    run();
    setReady(true);
    const ro = new ResizeObserver(run);
    ro.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [pathname]);

  return (
    <nav className={styles.wrap} aria-label="Main">
      <div ref={pill} className={cx(styles.pill, ready && styles.ready)} data-moving="false">
        <span ref={thumb} className={styles.thumb} data-on="false" aria-hidden="true" />
        <ul className={styles.list}>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
            const count = badges[to] ?? 0;
            return (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  prefetch="intent"
                  className={({ isActive }) => cx(styles.item, isActive && styles.active)}
                  aria-label={count > 0 ? `${label}, ${String(count)} new` : label}
                  title={label}
                >
                  <Icon aria-hidden="true" className={styles.icon} />
                  <span className={styles.labelTrack}>
                    <span className={styles.label}>{label}</span>
                  </span>
                  {count > 0 && <span className={styles.badge} aria-hidden="true" />}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
