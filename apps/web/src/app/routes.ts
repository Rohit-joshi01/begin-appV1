import { index, layout, prefix, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/landing.tsx'),
  route('login', 'routes/login.tsx'),
  route('signup', 'routes/signup.tsx'),
  route('logout', 'routes/logout.ts'),
  route('verify', 'routes/verify.tsx'),
  route('forgot-password', 'routes/forgot-password.tsx'),
  route('reset-password', 'routes/reset-password.tsx'),
  route('onboarding', 'routes/onboarding.tsx'),
  route('api/*', 'routes/api-proxy.ts'),
  ...prefix('app', [
    layout('routes/app-layout.tsx', [
      index('routes/app.today.tsx'),
      route('open-calls', 'routes/app.open-calls.tsx'),
      route('people', 'routes/app.people.tsx'),
      route('ventures', 'routes/app.ventures.tsx'),
      route('ventures/new', 'routes/app.ventures.new.tsx'),
      route('requests', 'routes/app.requests.tsx'),
      route('messages', 'routes/app.messages.tsx'),
      route('updates', 'routes/app.updates.tsx'),
      route('me', 'routes/app.me.tsx'),
      route('settings', 'routes/app.settings.tsx'),
      route('search', 'routes/app.search.tsx'),
    ]),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
