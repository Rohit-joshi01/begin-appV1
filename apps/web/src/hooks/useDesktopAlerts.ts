import { useEffect, useRef } from 'react';
import { describeNotification } from '~/features/updates/notification-text';
import type { Notification } from '~/types/api';

export function desktopAlertsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Shows a browser notification for each new Begin notification that arrives while this tab is
 * in the background. Opt-in from Settings; the browser's own permission is asked for there.
 * Notifications already present when the page loaded are never re-announced.
 */
export function useDesktopAlerts(
  notifications: readonly Notification[] | undefined,
  enabled: boolean,
) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!notifications) return;
    if (seen.current === null) {
      seen.current = new Set(notifications.map((n) => n.id));
      return;
    }
    const fresh = notifications.filter((n) => !n.readAt && !seen.current?.has(n.id));
    for (const n of notifications) seen.current.add(n.id);
    if (
      !enabled ||
      !desktopAlertsSupported() ||
      window.Notification.permission !== 'granted' ||
      !document.hidden
    )
      return;
    for (const n of fresh) {
      const { text } = describeNotification(n);
      new window.Notification('Begin', { body: text, tag: n.id });
    }
  }, [notifications, enabled]);
}
