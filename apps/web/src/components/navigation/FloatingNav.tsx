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
import { NavLink } from 'react-router';
import { cx } from '~/lib/cx';
import styles from './FloatingNav.module.css';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** The seven destinations of the black floating pill, in the recording's order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/app', label: 'Today', icon: House, end: true },
  { to: '/app/open-calls', label: 'Open calls', icon: Megaphone },
  { to: '/app/people', label: 'People', icon: Users },
  { to: '/app/ventures', label: 'Ventures', icon: Rocket },
  { to: '/app/requests', label: 'Requests', icon: Inbox },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
  { to: '/app/updates', label: 'Updates', icon: Bell },
];

/**
 * Floating black pill navigation. The active destination expands into a white pill with its
 * label; the others are icon buttons with accessible names and tooltips.
 */
export function FloatingNav({ badges = {} }: { badges?: Partial<Record<string, number>> }) {
  return (
    <nav className={styles.wrap} aria-label="Main">
      <ul className={styles.pill}>
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
          const count = badges[to] ?? 0;
          return (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                prefetch="intent"
                className={({ isActive }) => cx(styles.item, isActive && styles.active)}
                aria-label={count > 0 ? `${label}, ${count} new` : label}
                title={label}
              >
                <Icon aria-hidden="true" className={styles.icon} />
                <span className={styles.label}>{label}</span>
                {count > 0 && <span className={styles.badge} aria-hidden="true" />}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
