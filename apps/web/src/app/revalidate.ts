import type { ShouldRevalidateFunctionArgs } from 'react-router';

const inApp = (url: URL) => url.pathname === '/app' || url.pathname.startsWith('/app/');

/**
 * `shouldRevalidate` for the root and app-layout routes.
 *
 * Moving between /app pages, or changing their search params (?c=, ?tab=), needs nothing new
 * from those loaders: the session user, origin and realtime URL stay the same, and the profile
 * and notifications live in the query cache (notifications refetch on their own). Re-running
 * them cost every click a server round trip (session check, then profile and notifications)
 * before the page could change. Skipping them lets an in-app click make no server request at
 * all when the page's data is cached; an ended session is caught by `loginRedirect` instead.
 * Form submissions, and moves into or out of /app (log in, log out), revalidate as before.
 */
export function stayWithinApp({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs): boolean {
  if (!formMethod && inApp(currentUrl) && inApp(nextUrl)) return false;
  return defaultShouldRevalidate;
}
