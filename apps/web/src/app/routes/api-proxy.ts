import { getWebConfig } from '~/lib/server/env.server';
import { proxyToApi } from '~/lib/server/proxy.server';
import type { Route } from './+types/api-proxy';

/** Resource route: relays /api/auth/* and /api/v1/* to the Begin API (same-origin cookies). */
export function loader({ request }: Route.LoaderArgs) {
  return proxyToApi(request, getWebConfig().apiUrl);
}

export function action({ request }: Route.ActionArgs) {
  return proxyToApi(request, getWebConfig().apiUrl);
}
