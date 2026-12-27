import { servicesContext } from '../context';
import { proxyToApi } from '~/lib/server/proxy.server';
import type { Route } from './+types/api-proxy';

/**
 * Resource route: relays /api/auth/* and /api/v1/* to the Begin API (same-origin cookies).
 * In production Cloudflare routes /api/* to the API Worker before it reaches this app, so
 * this serves local development and preview deployments.
 */
export function loader({ request, context }: Route.LoaderArgs) {
  const { apiUrl, fetchApi } = context.get(servicesContext);
  return proxyToApi(request, apiUrl, fetchApi);
}

export function action({ request, context }: Route.ActionArgs) {
  const { apiUrl, fetchApi } = context.get(servicesContext);
  return proxyToApi(request, apiUrl, fetchApi);
}
