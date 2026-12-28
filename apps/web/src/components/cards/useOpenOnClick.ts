import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router';

/** Elements that keep their own click behaviour inside a clickable post. */
const INTERACTIVE = 'a, button, input, textarea, select, label, summary, [role="button"]';

/**
 * Click anywhere on a feed post to open `href`, as on a timeline. A click on one of the post's
 * own links or buttons (Relate, Save, Message…) does only that, a click that ends a text
 * selection selects, and Ctrl/⌘/Shift-click opens a new tab. Keyboard users reach the same
 * page through the venture name, which is a real link.
 */
export function useOpenOnClick(href: string) {
  const navigate = useNavigate();
  return (e: MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.button !== 0) return;
    // React bubbles clicks from portals (a dialog opened from the post) through the post too.
    if (!e.currentTarget.contains(e.target as Node)) return;
    const hit = (e.target as Element).closest(INTERACTIVE);
    if (hit && e.currentTarget.contains(hit)) return;
    if (window.getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      window.open(href, '_blank', 'noopener');
      return;
    }
    void navigate(href);
  };
}
