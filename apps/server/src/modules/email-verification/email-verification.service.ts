/**
 * Confirms that an account's email address belongs to the person using it: a six-digit code is
 * emailed to it and typed back in. Codes only ever go to the signed-in account's own address.
 */
import { user as userTable, type Database } from '@begin/db';
import { EMAIL_CODE_LENGTH, type EmailCodeRequestView } from '@begin/validators';
import { and, eq } from 'drizzle-orm';
import { codeEmail } from '../../lib/code-email';
import type { EmailSender } from '../../lib/email';
import { CODE_MINUTES, issueCode, redeemCode } from '../../lib/email-code';

interface Account {
  id: string;
  email: string;
}

const purposeOf = ({ id, email }: Account) => ({ id: `email-code:${id}`, email });

export async function sendCode(
  db: Database,
  secret: string,
  send: EmailSender,
  account: Account,
  now = Date.now(),
): Promise<EmailCodeRequestView> {
  const deliver = (code: string) =>
    send({
      to: account.email,
      // Nothing here comes from the account's owner (such as their name): anyone can sign up
      // with someone else's address, and could otherwise write to them through us.
      ...codeEmail({
        subject: `${code} is your Begin code`,
        title: 'Confirm your email',
        intro: `Enter this code on Begin to confirm your email. It works for ${CODE_MINUTES} minutes.`,
        code,
        ignore: "If you didn't join Begin, you can ignore this email.",
      }),
    });
  const answer = await issueCode(db, secret, purposeOf(account), EMAIL_CODE_LENGTH, deliver, now);
  return { email: account.email, ...answer };
}

/** Marks the address confirmed, or throws a validation error that says what to do. */
export async function confirmCode(
  db: Database,
  secret: string,
  account: Account,
  code: string,
  now = Date.now(),
): Promise<void> {
  await redeemCode(
    db,
    secret,
    purposeOf(account),
    code,
    async (tx) => {
      await tx
        .update(userTable)
        .set({ emailVerified: true })
        .where(and(eq(userTable.id, account.id), eq(userTable.email, account.email)));
    },
    now,
  );
}
