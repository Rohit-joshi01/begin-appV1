import type { EmailConfig } from '../config/env';
import { AppError } from './errors';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends one email, or throws EMAIL_NOT_SENT. */
export type EmailSender = (message: EmailMessage) => Promise<void>;

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 10_000;

const notSent = () =>
  new AppError('EMAIL_NOT_SENT', "We couldn't send the email. Try again in a moment.", 502);

/**
 * Sends through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * A plain `fetch` keeps their SDK out of the Worker. Failures are logged with Resend's status
 * and error name only: never the address, the message or the key.
 */
export function resendSender(
  { apiKey, from }: EmailConfig,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): EmailSender {
  return async (message) => {
    let res: Response;
    try {
      res = await fetchImpl(RESEND_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
          // Resend answers 403 to requests without one.
          'user-agent': 'begin-server/1.0',
        },
        body: JSON.stringify({ from, ...message }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      console.error('[email] Resend could not be reached', error instanceof Error && error.name);
      throw notSent();
    }
    if (res.ok) return;
    const problem: unknown = await res.json().catch(() => null);
    const name =
      typeof problem === 'object' && problem && 'name' in problem ? String(problem.name) : '';
    console.error('[email] Resend refused an email', res.status, name);
    throw notSent();
  };
}
