/** @vitest-environment jsdom */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { verifyEmailFirst } from '~/app/middleware.server';
import { loginRedirect } from '~/app/providers/QueryProvider';
import { formatWait } from '~/features/auth/EmailCode';
import { VerifyEmail } from '~/features/auth/VerifyEmail';
import { verifyAction, type VerifyActionResult } from '~/features/auth/verify.server';
import { fetchMyProfile } from '~/features/profile/api';
import type { ApiClient } from '~/lib/api';
import { ApiError } from '~/lib/api-error';
import { AppError } from '../../../server/src/lib/errors';
import { startBackend, type Backend } from './support/backend';

const subjects: string[] = [];
let failing = false;
let backend: Backend;
beforeAll(async () => {
  backend = await startBackend((message) => {
    if (failing) return Promise.reject(new AppError('EMAIL_NOT_SENT', 'Mail is down', 502));
    subjects.push(message.subject);
    return Promise.resolve();
  });
});
afterAll(() => {
  backend.cleanup();
});
beforeEach(() => {
  subjects.length = 0;
  failing = false;
});

const lastCode = () => /\d{6}/.exec(subjects.at(-1) ?? '')![0];

function open(api: ApiClient, email: string) {
  const Stub = createRoutesStub([
    {
      path: '/verify',
      action: ({ request }) => verifyAction(request, api, '/next'),
      Component: (props: { actionData?: unknown }) => (
        <VerifyEmail
          email={email}
          actionResult={props.actionData as VerifyActionResult | undefined}
        />
      ),
    },
    { path: '/next', Component: () => <p>You are in</p> },
  ]);
  render(<Stub initialEntries={['/verify']} />);
}

describe('the page for entering the code', () => {
  it('emails a code on arrival, explains a wrong one and moves on with the right one', async () => {
    const { user: account, api } = await backend.user('Vera Code');
    const user = userEvent.setup();
    open(api, account.email);
    expect(await screen.findByText(/We sent a 6-digit code to/)).toHaveTextContent(account.email);
    expect(subjects).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Send again in \d+s/ })).toBeDisabled();

    const field = screen.getByLabelText('Code');
    const wrong = lastCode() === '000000' ? '111111' : '000000';
    await user.type(field, wrong);
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByText("That code isn't right. 4 tries left.")).toBeInTheDocument();

    await user.clear(field);
    await user.click(field);
    await user.paste(` ${lastCode().slice(0, 3)} ${lastCode().slice(3)}`);
    expect(field).toHaveValue(lastCode());
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByText('You are in')).toBeInTheDocument();
    expect(await fetchMyProfile(api)).toBeNull();
  });

  it('asks for all six digits', async () => {
    const { user: account, api } = await backend.user('Short Code');
    const user = userEvent.setup();
    open(api, account.email);
    await user.type(screen.getByLabelText('Code'), '12a3');
    await user.click(screen.getByRole('button', { name: 'Confirm email' }));
    expect(await screen.findByText('Enter the 6 digits from the email')).toBeInTheDocument();
  });

  it('says when the email could not be sent, and sends it on the next try', async () => {
    failing = true;
    const { user: account, api } = await backend.user('No Mail');
    const user = userEvent.setup();
    open(api, account.email);
    expect(await screen.findByText('Mail is down')).toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole('button', { name: 'Send again' }));
    expect(await screen.findByText(/We sent a 6-digit code to/)).toBeInTheDocument();
    await waitFor(() => {
      expect(subjects).toHaveLength(1);
    });
  });

  it('writes waiting times people can read', () => {
    expect([formatWait(45), formatWait(600), formatWait(3541)]).toEqual([
      '45s',
      '10 min',
      '60 min',
    ]);
  });
});

describe('getting there', () => {
  it('sends unconfirmed people from a page to /verify and back', async () => {
    const { api } = await backend.user('Una Verified');
    const url = new URL('http://web.test/app/people?q=a');
    const thrown: unknown = await fetchMyProfile(api)
      .catch(verifyEmailFirst(url))
      .catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get('location')).toBe(
      '/verify?next=%2Fapp%2Fpeople%3Fq%3Da',
    );
  });

  it('passes other problems on', () => {
    const error = new ApiError('FORBIDDEN', 'No', 403);
    expect(() => verifyEmailFirst(new URL('http://web.test/app'))(error)).toThrow(error);
  });

  it('does the same for pages opened from the cache', () => {
    const error = new ApiError('EMAIL_NOT_VERIFIED', 'Confirm', 403);
    expect(loginRedirect(error, { pathname: '/app', search: '' })).toBe('/verify?next=%2Fapp');
  });
});
