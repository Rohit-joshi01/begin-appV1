import { useEffect, useRef } from 'react';

/** Something worth a pop-up: a Begin notification, or a conversation's latest message. */
export interface DesktopAlert {
  /** Same id with a later `at` alerts again (a conversation's next message). */
  id: string;
  /** When it happened, as an ISO time from the server. */
  at: string;
  text: string;
  href: string | null;
}

export function desktopAlertsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** Whether the browser still lets Begin show alerts; people can take that back at any time. */
export function desktopAlertsAllowed(): boolean {
  return desktopAlertsSupported() && window.Notification.permission === 'granted';
}

/**
 * Shows one pop-up; clicking it brings Begin's tab forward. False when the browser cannot
 * (phones have the Notification API but refuse to show one this way).
 */
export function showDesktopAlert(body: string, tag: string, onClick?: () => void): boolean {
  try {
    const popup = new window.Notification('Begin', { body, tag });
    popup.onclick = () => {
      window.focus();
      popup.close();
      onClick?.();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Shows a pop-up for everything new in `alerts` while the person is not looking at this tab
 * (another tab, window or app). Opt-in from Settings, where the browser's permission is asked
 * for. Whatever was there when the list first loaded (undefined until then) is not announced.
 */
export function useDesktopAlerts(
  alerts: readonly DesktopAlert[] | undefined,
  enabled: boolean,
  open: (href: string) => void,
) {
  const start = useRef<string | null>(null);
  const seen = useRef(new Map<string, string>());
  useEffect(() => {
    if (!alerts) return;
    const first = start.current === null;
    // Older items that only show up later (more pages loaded) are not new either.
    const since = (start.current ??= alerts.reduce((max, a) => (a.at > max ? a.at : max), ''));
    const fresh = first ? [] : alerts.filter((a) => a.at > (seen.current.get(a.id) ?? since));
    for (const a of alerts) seen.current.set(a.id, a.at);
    if (!enabled || !desktopAlertsAllowed()) return;
    if (!document.hidden && document.hasFocus()) return;
    for (const { id, at, text, href } of fresh) {
      showDesktopAlert(text, `${id}:${at}`, () => {
        if (href) open(href);
      });
    }
  }, [alerts, enabled, open]);
}
