import { useEffect } from 'react';
import { TZ_COOKIE } from '~/lib/dates';

/** Remembers the browser's time zone so the server can greet "Good evening" at the right hour. */
export function useTimeZoneCookie() {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && !document.cookie.includes(`${TZ_COOKIE}=${encodeURIComponent(tz)}`)) {
      document.cookie = `${TZ_COOKIE}=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    }
  }, []);
}
