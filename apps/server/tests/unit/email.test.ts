import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeEmail } from '../../src/lib/code-email';
import { resendSender } from '../../src/lib/email';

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
  it('says the same as plain text and as HTML', () => {
    const texts = { title: 'Hello', intro: 'Type this in', code: '012345', ignore: 'Not you?' };
    const email = codeEmail({ subject: 'Hi', ...texts });
    expect(email.subject).toBe('Hi');
    expect(email.html).toContain(texts.title);
    for (const text of [texts.intro, texts.code, texts.ignore]) {
      expect(email.text).toContain(text);
      expect(email.html).toContain(text);
    }
  });
});
