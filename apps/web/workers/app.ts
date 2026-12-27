/**
 * Cloudflare Worker entry for the web app: React Router SSR in the Workers runtime.
 * Static files (build/client) are served by Workers Assets before this code runs; every other
 * request is rendered here. Bindings are handed to the app per request through the router
 * context (webEnvContext), never through globals.
 */
import { createRequestHandler, RouterContextProvider } from 'react-router';
import { webEnvContext } from '~/app/context';
import { passToApi, type WebEnv } from '~/lib/server/env.server';

const handleRequest = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
);

export default {
  fetch(request: Request, env: WebEnv): Promise<Response> {
    const api = passToApi(request, env);
    if (api) return api;
    const context = new RouterContextProvider();
    context.set(webEnvContext, env);
    return handleRequest(request, context);
  },
};
