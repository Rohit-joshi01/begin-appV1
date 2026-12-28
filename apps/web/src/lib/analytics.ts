/** Google Analytics 4 (gtag.js). Page views are sent by `usePageViews`, never by the tag itself. */
export const GA_MEASUREMENT_ID = 'G-ESB8PYDWHX';

export const GA_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;

/**
 * Inline bootstrap rendered into <head>. `send_page_view: false` stops the tag's automatic
 * page_view on load, so the initial load and every client-side navigation are each counted once,
 * by the hook.
 */
export const GA_INLINE_SCRIPT = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}', { send_page_view: false });`;

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

export function trackPageView(path: string) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'page_view', {
    send_to: GA_MEASUREMENT_ID,
    page_path: path,
    page_location: window.location.origin + path,
    page_title: document.title,
  });
}
