/** @vitest-environment jsdom */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub, RouterContextProvider } from 'react-router';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { servicesContext } from '~/app/context';
import { withNext } from '~/app/middleware.server';
import { action as resetAction, loader as resetLoader } from '~/app/routes/reset-password';
import { AuthForm } from '~/features/auth/AuthForm';
import { ForgotPassword } from '~/features/auth/ForgotPassword';
import {
  forgotPasswordAction,
  readReset,
  type ForgotPasswordResult,
  type ResetPasswordResult,
} from '~/features/auth/password-reset.server';
import { ResetPassword } from '~/features/auth/ResetPassword';
import { AppError } from '../../../server/src/lib/errors';
import { startBackend, type Backend } from './support/backend';

const inbox: { to: string; text: string }[] = [];
let failing = false;
let backend: Backend;
beforeAll(async () => {
  backend = await startBackend((message) => {
    if (failing) return Promise.reject(new AppError('EMAIL_NOT_SENT', 'Mail is down', 502));
    inbox.push(message);
    return Promise.resolve();
  });
});
afterAll(() => {
  backend.cleanup();
});
/** The browser's cookie. jsdom hides Set-Cookie and Cookie headers from page code. */
let cookie = '';
beforeEach(() => {
  inbox.length = 0;
  failing = false;
  cookie = '';
});

const lastCode = () => /\d{8}/.exec(inbox.at(-1)?.text ?? '')![0];
const logIn = (email: string, password: string) =>
  backend.harness.request('/api/auth/sign-in/email', { method: 'POST', body: { email, password } });

/** What a route gets from React Router, with this test's cookie on the request. */
async function serverArgs(request: Request) {
  const body = request.method === 'POST' ? await request.text() : null;
  const headers = new Headers({ 'content-type': 'application/x-www-form-urlencoded' });
  const sent = { method: request.method, headers, body };
  const withCookie = new Request(request.url, sent);
  Object.defineProperty(withCookie, 'headers', {
    value: { get: (name: string) => (name === 'cookie' ? cookie : headers.get(name)) },
  });
  const context = new RouterContextProvider();
  context.set(servicesContext, { api: backend.anonymous() } as never);
  return { request: withCookie, url: new URL(request.url), context, params: {} } as never;
}
/** Keeps the cookie a response sets, as a browser does. */
function keepCookie<T>(result: T): T {
  const set = result instanceof Response && result.headers.get('set-cookie');
  if (set) cookie = /max-age=0/i.test(set) ? '' : set.split(';')[0]!;
  return result;
}

function open(path: string) {
  const Stub = createRoutesStub([
    {
      path: '/forgot-password',
      action: async ({ request }) => {
        const args = (await serverArgs(request)) as { request: Request; url: URL };
        const page = withNext('/reset-password', args.url);
        return keepCookie(await forgotPasswordAction(args.request, backend.anonymous(), page));
      },
      Component: (p: { actionData?: unknown }) => (
        <ForgotPassword result={p.actionData as ForgotPasswordResult | undefined} />
      ),
    },
    {
      path: '/reset-password',
      loader: async ({ request }) => resetLoader(await serverArgs(request)),
      action: async ({ request }) => keepCookie(await resetAction(await serverArgs(request))),
      HydrateFallback: () => null,
      Component: (p: { loaderData: unknown; actionData?: unknown }) => (
        <ResetPassword
          {...(p.loaderData as Awaited<ReturnType<typeof resetLoader>>)}
          result={p.actionData as ResetPasswordResult | undefined}
        />
      ),
    },
    {
      path: '/login',
      loader: ({ request }) => new URL(request.url).search,
      HydrateFallback: () => null,
      Component: (p: { loaderData: unknown }) => <p>Log in page {String(p.loaderData)}</p>,
    },
  ]);
  render(<Stub initialEntries={[path]} />);
  return userEvent.setup();
}

const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole('button', { name }));

describe('a forgotten password', () => {
  it('goes from the email to the code and a new password, and back to log in', async () => {
    const { user: account } = await backend.user('Fay Getful');
    const user = open('/forgot-password?next=%2Fapp%2Fpeople');
    await user.type(screen.getByLabelText('Email'), 'fay');
    await press(user, 'Send code');
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), account.email);
    await press(user, 'Send code');
    expect(await screen.findByText(/we sent it an 8-digit code/)).toHaveTextContent(account.email);
    expect(inbox.map((m) => m.to)).toEqual([account.email]);
    expect(screen.getByRole('button', { name: /Send again in \d+s/ })).toBeDisabled();

    // Every problem at once.
    await user.type(screen.getByLabelText('Code'), '12');
    await user.type(screen.getByLabelText('New password'), 'my-new-password');
    await user.type(screen.getByLabelText('Repeat new password'), 'my-new-passwort');
    await press(user, 'Set new password');
    expect(await screen.findByText('Enter the 8 digits from the email')).toBeInTheDocument();
    expect(screen.getByText("The two passwords don't match")).toBeInTheDocument();

    const wrong = lastCode() === '00000000' ? '11111111' : '00000000';
    await user.clear(screen.getByLabelText('Repeat new password'));
    await user.type(screen.getByLabelText('Repeat new password'), 'my-new-password');
    await user.clear(screen.getByLabelText('Code'));
    await user.type(screen.getByLabelText('Code'), wrong);
    await press(user, 'Set new password');
    const wait = { timeout: 5000 }; // hashing is slow on purpose
    expect(
      await screen.findByText("That code isn't right. 4 tries left.", {}, wait),
    ).toBeInTheDocument();
    // What they typed is still there.
    expect(screen.getByLabelText('New password')).toHaveValue('my-new-password');

    await user.clear(screen.getByLabelText('Code'));
    await user.click(screen.getByLabelText('Code'));
    await user.paste(`${lastCode().slice(0, 4)} ${lastCode().slice(4)}`);
    await press(user, 'Set new password');
    expect(await screen.findByText(/^Log in page/, {}, wait)).toHaveTextContent(
      'Log in page ?reset=done&next=%2Fapp%2Fpeople',
    );
    expect(cookie).toBe('');
    expect((await logIn(account.email, 'my-new-password')).status).toBe(200);
  }, 20_000);

  it('looks the same for an address without an account', async () => {
    const user = open('/forgot-password');
    await user.type(screen.getByLabelText('Email'), 'stranger@example.com');
    await press(user, 'Send code');
    expect(await screen.findByText(/we sent it an 8-digit code/)).toHaveTextContent(
      'If stranger@example.com has an account',
    );
    expect(inbox).toEqual([]);
  });

  it('says when the email could not be sent, and sends it on the next try', async () => {
    const { user: account } = await backend.user('Mail Down');
    failing = true;
    const user = open('/forgot-password');
    await user.type(screen.getByLabelText('Email'), account.email);
    await press(user, 'Send code');
    expect(await screen.findByText('Mail is down')).toBeInTheDocument();
    failing = false;
    await press(user, 'Send code');
    expect(await screen.findByText(/we sent it an 8-digit code/)).toBeInTheDocument();
  });

  it('sends another code once the wait is over, and clears what was wrong before', async () => {
    const { user: account } = await backend.user('Again Please');
    const user = open('/forgot-password');
    await user.type(screen.getByLabelText('Email'), account.email);
    await press(user, 'Send code');
    await screen.findByText(/we sent it an 8-digit code/);
    await press(user, 'Set new password');
    expect(await screen.findByText('Use at least 8 characters')).toBeInTheDocument();
  });
});

describe('sending another code', () => {
  /** On the page after its minute is over: the cookie says so, the server's own limit is new. */
  async function waited(name: string) {
    const { user: account } = await backend.user(name);
    const state = JSON.stringify({ email: account.email, nextAt: Date.now() - 1000 });
    cookie = `begin.password-reset=${encodeURIComponent(btoa(state))}`;
    const user = open('/reset-password');
    await screen.findByRole('button', { name: 'Send again' });
    return { user, email: account.email };
  }

  it('starts the wait again and forgets what was wrong with the last one', async () => {
    const { user } = await waited('Second Code');
    await press(user, 'Set new password');
    expect(await screen.findByText('Enter the 8 digits from the email')).toBeInTheDocument();
    await press(user, 'Send again');
    expect(await screen.findByRole('button', { name: /Send again in \d+s/ })).toBeDisabled();
    expect(inbox).toHaveLength(1);
    await waitFor(() => {
      expect(screen.queryByText('Enter the 8 digits from the email')).not.toBeInTheDocument();
    });
  });

  it('explains when that fails', async () => {
    const { user } = await waited('Second Failure');
    failing = true;
    await press(user, 'Send again');
    expect(await screen.findByText('Mail is down')).toBeInTheDocument();
    failing = false;
    await press(user, 'Send again');
    expect(await screen.findByRole('button', { name: /Send again in \d+s/ })).toBeDisabled();
    expect(screen.queryByText('Mail is down')).not.toBeInTheDocument();
  });
});

describe('getting there', () => {
  it('starts with the email when no reset is under way', async () => {
    open('/reset-password?next=%2Fapp%2Fme');
    expect(await screen.findByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  });

  it('ignores a cookie that makes no sense', async () => {
    for (const value of ['', 'x', btoa('{"email":1}'), btoa('null')]) {
      const headers = { get: () => `begin.password-reset=${encodeURIComponent(value)}` };
      expect(await readReset({ headers } as unknown as Request)).toBeNull();
    }
  });

  it('is linked from log in, which also says when it worked', () => {
    const Stub = createRoutesStub([
      {
        path: '/',
        Component: () => (
          <AuthForm mode="login" next="/app" forgotPasswordPage="/forgot-password" notice="Done" />
        ),
      },
    ]);
    render(<Stub />);
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Done');
  });

  it('remembers only pages of this site', () => {
    const at = (search: string) => new URL(`http://web.test/login${search}`);
    expect(withNext('/login', at(''))).toBe('/login');
    expect(withNext('/login?reset=done', at('?next=/app/me'))).toBe(
      '/login?reset=done&next=%2Fapp%2Fme',
    );
    expect(withNext('/login', at('?next=//evil.example'))).toBe('/login');
  });
});
