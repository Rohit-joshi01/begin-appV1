import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import { Toaster } from '~/components/shared/Toaster';
import { usePageViews } from '~/hooks/usePageViews';
import { GA_INLINE_SCRIPT, GA_SCRIPT_SRC } from '~/lib/analytics';
import { StoresProvider } from '~/stores/StoresProvider';
import '~/styles/global.css';
import type { Route } from './+types/root';
import { servicesContext } from './context';
import { servicesMiddleware } from './middleware.server';
import { ApiProvider } from './providers/ApiProvider';
import { QueryProvider } from './providers/QueryProvider';
import { ErrorScreen } from './layouts/ErrorScreen';
import { stayWithinApp } from './revalidate';

export const middleware: Route.MiddlewareFunction[] = [servicesMiddleware];

export async function loader({ request, context }: Route.LoaderArgs) {
  const session = await context.get(servicesContext).getSession();
  return {
    origin: new URL(request.url).origin,
    user: session
      ? { id: session.user.id, name: session.user.name, email: session.user.email }
      : null,
  };
}

export const shouldRevalidate = stayWithinApp;

export const links: Route.LinksFunction = () => [
  { rel: 'icon', href: '/brand/favicon.svg', type: 'image/svg+xml' },
];

export function meta(): Route.MetaDescriptors {
  return [
    { title: 'Begin — find the people closest to your next breakthrough' },
    {
      name: 'description',
      content:
        'Begin helps students find teammates on their own campus first, then nearby campuses, then their city.',
    },
    { name: 'theme-color', content: '#ffffff' },
  ];
}

export function Layout({ children }: { children: React.ReactNode }) {
  usePageViews();
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
        <script async src={GA_SCRIPT_SRC} />
        <script dangerouslySetInnerHTML={{ __html: GA_INLINE_SCRIPT }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function useRootData() {
  return useRouteLoaderData<typeof loader>('root');
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <QueryProvider>
      <ApiProvider origin={loaderData.origin}>
        <StoresProvider>
          <Outlet />
          <Toaster />
        </StoresProvider>
      </ApiProvider>
    </QueryProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error)) {
    return <ErrorScreen status={error.status} />;
  }
  if (import.meta.env.DEV && error instanceof Error) {
    console.error(error);
  }
  return <ErrorScreen status={500} />;
}
