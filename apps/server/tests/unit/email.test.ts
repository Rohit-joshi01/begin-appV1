import { afterEach, describe, expect, it, vi } from 'vitest';
import { resendSender } from '../../src/lib/email';
import { codeEmail } from '../../src/modules/email-verification/code-email';

const message = { to: 'maya@example.com', subject: 'Hi', text: 'Hi', html: '<p>Hi</p>' };
const config = { apiKey: 're_secret', from: 'Begin <hello@begin.test>' };

afterEach(() => vi.restoreAllMocks());

describe('resendSender', () => {
  it('posts the email to Resend with the key and the headers it requires', async () => {
    const fetchImpl = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ id: 'x' })));
    await resendSender(config, fetchImpl)(message);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    const headers = new Headers(init?.headers);
    expect(headers.get('authorization')).toBe('Bearer re_secret');
    expect(headers.get('user-agent')).toBeTruthy();
    expect(JSON.parse(init?.body as string)).toEqual({ from: config.from, ...message });
  });

  it.each([
    [
      'refuses',
      () => Promise.resolve(Response.json({ name: 'validation_error' }, { status: 403 })),
    ],
    [
      'answers with something unreadable',
      () => Promise.resolve(new Response('<h1>', { status: 503 })),
    ],
    ['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
  ])(
    'says the email was not sent when Resend %s, without logging who it was for',
    async (_, answer) => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      await expect(resendSender(config, answer)(message)).rejects.toMatchObject({
        code: 'EMAIL_NOT_SENT',
        status: 502,
      });
      const logged = JSON.stringify(log.mock.calls);
      expect(logged).not.toContain(message.to);
      expect(logged).not.toContain(config.apiKey);
    },
  );
});

describe('codeEmail', () => {
  it('shows the code in the subject, the text and the HTML', () => {
    const email = codeEmail('012345', 10);
    for (const part of [email.subject, email.text, email.html]) expect(part).toContain('012345');
  });
});
